//! Offline public data shared by the pre-deployment manual and the HUD.
//! This file holds no per-episode, hidden or randomized information.
use expedition::{
    content::{ability, CHANNEL, FINAL, INTEGRITY},
    level_threshold, weakness, world, HZ,
};
use serde_json::json;
use std::{fs, io};

// The server and WASM include the baked relief. Preserve mtimes across
// unchanged surveys so building the SDK viewer doesn't invalidate both.
fn emit(path: &str, data: Vec<u8>) -> io::Result<()> {
    if fs::read(path).is_ok_and(|current| current == data) {
        return Ok(());
    }
    fs::write(path, data)
}

fn main() -> io::Result<()> {
    let bytes: Vec<_> = world::bake().iter().flat_map(|n| n.to_le_bytes()).collect();
    emit("public/elevation.bin", bytes)?;
    let kits: Vec<_> =
        (0..6).map(|class| (0..7).map(|key| ability(class, key)).collect::<Vec<_>>()).collect();
    let xp: Vec<_> = (1..).map_while(level_threshold).collect();
    let reference = json!({
        "hz":HZ,"kits":kits,"integrity":INTEGRITY,
        "xp":xp,"native":CHANNEL,
        "weakness":(0..6).map(|i|weakness(i+FINAL)).collect::<Vec<_>>()
    });
    emit("data/reference.json", serde_json::to_vec_pretty(&reference)?)?;
    Ok(())
}
