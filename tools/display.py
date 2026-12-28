"""Extra renderer diagnostics. Run after tools/profiling.py on the same build.

    python tools/display.py build/frames
    python tools/display.py build/frames --check

Every trial has a separate browser. Keep other benchmarks stopped.
"""

import argparse
import gzip
import hashlib
import json
import os
import subprocess
from collections import Counter, defaultdict
from pathlib import Path

from frame_stats import summary
from profiling import digest

TOOLS = Path(__file__).parent
AUTO_SCENES = "traverse,camp,storm,night2,entry,change,fast"
PASSES = "camp,storm,night2,change,cutaway"
AUTO = {
    "retina": (1512, 982, 2),
    "ultrahd": (3840, 2160, 1),
}


def read(file):
    return json.loads(file.read_bytes())


def execute(folder, clip, task, params, *, check=False, resume=False, **settings):
    destination = folder / f"{task}-{clip}.json"
    replay = Path(f"evidence/replays/sample-{clip}.replay")
    program = {
        "retina": "bench-browser",
        "ultrahd": "bench-browser",
        "first": "transitions",
        "1080": "gpu-passes",
        "2160": "gpu-passes",
    }[task]
    if not check and not (resume and destination.exists()):
        print(destination.name, flush=True)
        env = dict(os.environ)
        for key in [
            "CLIENT",
            "REFLECT",
            "CUTAWAY",
            "UNCAP",
            "VISIBLE",
            "DPR",
            "WIDTH",
            "HEIGHT",
            "RULES_WASM",
        ]:
            env.pop(key, None)
        env.update(GRADE="2", SCALE="1", SHOTS=str(folder.parent / f"cuts-{clip}.json"))
        env.update(settings)
        cmd = ["node", f"tools/{program}.mjs", str(replay), str(destination), *map(str, params)]
        subprocess.run(cmd, env=env, check=True, timeout=180)
        if task in AUTO:
            raw = destination.with_suffix(".json.frames.jsonl")
            raw.with_suffix(".jsonl.gz").write_bytes(gzip.compress(raw.read_bytes(), mtime=0))
    data = read(destination)
    assert data["file"] == str(replay)
    assert data["options"]["grade"] == 2
    assert data["version"]
    if task == "first":
        labels = [s["name"] for s in data["segments"]]
        for event in ["night1", "night2", "final"]:
            assert event in labels and event + "-phase" in labels
        assert data["options"]["height"] == 1080
    elif task in AUTO:
        w, h, ratio = AUTO[task]
        assert data["options"]["scale"] == 0
        assert data["options"]["pixelRatio"] == ratio
        assert (data["options"]["width"], data["options"]["height"]) == (w, h)
    else:
        assert data["viewport"] == [int(task) * 16 // 9, int(task)]
        assert Counter(s["name"] for s in data["tests"]) == Counter(PASSES.split(","))
        for s in data["tests"]:
            assert s["frames"] and "color" in s["passes"]
    return data


def audit_primary(destination):
    data = read(destination / "report.json")
    experiment = read(destination / "experiment.json")
    assert data["bundle_sha256"] == experiment["bundle_sha256"]
    source = (destination / "frames.jsonl.gz").read_bytes()
    assert data["raw_sha256"] == hashlib.sha256(source).hexdigest()
    raw = [json.loads(line) for line in gzip.decompress(source).splitlines()]
    groups = defaultdict(list)
    all_rows = defaultdict(list)
    for row in raw:
        w, h = row["raster"]
        assert w * 9 == h * 16 and not row["sizes"]
        groups[str(h), row["group"]].extend(row["frames"])
        all_rows[str(h)].extend(row["frames"])
    assert len(raw) == 6 * 3 * 13 and len(groups) == 3 * 13
    for (key, name), rows in groups.items():
        assert summary(rows) == data["scenes"][key][name]
    for key, rows in all_rows.items():
        assert summary(rows) == {k: v for k, v in data["totals"][key].items() if k != "memory_MiB"}
    return data["bundle_sha256"]


def adaptive(folder, clip, task, data):
    rows = []
    renders = Counter()
    source = folder / f"{task}-{clip}.json.frames.jsonl.gz"
    groups = [json.loads(line) for line in gzip.decompress(source.read_bytes()).splitlines()]
    assert Counter(g["group"] for g in groups) == Counter(AUTO_SCENES.split(","))
    for test, group in zip(data["tests"], groups, strict=True):
        frames = group["frames"]
        assert test["name"] == group["group"] and len(frames) == test["count"]
        assert group["sizes"] and group["sizes"][0][0] == 0
        assert test["sizes"] == group["sizes"]
        assert group["sizes"][-1][1:] == test["raster"]
        last = 0
        for i, (start, w, h) in enumerate(group["sizes"]):
            assert w <= 1920 and 0 < w * h <= 2450000 + 4096
            assert start == last
            last = group["sizes"][i + 1][0] if i + 1 < len(group["sizes"]) else len(frames)
            assert last >= start
            renders[f"{w}x{h}"] += last - start
        rows.extend(frames)
    assert sum(renders.values()) == len(rows)
    return {
        "sizes": dict(renders),
        "changes": sum(len(g["sizes"]) - 1 for g in groups),
        "stats": summary(rows),
    }


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("results", type=Path, help="Directory containing the fixed raster tests")
    p.add_argument(
        "--check", action="store_true", help="Validate the archived traces without running Chrome"
    )
    p.add_argument("--resume", action="store_true", help="Reuse completed trials on this build")
    options = p.parse_args()
    folder = options.results / "display"
    stamp = audit_primary(options.results)
    if not options.check:
        assert digest(Path("build/client")) == stamp
        folder.mkdir(exist_ok=options.resume)
    extra = {"check": options.check, "resume": options.resume}
    report = {"bundle_sha256": stamp, "auto": {}, "first": {}, "queries": {}}
    for clip in "abcdef":
        trace = execute(folder, clip, "first", [], **extra)
        rows = trace["segments"]
        report["first"][clip] = {
            "cuts": len(rows),
            "longest_ms": max(s["frame"][-1] for s in rows),
            "frames": sum(s["count"] for s in rows),
            "slow": sum(sum(r[0] > 25 for r in s["slow"]) for s in rows),
        }
    for clip in ("c", "d"):
        for task in ["1080", "2160"] if clip == "c" else ["2160", "1080"]:
            query = execute(folder, clip, task, [task, 5, PASSES], **extra)
            report["queries"][task + "-" + clip] = {
                s["name"]: {k: q["gpu"]["mean"] for k, q in s["passes"].items()}
                for s in query["tests"]
            }
        for task in list(AUTO) if clip == "c" else list(reversed(AUTO)):
            w, h, ratio = AUTO[task]
            trace = execute(
                folder,
                clip,
                task,
                [h, 8, AUTO_SCENES],
                WIDTH=str(w),
                DPR=str(ratio),
                SCALE="0",
                SAMPLES="1",
                **extra,
            )
            report["auto"][task + "-" + clip] = adaptive(folder, clip, task, trace)
    if options.check:
        assert report == read(folder / "summary.json")
    else:
        assert stamp == digest(Path("build/client"))
        (folder / "summary.json").write_text(json.dumps(report, indent=2) + "\n")
    print("Verified all frame summaries and additional probes")


if __name__ == "__main__":
    main()
