use expedition::playback::Playback;
use std::io::Read;
fn main() {
    for path in std::env::args().skip(1) {
        let mut data = Vec::new();
        flate2::read::GzDecoder::new(std::fs::File::open(&path).unwrap()).read_to_end(&mut data).unwrap();
        let mut run = Playback::parse(&data).unwrap();
        let now = std::time::Instant::now();
        let end = run.record.actions.len();
        run.seek(end).unwrap();
        let elapsed = now.elapsed().as_secs_f64();
        for frame in [0, end / 2, end / 7, end] {
            run.seek(frame).unwrap()
        }
        println!(
            "{} | {} ticks | {:.1} ticks/s checked | {} | {:.4}",
            path,
            run.game.tick,
            run.game.tick as f64 / elapsed,
            run.game.outcome.unwrap(),
            run.game.score()
        );
    }
}
