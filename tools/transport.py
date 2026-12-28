"""Check the preflight repeat seeds and the independent JS endurance trial.

Reads only the private release evidence and the indicated local recordings.
"""

import argparse
import gzip
import json
from pathlib import Path
from statistics import median

from measurements import compare_inputs, read, sha

EVIDENCE = Path("evidence")


def recording(path):
    info = read(path / "summary.json")
    buf = (path / "replay").read_bytes()
    assert sha(buf) == info["replay_sha256"]
    log = gzip.decompress((path / "events.jsonl.gz").read_bytes())
    assert sha(log) == info["events_sha256"]
    return info, json.loads(gzip.decompress(buf))


def repeats(jobs, previous):
    summaries = []
    for i in range(1, 4):
        key = f"repeat-{i}"
        x, a = recording(jobs / key)
        y, b = recording(previous / key)
        checks = {k: a[k] == b[k] for k in ["actions", "fallbacks", "checkpoints", "setup"]}
        assert x["seed"] == y["seed"]
        summaries.append(
            {
                "job": key,
                "seed": x["seed"],
                "decisions": len(a["actions"]),
                "events": x["events_sha256"] == y["events_sha256"],
                "current": x["replay_sha256"],
                "prior": y["replay_sha256"],
                **checks,
            }
        )
    return summaries


def endurance(jobs, reference):
    folder = jobs / "long-js"
    info, row = recording(folder)
    package = read(EVIDENCE / "package.json")
    js = read(EVIDENCE / "official" / "independent.json")["node"]
    assert info["manifest_sha256"] == package["manifest_sha256"]
    assert info["containers"]["player-0"]["limits"]["image_id"] == js["image_id"]
    assert all(
        not p["running"] and not p["oom_killed"] and p["exit"] == p["sdk_exit"] == 0
        for p in info["players"]
    )
    buf = reference.read_bytes()
    result = compare_inputs("long-js", "sample-p0097-1-crew", json.loads(gzip.decompress(buf)), row)
    result["source_sha256"] = sha(buf)
    series = json.loads(gzip.decompress((folder / "samples.json.gz").read_bytes()))["player-0"]
    mib = [s["memory_bytes"] / 1048576 for s in series]
    assert len(mib) >= 4
    result.update(
        sampled_max_mib=max(mib),
        quartile_median_mib=[
            round(median(mib[i * len(mib) // 4 : (i + 1) * len(mib) // 4]), 3) for i in range(4)
        ],
    )
    return result


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--source", type=Path, default=EVIDENCE / "official")
    p.add_argument("--previous", type=Path, default=EVIDENCE / "preflight" / "shared" / "official")
    p.add_argument("--reference", type=Path, default=EVIDENCE / "replays" / "sample-escort.replay")
    p.add_argument("--only-long", action="store_true")
    p.add_argument("--check", action="store_true")
    args = p.parse_args()
    outputs = {"long-js/long.json": endurance(args.source, args.reference)}
    if not args.only_long:
        outputs["regression.json"] = repeats(args.source, args.previous)
    for file, data in outputs.items():
        path = args.source / file
        if args.check:
            assert read(path) == data
        else:
            path.write_text(json.dumps(data, indent=2) + "\n")
        print(path)


if __name__ == "__main__":
    main()
