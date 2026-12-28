"""Stress identical chassis. Within each seed, every class has exactly one
appearance in each slot in each condition. Crew strategy for all pilots.
Distinct teams vary by seed. This is a follow-up diagnostic, independent
of the main study. Its trials do not enter the main effect estimates.
"""

import argparse
import concurrent.futures
import gzip
import json
import os
import random
from collections import Counter
from pathlib import Path

from report import average, quantile
from study import ROOT, Trial, digests, episode, readout


def design(base, rounds):
    rng = random.Random(base)
    seeds = rng.sample(range(2**32), rounds * 6)
    trials = []
    for i, seed in enumerate(seeds):
        p = rng.sample("012345", 6)
        teams = [c * 3 for c in p] + ["".join(p[(j + k) % 6] for k in (0, 1, 3)) for j in range(6)]
        rng.shuffle(teams)
        for group in (1, 3):
            rows = [s for s in teams if len(set(s)) == group]
            for slot in range(3):
                assert Counter(r[slot] for r in rows) == Counter("012345")
        for team in teams:
            trials.append(
                Trial(len(trials), seed, i % 6, team, None, "crew", ("crew",) * 3, "same")
            )
    return trials


def differences(same, distinct):
    """Keep all six lineups per condition together when resampling a world."""
    rng = random.Random(720449)
    delta = []
    for world in sorted({r["world"] for r in same}):
        groups = [[r for r in pool if r["world"] == world] for pool in (same, distinct)]
        assert len({r["seed"] for g in groups for r in g}) == 1
        for group in groups:
            assert len(group) == 6
            for slot in range(3):
                assert sorted(r["classes"][slot] for r in group) == list("012345")
        low, high = groups
        delta.append(
            (
                (
                    sum(r["outcome"] == "victory" for r in high)
                    - sum(r["outcome"] == "victory" for r in low)
                )
                / 6,
                (sum(r["score"] for r in high) - sum(r["score"] for r in low)) / 6,
            )
        )
    output = {"worlds": len(delta), "draws": 5000, "seed": 720449}
    sample = [rng.choices(delta, k=len(delta)) for _ in range(output["draws"])]
    for i, key in enumerate(("win", "score")):
        points = [sum(d[i] for d in row) / len(row) for row in sample]
        output[key] = {
            "mean": average(d[i] for d in delta),
            "interval": [quantile(points, p) for p in (0.025, 0.975)],
        }
    return output


def aggregate(rows):
    def group(sample):
        return {
            "games": len(sample),
            "win": sum(r["outcome"] == "victory" for r in sample),
            "final": sum(r["stage"] == "final" for r in sample),
            "score": round(sum(r["score"] for r in sample) / len(sample), 6),
        }

    same = [r for r in rows if len(set(r["classes"])) == 1]
    distinct = [r for r in rows if len(set(r["classes"])) == 3]
    return {
        "distinct_minus_identical": differences(same, distinct),
        "identical": group(same),
        "distinct": group(distinct),
        "by_class": {c: group([r for r in same if r["classes"] == c * 3]) for c in "012345"},
        "by_boss": {
            b: [group([r for r in sample if r["boss"] == b]) for sample in (same, distinct)]
            for b in range(6)
        },
        "network": {key: sum(r["network"][key] for r in rows) for key in rows[0]["network"]},
    }


def run(out, base, rounds, jobs):
    if "PILOT_CLASS" in os.environ or rounds < 1 or jobs < 1:
        raise ValueError("Check environment and size")
    server = ROOT / "target/release/expedition"
    trials = design(base, rounds)
    spec = {
        "profile": "agent",
        "base": base,
        "rounds": rounds,
        "blocks": len(trials) // 12,
        "episodes": len(trials),
        "digests": digests(server),
        "assignment": [[t.seed, t.boss, t.lineup] for t in trials],
    }
    out.mkdir(exist_ok=False, parents=True)
    (out / "spec.json").write_text(json.dumps(spec, indent=2) + "\n")

    def evaluate(t):
        path = out / t.key
        raw = episode(path, "agent", t.seed, t.boss, t.lineup, t.policies, server=server)
        row = readout(t, path, raw)
        row["world"] = t.block // 12
        (path / "row.json").write_text(json.dumps(row) + "\n")
        return row

    rows = []
    with (
        concurrent.futures.ThreadPoolExecutor(jobs) as pool,
        (out / "rows.jsonl").open("w") as stream,
    ):
        for r in pool.map(evaluate, trials):
            rows.append(r)
            print(json.dumps(r, separators=(",", ":")), file=stream)
            if len(rows) % 12 == 0:
                print(len(rows), "/", len(trials), flush=True)
                stream.flush()
    if spec["digests"] != digests(server):
        raise ValueError("Pilot or executable changed")
    report = aggregate(rows)
    (out / "report.json").write_text(json.dumps(report, indent=2) + "\n")
    print(report)


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("out", type=Path)
    p.add_argument("--base", type=int, default=5304217)
    p.add_argument("--rounds", type=int, default=4)
    p.add_argument("--jobs", type=int, default=3)
    opts = p.parse_args()
    if opts.out.is_file():
        reader = gzip.open if opts.out.suffix == ".gz" else open
        with reader(opts.out, "rt") as stream:
            print(json.dumps(aggregate([json.loads(r) for r in stream]), indent=2))
    else:
        run(opts.out, opts.base, opts.rounds, opts.jobs)
