"""Measure reproducible segments through the static viewer on this computer.

From the root run tools/client.sh and then, with the launcher examples present,
python tools/profiling.py build/frames. Evidence is kept per cut and per frame.
No rendering tests require a hosted job or send data outside the computer.
"""

import argparse
import csv
import gzip
import hashlib
import json
import os
import subprocess
from collections import defaultdict
from pathlib import Path

from frame_stats import COLUMNS, summary


def digest(root):
    code = hashlib.sha256()
    for path in sorted(root.rglob("*")):
        if path.is_file():
            code.update(str(path.relative_to(root)).encode())
            code.update(b"\x00")
            code.update(hashlib.sha256(path.read_bytes()).digest())
    return code.hexdigest()


def memory(report):
    samples = [t["memory"] for t in report["tests"]]
    return {
        "heap_peak": max(m["jsMiB"] for m in samples),
        "renderer_peak": max(m["rssMiB"].get("renderer", 0) for m in samples),
        "gpu_process_peak": max(m["rssMiB"].get("GPU", 0) for m in samples),
        "browser_processes_sum_peak": max(sum(m["rssMiB"].values()) for m in samples),
    }


def collect(files, destination, stamp):
    aggregate = defaultdict(list)
    by_scene = defaultdict(list)
    reports = []
    raw_path = destination / "frames.jsonl.gz"
    with gzip.GzipFile(filename=raw_path, mode="wb", mtime=0) as raw:
        for path in files:
            data = json.loads(path.read_bytes())
            key = str(data["options"]["height"])
            chunks = [json.loads(line) for line in path.with_suffix(".json.frames.jsonl").open()]
            if not chunks:
                raise ValueError(f"No samples in {path}")
            for test, group in zip(data["tests"], chunks, strict=True):
                name = group["group"]
                frames = group["frames"]
                if test["name"] != name or test["count"] != len(frames):
                    raise ValueError("Frame data belong to another scene")
                if data["viewport"] != test["raster"] or data["viewport"] != group["raster"]:
                    raise ValueError(f"Unexpected raster size in {path}")
                if any(len(f) != len(COLUMNS) for f in frames):
                    raise ValueError("Unexpected row format")
                aggregate[key].extend(frames)
                by_scene[(key, name)].extend(frames)
                group["clip"] = path.stem
                raw.write(json.dumps(group, separators=(",", ":")).encode() + b"\n")
            data["memory_MiB"] = memory(data)
            reports.append(data)
    result = dict(
        bundle_sha256=stamp,
        columns=COLUMNS,
        raw_sha256=hashlib.sha256(raw_path.read_bytes()).hexdigest(),
        runs=reports,
        totals={},
        scenes={},
    )
    for key, frames in aggregate.items():
        summaries = [run["memory_MiB"] for run in reports if str(run["options"]["height"]) == key]
        result["totals"][key] = {
            **summary(frames),
            "memory_MiB": {k: max(m[k] for m in summaries) for k in summaries[0]},
        }
        result["scenes"][key] = {
            name: summary(rows) for (h, name), rows in by_scene.items() if h == key
        }
        total = result["totals"][key]
        print(
            key,
            "frames",
            total["count"],
            "fps",
            total["fps"],
            ">25 ms",
            total["over25"],
            "p99",
            total["frame"]["p99"],
            flush=True,
        )
    (destination / "report.json").write_text(json.dumps(result, indent=2) + "\n")
    with (destination / "scenes.csv").open("w", newline="") as stream:
        table = csv.writer(stream)
        columns = ["frame", "cpu", "gpu", "draws", "triangles", "nearby", "zones"]
        stats = ["samples", "mean", "p50", "p95", "p99", "max"]
        table.writerow(
            [
                "height",
                "scene",
                "count",
                "seconds",
                "fps",
                "over25",
                "over50",
                *[c + "_" + k for c in columns for k in stats],
            ]
        )
        for key in aggregate:
            for name, s in [*result["scenes"][key].items(), ("all", result["totals"][key])]:
                table.writerow(
                    [
                        key,
                        name,
                        s["count"],
                        s["seconds"],
                        s["fps"],
                        s["over25"],
                        s["over50"],
                        *[(s[c] or {}).get(k) for c in columns for k in stats],
                    ]
                )
    return result


def run(options):
    destination = options.output.resolve()
    destination.mkdir(exist_ok=True, parents=True)
    client = Path("build/client")
    stamp = digest(client)
    if not (client / "index.html").is_file():
        raise ValueError("Build the client first")
    run_spec = {
        "seconds": options.seconds,
        "bundle_sha256": stamp,
        "cases": options.cases,
        "heights": options.heights,
        "segments": options.segments,
    }
    pointer = destination / "experiment.json"
    if pointer.exists():
        if not options.resume or json.loads(pointer.read_bytes()) != run_spec:
            raise ValueError("Choose a fresh path or resume the identical experiment")
    else:
        pointer.write_text(json.dumps(run_spec, indent=2) + "\n")
    env = dict(os.environ, SAMPLES="1", GRADE="2", SCALE="1")
    for k in ["CLIENT", "REFLECT", "CUTAWAY", "UNCAP", "VISIBLE", "WIDTH", "DPR"]:
        env.pop(k, None)
    files = []
    for i, case in enumerate(options.cases):
        replay = Path(f"evidence/replays/sample-{case}.replay")
        plan = destination / f"cuts-{case}.json"
        subprocess.run(["node", "tools/scenes.mjs", replay, plan], check=True)
        env["SHOTS"] = str(plan)
        # Rotate the first tested resolution to reduce run-order effects.
        order = options.heights
        j = i % len(order)
        for height in order[j:] + order[:j]:
            path = destination / f"test-{case}-{height}.json"
            files.append(path)
            marker = path.with_suffix(".complete")
            if marker.exists() and options.resume:
                if marker.read_text() != digest_files(path, plan, replay):
                    raise ValueError(f"Changed files for {path}")
                continue
            print(path.name, flush=True)
            subprocess.run(
                [
                    "node",
                    "tools/bench-browser.mjs",
                    replay,
                    path,
                    str(height),
                    str(options.seconds),
                    options.segments,
                ],
                check=True,
                env=env,
            )
            if stamp != digest(client):
                raise RuntimeError("Changed browser build during collection")
            marker.write_text(digest_files(path, plan, replay))
    collect(files, destination, stamp)


def digest_files(path, plan, replay):
    return "".join(
        hashlib.sha256(f.read_bytes()).hexdigest()
        for f in [path, path.with_suffix(".json.frames.jsonl"), plan, replay]
    )


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("output", type=Path)
    p.add_argument("--cases", choices=list("abcdef"), nargs="+", default=list("abcdef"))
    p.add_argument(
        "--heights",
        type=int,
        nargs="+",
        choices=[720, 1080, 1440, 2160],
        default=[1080, 1440, 2160],
    )
    p.add_argument("--seconds", type=float, default=6)
    p.add_argument("--segments", default="")
    p.add_argument("--resume", action="store_true")
    run(p.parse_args())
