//! Same commands, same Rust state machine in the static viewer and offline checker.
use crate::*;
#[path = "trial.rs"]
mod trial;
pub use trial::Trial;
#[cfg(not(target_arch = "wasm32"))]
impl Recording {
    /// Stream complete groups of actions to the compressor, never the individual
    /// punctuation and number fragments emitted by serde_json.
    pub fn encode(&self) -> std::io::Result<Vec<u8>> {
        use flate2::{write::GzEncoder, Compression};
        use std::io::{BufWriter, Write};
        let mut encoder = GzEncoder::new(Vec::new(), Compression::fast());
        {
            let mut buffered = BufWriter::with_capacity(64 * 1024, &mut encoder);
            serde_json::to_writer(&mut buffered, self)?;
            buffered.flush()?;
        }
        encoder.finish()
    }
}
pub const MAX_RECORDING_BYTES: usize = 32 * 1024 * 1024;
impl Recording {
    fn validate_envelope(&self) -> Result<(), String> {
        let pacing = self.setup.profile.pacing();
        let limit = (2 * pacing.day + pacing.nights.iter().sum::<u32>() + pacing.prep + pacing.end) * HZ;
        if self.version != 1
            || self.setup.classes.iter().any(|c| *c > 5)
            || self.setup.boss > 5
            || self.setup.names.iter().any(|s| s.is_empty() || s.chars().count() > 1024)
        {
            return Err("Unsupported recording or crew".into());
        }
        let ticks = self.results["ticks"]
            .as_u64()
            .filter(|n| *n > 0 && *n <= u64::from(limit))
            .ok_or("Missing or out-of-range replay length")? as u32;
        if self.actions.len() != ticks.div_ceil(STEP) as usize
            || self.actions.iter().flatten().any(|a| !a.valid())
        {
            return Err("Invalid command stream".into());
        }
        if let Some(seats) = &self.fallbacks {
            for (seat, runs) in seats.iter().enumerate() {
                let mut end = 0usize;
                for run in runs {
                    let first = (run.tick / STEP) as usize;
                    let last = first.saturating_add(run.count as usize);
                    if !run.tick.is_multiple_of(STEP)
                        || first < end
                        || run.count == 0
                        || last > self.actions.len()
                        || run.reason.is_empty()
                        || run.reason.len() > 48
                        || !run.reason.bytes().all(|c| c.is_ascii_lowercase() || c == b'_')
                        || self.actions[first..last].iter().any(|a| a[seat] != Input::default())
                    {
                        return Err("Invalid fallback annotations".into());
                    }
                    end = last;
                }
            }
        }
        // Every ten seconds, starting with the deployment frame, then an
        // additional checkpoint exactly at the last (possibly partial) frame.
        let interval = HZ * 10;
        if self.checkpoints.len() != ticks.div_ceil(interval) as usize + 1
            || self.checkpoints.iter().enumerate().any(|(i, (t, _))| *t != ticks.min(i as u32 * interval))
            || self.checkpoints.last().is_none_or(|q| self.results["checksum"] != q.1)
        {
            return Err("Missing, duplicated or displaced checkpoint".into());
        }
        Ok(())
    }
}
// A browser may serialize a float with no fractional part as an integer.
// JSON clients must still agree on the exact value and structure.
fn same_result(a: &serde_json::Value, b: &serde_json::Value) -> bool {
    use serde_json::Value::{Array, Object};
    match (a, b) {
        (Array(a), Array(b)) => a.len() == b.len() && a.iter().zip(b).all(|(a, b)| same_result(a, b)),
        (Object(a), Object(b)) => {
            a.len() == b.len() && a.iter().all(|(k, v)| b.get(k).is_some_and(|u| same_result(v, u)))
        }
        _ if a.is_f64() => a.as_f64() == b.as_f64(),
        _ => a == b,
    }
}
pub struct Playback {
    pub record: Recording,
    pub game: Game,
    pub journal: crate::audit::Journal,
    saved: Vec<Game>,
    checked: usize,
    verified: bool,
}
impl Playback {
    pub fn parse(bytes: &[u8]) -> Result<Self, String> {
        if bytes.len() > MAX_RECORDING_BYTES {
            return Err("Recording exceeds the input budget".into());
        }
        let record: Recording = serde_json::from_slice(bytes).map_err(|e| e.to_string())?;
        record.validate_envelope()?;
        let game = Game::new(record.setup.clone());
        let mut journal = crate::audit::Journal::default();
        journal.append(&game);
        let mut playback =
            Self { record, saved: vec![game.clone()], game, journal, checked: 0, verified: false };
        playback.check()?;
        Ok(playback)
    }
    /// Run through the entire command stream before showing supplied results.
    /// This also populates the sparse seek cache once at load time.
    pub fn verified(bytes: &[u8]) -> Result<Self, String> {
        let mut replay = Self::parse(bytes)?;
        replay.seek(replay.record.actions.len())?;
        replay.seek(0)?;
        Ok(replay)
    }
    fn check(&mut self) -> Result<(), String> {
        if let Some(&(tick, sum)) = self.record.checkpoints.get(self.checked) {
            if self.game.tick == tick {
                let actual = self.game.fingerprint();
                if sum != actual {
                    return Err(format!("State mismatch at {tick}. Expected {sum}, got {actual}"));
                }
                self.checked += 1;
            }
        }
        Ok(())
    }
    pub fn seek(&mut self, frame: usize) -> Result<(), String> {
        let frame = frame.min(self.record.actions.len());
        let index = (frame / 100).min(self.saved.len() - 1);
        if self.game.tick as usize > frame * STEP as usize || self.game.tick < self.saved[index].tick {
            self.game = self.saved[index].clone();
            self.checked = self.record.checkpoints.partition_point(|(t, _)| *t <= self.game.tick);
        }
        while !self.game.over() && self.game.tick < (frame as u32) * STEP {
            let action = self.record.actions[(self.game.tick / STEP) as usize];
            for (i, a) in action.iter().enumerate() {
                if self.game.illegal(i, a).is_some() {
                    return Err(format!("Invalid action at {} for seat {i}", self.game.tick));
                }
            }
            self.game.advance(action);
            self.check()?;
            self.journal.append(&self.game);
            if self.game.tick == self.saved.len() as u32 * 100 * STEP {
                self.saved.push(self.game.clone());
            }
        }
        if frame == self.record.actions.len() {
            if !self.game.over() || self.checked != self.record.checkpoints.len() {
                return Err("Incomplete or divergent replay".to_owned());
            }
            // Session timing and network counters are annotations. All game
            // results including per-seat diagnostics must come from the rules.
            let actual = self.game.results();
            for (key, expected) in actual.as_object().unwrap() {
                if !self.record.results.get(key).is_some_and(|v| same_result(expected, v)) {
                    return Err(format!("Replay result mismatch in {key}"));
                }
            }
            self.verified = true;
        }
        Ok(())
    }
}
#[cfg(target_arch = "wasm32")]
mod bindings {
    use super::*;
    use serde_json::json;
    use std::cell::RefCell;
    thread_local! {
        static BUFFER:RefCell<Vec<u8>>=const{RefCell::new(Vec::new())};
        static STATE:RefCell<Option<Playback>>=const{RefCell::new(None)};
    }
    #[no_mangle]
    pub extern "C" fn input(size: usize) -> *mut u8 {
        if size > MAX_RECORDING_BYTES {
            return std::ptr::null_mut();
        }
        BUFFER.with_borrow_mut(|v| {
            v.resize(size, 0);
            v.as_mut_ptr()
        })
    }
    #[no_mangle]
    pub extern "C" fn output() -> *const u8 {
        BUFFER.with_borrow(|v| v.as_ptr())
    }
    fn send(v: impl serde::Serialize) -> usize {
        BUFFER.with_borrow_mut(|b| {
            b.clear();
            serde_json::to_writer(&mut *b, &v).unwrap();
            b.len()
        })
    }
    #[no_mangle]
    pub extern "C" fn preview() -> usize {
        let poses = BUFFER.with_borrow(|b| {
            if b.len() > 256 * 1024 {
                return None;
            }
            serde_json::from_slice::<crate::preview::PreviewRequest>(b).ok()?.project()
        });
        send(json!(poses))
    }
    #[no_mangle]
    pub extern "C" fn load() -> usize {
        STATE.with_borrow_mut(|s| *s = None);
        match BUFFER.with_borrow(|b| Playback::verified(b)) {
            Ok(play) => {
                let result = send(
                    json!({"info":play.game.info(),"length":play.record.actions.len(),"results":play.record.results}),
                );
                STATE.with_borrow_mut(|s| *s = Some(play));
                result
            }
            Err(error) => send(json!({"error":error})),
        }
    }
    #[no_mangle]
    pub extern "C" fn trial() -> usize {
        let request = BUFFER.with_borrow(|b| {
            if b.len() > 4096 {
                return Err("Trial input too large".to_string());
            }
            serde_json::from_slice::<Trial>(b).map_err(|e| e.to_string())
        });
        let response = request.and_then(|q| {
            STATE.with_borrow(|s| s.as_ref().ok_or("Load a verified recording first")?.trial(q))
        });
        send(response.unwrap_or_else(|error| json!({"error":error})))
    }
    #[no_mangle]
    pub extern "C" fn journal() -> usize {
        STATE.with_borrow(|s| match s.as_ref() {
            Some(p) => send(p.journal.index(&p.record)),
            None => send(json!({"error":"Load a verified recording first"})),
        })
    }
    #[no_mangle]
    pub extern "C" fn decisions(first: usize, count: usize) -> usize {
        STATE.with_borrow(|s| match s.as_ref() {
            Some(p) => send(p.journal.window(&p.record, first, count)),
            None => send(json!({"error":"Load a verified recording first"})),
        })
    }
    #[no_mangle]
    pub extern "C" fn seek(n: usize) -> usize {
        STATE.with_borrow_mut(|s| {
            let Some(play) = s.as_mut() else {
                return send(json!({"error":"Load a valid recording before seeking"}));
            };
            match play.seek(n) {
                Ok(()) => send(play.game.frame()),
                Err(error) => send(json!({"error":error})),
            }
        })
    }
}
