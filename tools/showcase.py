"""Copy selected intact Coworld recordings to a separate local archive."""

import argparse
import gzip
import hashlib
import json
import subprocess
from pathlib import Path

from local_library import SAMPLE

ROOT = Path(__file__).resolve().parents[1]


def publish(folder, web, selected):
    """Write an allowlist last. Leave unrelated files in the directory alone."""
    folder.mkdir(exist_ok=True, parents=True)
    index = {"rules": hashlib.sha256((web / "rules.wasm").read_bytes()).hexdigest(), "samples": []}
    names = set()
    for key, label, path in selected:
        if not SAMPLE.fullmatch(key) or key in names:
            raise ValueError(f"Bad or duplicate example key {key}")
        names.add(key)
        buf = (path / "replay").read_bytes()
        data = json.loads(gzip.decompress(buf))
        result = data["results"]
        if result != json.loads((path / "results.json").read_bytes()):
            raise ValueError(f"{path} results do not match the recording")
        if set(data["setup"]) != {"profile", "seed", "boss", "classes", "names"}:
            raise ValueError("Check the setup for private fields before distributing")
        (folder / (key + ".replay")).write_bytes(buf)
        index["samples"].append(
            {
                "key": key,
                "label": label,
                "digest": hashlib.sha256(buf).hexdigest(),
                "score": result["scores"][0],
                **{
                    k: result[k]
                    for k in (
                        "boss",
                        "seed",
                        "ticks",
                        "classes",
                        "outcome",
                        "stage",
                        "profile",
                        "checksum",
                    )
                },
            }
        )
    (folder / "catalogue.json").write_text(json.dumps(index, indent=2) + "\n")


def main():
    parser = argparse.ArgumentParser(__doc__)
    parser.add_argument("entries", nargs="+", help="'sample-key:label:episode-directory'")
    parser.add_argument("--out", type=Path, default=ROOT / "evidence" / "replays")
    args = parser.parse_args()
    selected = [
        (k, label, Path(path)) for k, label, path in [s.split(":", 2) for s in args.entries]
    ]
    subprocess.run(
        ["node", ROOT / "tools" / "check-replay.mjs", *(p / "replay" for _, _, p in selected)],
        check=True,
        cwd=ROOT,
    )
    publish(args.out, ROOT / "build" / "client", selected)


if __name__ == "__main__":
    main()
