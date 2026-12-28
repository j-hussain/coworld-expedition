"""Check two headed Chrome recordings and summarise frame pacing by scene.

First run bench-browser.mjs with VISIBLE=1 SAMPLES=1 and the same SHOTS
manifest for both viewers. Each input directory must contain 1080.json,
1440.json and their adjacent .frames.jsonl files.
"""

import argparse
import json
import math
from pathlib import Path
from statistics import mean

from frame_stats import summary
from profiling import memory


def load(root, height):
    path = root / f"{height}.json"
    run = json.loads(path.read_text())
    samples = path.with_suffix(".json.frames.jsonl").read_text().splitlines()
    assert run["viewport"] == [height * 16 // 9, height]
    assert run["gpuTimer"] and "ANGLE Metal Renderer: Apple M1 Pro" in run["device"]
    assert not any(
        "disable-gpu-vsync" in flag or "disable-frame-rate" in flag for flag in run["args"]
    )
    assert run["options"]["scale"] == 1 and run["options"]["pixelRatio"] == 1
    frames = {}
    for shot, raw in zip(run["tests"], samples, strict=True):
        stream = json.loads(raw)
        assert shot["raster"] == run["viewport"] == stream["raster"]
        assert stream["group"] == shot["name"] and shot["count"] == len(stream["frames"])
        assert stream["file"] == run["file"] and not stream["sizes"]
        frames[shot["name"]] = stream["frames"]
    return run, frames


def measure(rows):
    report = summary(rows)
    worst = sorted((row[0] for row in rows), reverse=True)[: math.ceil(len(rows) / 100)]
    report["slowest_percent_fps"] = round(1000 / mean(worst), 2)
    return report


def compare(a, b, height):
    before, left = load(a, height)
    after, right = load(b, height)
    keys = ("version", "device", "file", "seed", "args", "seconds", "viewport")
    for key in keys:
        assert before[key] == after[key], key
    for key in ("grade", "scale", "reflect", "cutaway", "pixelRatio"):
        assert before["options"][key] == after["options"][key], key
    assert list(left) == list(right) and len(left) == len(before["tests"])
    for orig, current in zip(before["tests"], after["tests"], strict=True):
        for key in ("name", "seat", "mode", "at", "speed"):
            assert orig.get(key) == current.get(key), key
        assert orig["start"][:3] == current["start"][:3], orig["name"]
    result = {k: before[k] for k in keys}
    for key, data, rows in [("before", before, left), ("after", after, right)]:
        value = measure([row for group in rows.values() for row in group])
        result[key] = {
            "ready_ms": data["initMs"],
            "memory_mib": memory(data),
            "all": value,
            "scenes": {n: measure(v) for n, v in rows.items()},
        }
        print(height, key, value["fps"], value["frame"], value["slowest_percent_fps"])
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ["before", "after", "destination"]:
        parser.add_argument(name, type=Path)
    args = parser.parse_args()
    result = {h: compare(args.before, args.after, h) for h in [1080, 1440]}
    args.destination.write_text(json.dumps(result, indent=2) + "\n")
