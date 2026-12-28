//! Local runner files are atomically replaced. HTTP destinations use the
//! runner's upload method. Never put signed URLs into game logs.
use percent_encoding::percent_decode_str;
use std::{
    env, fs,
    io::{self, Write},
    path::PathBuf,
    process::{Command, Stdio},
};

fn file(uri: &str) -> Option<PathBuf> {
    if uri.starts_with("https://") || uri.starts_with("http://") {
        return None;
    }
    if let Some(path) = uri.strip_prefix("file://") {
        return Some(PathBuf::from(percent_decode_str(path).decode_utf8().expect("Bad path").as_ref()));
    }
    assert!(!uri.contains("://") && !uri.is_empty(), "Bad artifact URI");
    Some(PathBuf::from(uri))
}
fn remote() -> Command {
    let mut c = Command::new("curl");
    c.args([
        "--disable",
        "--silent",
        "--fail",
        "--connect-timeout",
        "5",
        "--max-time",
        "15",
        "--user-agent",
        "expedition/1",
        "--proto",
        "=https,http",
    ]);
    c
}
pub fn config() -> Vec<u8> {
    let uri = env::var("COGAME_CONFIG_URI").expect("COGAME_CONFIG_URI");
    if let Some(p) = file(&uri) {
        return fs::read(p).expect("Read config");
    }
    let output = remote()
        .args(["--max-filesize", "1048576", "--location", "--url", &uri])
        .output()
        .expect("Config request");
    assert!(output.status.success(), "Config download failed");
    output.stdout
}
pub struct Sink {
    uri: String,
    method: String,
}
impl Sink {
    pub fn new(key: &str) -> Self {
        let uri = env::var(format!("COGAME_{key}_URI")).expect("Missing output destination");
        let method =
            env::var(format!("COGAME_{key}_METHOD")).unwrap_or_else(|_| "PUT".to_owned()).to_uppercase();
        assert!(matches!(method.as_str(), "PUT" | "POST"));
        if let Some(p) = file(&uri) {
            fs::create_dir_all(p.parent().unwrap()).unwrap()
        }
        Self { uri, method }
    }
    pub fn write(&self, content: &str, data: &[u8]) -> io::Result<()> {
        if let Some(p) = file(&self.uri) {
            let tmp = p.with_extension("writing");
            fs::write(&tmp, data)?;
            fs::rename(tmp, p)
        } else {
            // A single PUT retry for transient failures. A POST might create
            // duplicate objects. Never forward the body to a redirect target.
            let attempts = if self.method == "PUT" { 2 } else { 1 };
            for attempt in 0..attempts {
                let mut child = remote()
                    .args([
                        "--request",
                        &self.method,
                        "--header",
                        &format!("Content-Type: {content}"),
                        "--data-binary",
                        "@-",
                        "--output",
                        "/dev/null",
                        "--write-out",
                        "%{http_code}",
                        "--url",
                        &self.uri,
                    ])
                    .stdin(Stdio::piped())
                    .stdout(Stdio::piped())
                    .spawn()?;
                let sent = child.stdin.take().unwrap().write_all(data);
                let reply = child.wait_with_output()?;
                let status = String::from_utf8_lossy(&reply.stdout).parse::<u16>().unwrap_or(0);
                if reply.status.success() && sent.is_ok() && (200..300).contains(&status) {
                    return Ok(());
                }
                if attempt + 1 >= attempts || !matches!(status, 0 | 408 | 429 | 500..=599) {
                    break;
                }
                std::thread::sleep(std::time::Duration::from_millis(150));
            }
            Err(io::Error::other("Artifact upload failed"))
        }
    }
}
pub struct Events {
    local: Option<io::BufWriter<fs::File>>,
    upload: Option<Sink>,
    bytes: Vec<u8>,
}
impl Events {
    pub fn new() -> Self {
        let mut events = Events { local: None, upload: None, bytes: Vec::new() };
        if let Ok(uri) = env::var("COGAME_EVENTS_URI") {
            if let Some(p) = file(&uri) {
                if let Some(dir) = p.parent() {
                    let _ = fs::create_dir_all(dir);
                }
                events.local = fs::File::create(p).ok().map(io::BufWriter::new);
            } else {
                events.upload = Some(Sink::new("EVENTS"))
            }
        } else if let Ok(uri) = env::var("COGAME_RESULTS_URI") {
            // SDK 0.1.69 mounts the artifact directory, but local jobs do not
            // inject EVENTS_URI. Only use the documented local sibling path.
            if let Some(path) = file(&uri).filter(|p| p.ends_with("results.json")) {
                let path = path.with_file_name("events.json");
                events.local = fs::File::create(path).ok().map(io::BufWriter::new);
            }
        }
        events
    }
    pub fn record(&mut self, v: &serde_json::Value) {
        if let Some(f) = self.local.as_mut() {
            if writeln!(f, "{v}").is_err() {
                self.local = None;
                eprintln!("Event stream unavailable")
            }
        }
        if self.upload.is_some() && self.bytes.len() < 12 * 1024 * 1024 {
            writeln!(self.bytes, "{v}").unwrap();
        }
    }
    pub fn finish(mut self) {
        if let Some(mut f) = self.local.take() {
            let _ = f.flush();
        }
        if let Some(sink) = self.upload {
            if sink.write("application/json", &self.bytes).is_err() {
                eprintln!("Optional events upload unavailable")
            }
        }
    }
}
