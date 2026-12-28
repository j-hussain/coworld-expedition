"""Run the real loopback launcher on an ephemeral port in a temporary archive."""

import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import local_library
import play
import showcase


def serve():
    with tempfile.TemporaryDirectory() as root:
        runs = play.RUNS = Path(root).resolve()
        key = "20261224-184500-aabbccdd"
        episode = runs / key
        play.episode(episode, profile="fixture", classes="025", seed=123, boss=4)
        stamp = local_library.pin(play.WEB, runs)
        (episode / "viewer.id").write_text(stamp)
        assert stamp == local_library.pin(play.WEB, runs)
        assert local_library.viewer(runs, key, "../config.json") is None
        assert local_library.viewer(runs, key, "assets/../config.json") is None
        assert local_library.viewer(runs, "../", "index.html") is None
        assert local_library.viewer(runs, key, "licenses/../config.json") is None
        assert local_library.viewer(runs, key, "licenses/client.txt").is_file()
        assert len(local_library.listing(runs)) == 1
        samples = play.SAMPLES = runs / "examples"
        showcase.publish(
            samples,
            play.WEB,
            [("sample-check", "Commissioning", episode), ("sample-other", "Tampered", episode)],
        )
        (samples / "sample-other.replay").write_bytes(b"changed")
        entries, files = local_library.examples(samples, play.WEB)
        assert len(entries) == 1 and set(files) == {"sample-check"}
        (runs / "rules.wasm").write_bytes(b"changed")
        assert local_library.examples(samples, runs) == ([], {})
        with play.Launcher(0) as server:
            print(server.url, flush=True)
            try:
                server.serve_forever()
            except KeyboardInterrupt:
                pass


if __name__ == "__main__":
    serve()
