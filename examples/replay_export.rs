//! Control experiment for the server's streaming encoder. Report only the
//! serialization and compression time. Validate the complete payload each time.
use expedition::Recording;
use flate2::{read::GzDecoder, write::GzEncoder, Compression};
use std::{env, fs, io::Read, time::Instant};
fn plain(blob: &[u8]) -> Vec<u8> {
    let mut raw = Vec::new();
    GzDecoder::new(blob).take(32 * 1024 * 1024).read_to_end(&mut raw).unwrap();
    raw
}
fn main() {
    let path = env::args().nth(1).expect("supply a gzip replay path");
    let source = plain(&fs::read(path).unwrap());
    let record: Recording = serde_json::from_slice(&source).unwrap();
    let expected = serde_json::to_vec(&record).unwrap();
    println!("{} decisions, {} bytes, {}", record.actions.len(), expected.len(), std::env::consts::ARCH);
    for test in env::args().skip(2) {
        let start = Instant::now();
        let compressed = if test == "buffer" {
            record.encode().unwrap()
        } else {
            assert_eq!(test, "direct");
            let mut encoder = GzEncoder::new(Vec::new(), Compression::fast());
            serde_json::to_writer(&mut encoder, &record).unwrap();
            encoder.finish().unwrap()
        };
        let took = start.elapsed();
        assert_eq!(plain(&compressed), expected);
        println!("{test} {} us, {} bytes. Decoded bytes match.", took.as_micros(), compressed.len());
    }
}
