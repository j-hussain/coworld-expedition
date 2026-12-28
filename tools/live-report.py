"""Aggregate METRICS=1 live-test.mjs samples without filtering out slow frames."""

from __future__ import annotations

import argparse
import collections
import json
from pathlib import Path

from frame_stats import COLUMNS, summary


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="frames.jsonl")
    parser.add_argument("-o", "--output", type=Path)
    args = parser.parse_args()
    grouped = collections.defaultdict(list)
    all_frames = []
    for line in args.source.open():
        sample = json.loads(line)
        rows = sample["frames"]
        all_frames.extend(rows)
        grouped[sample["group"]].extend(rows)
    totals = {key: summary(rows) for key, rows in grouped.items()}
    totals["all"] = summary(all_frames)
    worst = sorted(all_frames, key=lambda row: -row[0])[:25]
    report = {
        "source": str(args.source),
        "groups": totals,
        "outliers": [dict(zip(COLUMNS, row, strict=True)) for row in worst],
    }
    if args.output:
        args.output.write_text(json.dumps(report, indent=2) + "\n")
    print("segment          count     fps     p50     p95     p99     max   >25   CPU   GPU")
    for key, s in totals.items():
        f = s["frame"]
        gpu = s["gpu"]["mean"] if s["gpu"] else float("nan")
        print(
            f"{key:<16} {s['count']:>5} {s['fps']:>7.2f} {f['p50']:>7.1f} "
            f"{f['p95']:>7.1f} {f['p99']:>7.1f} {f['max']:>7.1f} "
            f"{s['over25']:>5} {s['cpu']['mean']:>5.2f} {gpu:>5.2f}"
        )


if __name__ == "__main__":
    main()
