"""Photograph the mandatory fights from verified gameplay records.

python tools/encounters.py OUT runs/sweep/crew [runs/more/crew ...] --kinds 20-31
"""

import argparse
import json
import os
import subprocess
from pathlib import Path


def matching(replays, target):
    """Find a phase transition and at least five seconds of play on either side."""
    for run, results in replays:
        if results["boss"] + 32 != target and target >= 32:
            continue
        timeline = results["timeline"]
        start = next(
            (e["tick"] for e in timeline if e["kind"] == "boss" and e["enemy"] == target), None
        )
        phase = next(
            (e["tick"] for e in timeline if e["kind"] == "phase" and e["enemy"] == target), None
        )
        if start is None or phase is None:
            continue
        end = next(
            (e["tick"] for e in timeline if e["kind"] == "stage" and e["tick"] > phase),
            results["ticks"],
        )
        if min(phase - start, end - phase) >= 150:
            return run, results, start, phase, end
    raise ValueError(f"No suitable episode for enemy {target}")


def shots(start, phase, end, seats, boss):
    near, far, third = sorted(range(3), key=lambda i: [1, 0, 5, 4, 2, 3].index(seats[i]))
    offset = 150 if boss >= 32 else 0
    plan = []

    def cut(t, slot, mode="track", **options):
        key = len(plan)
        plan.append(
            dict(name=f"fight-{boss}-{key:02}", at=int(t) + offset, seat=slot, mode=mode, **options)
        )

    if boss >= 32:
        for f in (0.13, 0.51, 0.89):
            cut(start + (f - 1) * offset, near)
    cut(start + 23, third)
    cut((start * 2 + phase) / 3, near)
    cut((start + 2 * phase) / 3, far, "director")
    cut(phase - 24, third)
    cut(phase + 37, far)
    cut(phase + 99, near)
    cut((phase + end) * 0.5, third)
    cut((phase + end * 4) / 5, far, "director")
    cut(end - 63, near)
    return plan


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("out", type=Path)
    parser.add_argument("sources", nargs="+", type=Path)
    parser.add_argument("--kinds", default="20-37")
    parser.add_argument("--height", type=int, default=900)
    parser.add_argument("--prepare", action="store_true")
    args = parser.parse_args()
    runs = []
    for source in args.sources:
        for path in sorted(source.rglob("results.json")):
            if (path.parent / "replay").is_file():
                results = json.loads(path.read_text())
                if "timeline" in results and results["profile"] != "fixture":
                    runs.append((path.parent, results))
    for spec in args.kinds.split(","):
        x, _, z = spec.partition("-")
        for k in range(int(x), int(z or x) + 1):
            run, results, start, phase, end = matching(runs, k)
            out = args.out / str(k)
            out.mkdir(exist_ok=True, parents=True)
            cuts = shots(start, phase, end, results["classes"], k)
            (out / "shots.json").write_text(json.dumps(cuts, indent=2) + "\n")
            (out / "source.txt").write_text(str(run / "replay") + "\n")
            print(k, run, start, phase, end, flush=True)
            if not args.prepare:
                with (out / "inspection.log").open("w") as log:
                    subprocess.run(
                        [
                            "node",
                            "tools/capture.mjs",
                            str(run / "replay"),
                            str(out),
                            str(out / "shots.json"),
                            str(args.height),
                        ],
                        stdout=log,
                        env={**os.environ, "SHEET": "3"},
                        check=True,
                    )


if __name__ == "__main__":
    main()
