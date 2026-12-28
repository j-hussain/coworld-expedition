"""Recompute live frame measurements from original, unfiltered Chrome samples."""

import argparse
import gzip
import hashlib
import json
import re
from collections import defaultdict
from pathlib import Path

from frame_stats import COLUMNS, summary


def lines(path):
    with gzip.open(path, "rt") as f:
        yield from map(json.loads, f)


def captures(folder, source=None):
    """Keep all live shots, including obstructed views and selection."""
    output = folder / "screens"
    if source is not None:
        output.mkdir(exist_ok=True)
        selected = {
            "selection": ("selection.jpg", "all", None),
            "deploy": ("deploy.jpg", "deploy", None),
        }
        progress = json.loads((source / "progress.json").read_bytes())
        for index, shot in enumerate(progress):
            key, tick = shot["group"], shot["tick"]
            assert re.fullmatch("[-a-z0-9]+", key) and isinstance(tick, int)
            basename = f"{key}-{tick}"
            selected[basename] = (basename + ".jpg", key, tick)
            if index == 0 and (source / "spectator.jpg").is_file():
                selected["spectator"] = ("spectator.jpg", "all", None)
        selected["all"] = ("summary.jpg", "all", None)
        assert set(p.name for p in source.glob("*.jpg")) == {v[0] for v in selected.values()}
        manifest = {}
        for name, (key, group, tick) in selected.items():
            img = (source / key).read_bytes()
            assert img.startswith(b"\xff\xd8") and img.endswith(b"\xff\xd9")
            (output / key).write_bytes(img)
            manifest[name] = {
                "name": key,
                "group": group,
                "tick": tick,
                "sha256": hashlib.sha256(img).hexdigest(),
            }
        (output / "index.json").write_text(json.dumps(manifest, indent=2) + "\n")
    manifest = json.loads((output / "index.json").read_bytes())
    for img in manifest.values():
        assert re.fullmatch(r"[-a-z0-9]+\.jpg", img["name"])
        assert img["sha256"] == hashlib.sha256((output / img["name"]).read_bytes()).hexdigest()
    assert {p.name for p in output.glob("*.jpg")} == {item["name"] for item in manifest.values()}
    return manifest


def collect(folder):
    raw = json.loads((folder / "render.json").read_text())
    grouped = defaultdict(list)
    every = []
    for block in lines(folder / "frames.jsonl.gz"):
        grouped[block["group"]].extend(block["frames"])
        every.extend(block["frames"])
    assert "all" not in grouped
    grouped["all"] = every
    assert {k: summary(v) for k, v in grouped.items()} == raw["groups"]
    assert [
        dict(zip(COLUMNS, r, strict=True)) for r in sorted(every, key=lambda r: -r[0])[:25]
    ] == raw["outliers"]
    gpu = list(lines(folder / "memory.jsonl.gz"))
    hardware = {(t["gpu"], t["version"]) for t in gpu}
    assert len(hardware) == 1
    renderer, version = hardware.pop()
    rss = max(sum(t["rssMiB"].values()) for t in gpu)
    js = max(t["jsMiB"] for t in gpu)
    video = max(t["rssMiB"].get("GPU", 0) for t in gpu)
    sizes = sorted({(t["width"], t["height"]) for t in gpu})
    # Associate the callback immediately before a long interval with that
    # interval. This can identify CPU-side work. It cannot prove causality.
    by_identity = {id(r): i for i, r in enumerate(every)}
    report = {}
    for k, frames in grouped.items():
        stats = raw["groups"][k]
        longest = max(frames, key=lambda r: r[0])
        i = by_identity[id(longest)]
        report[k] = {
            "n": len(frames),
            "slow": stats["over25"],
            "fps": stats["fps"],
            "p95": stats["frame"]["p95"],
            "p99": stats["frame"]["p99"],
            "peak": stats["frame"]["max"],
            "tick": int(longest[COLUMNS.index("tick")]),
            "previous": round(every[i - 1][1], 2) if i else None,
            "cpu": stats["cpu"]["mean"],
            "gpu": stats["gpu"]["mean"] if stats["gpu"] else None,
        }
    return dict(
        renderer=renderer,
        version=version,
        sizes=sizes,
        rss=rss,
        gpuProcess=video,
        heap=js,
        samples=len(gpu),
        groups=report,
    )


if __name__ == "__main__":
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("episodes", type=Path, nargs="+")
    args.add_argument(
        "--screens-from", type=Path, help="Directory of CLI runs with sibling NAME-browser captures"
    )
    cfg = args.parse_args()
    for case in cfg.episodes:
        if cfg.screens_from:
            captures(case, cfg.screens_from / (case.name + "-browser"))
        d = collect(case)
        g = d.pop("groups")
        print(case, d)
        for group, row in g.items():
            print(group, row)
