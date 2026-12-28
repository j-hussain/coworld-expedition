"""Paired test of sustained fire and repair, after the duplicate-class study.

All strategies run full fresh episodes. No checkpoints are injected. Validate
the complete resolved action prefix in each comparison which shares a route.
"""

import argparse
import concurrent.futures
import gzip
import hashlib
import json
import random
from pathlib import Path

import orjson
from report import comparison, group
from study import ROOT, Trial, digests, episode, readout


def assignment(base, rounds):
    rng = random.Random(base)
    seeds = rng.sample(range(2**32), rounds * 6)
    for i, seed in enumerate(seeds):
        methods = ["solo", "crew", "pressure"]
        rng.shuffle(methods)
        for m in methods:
            yield Trial(i, seed, i % 6, "555", None, m, (m,) * 3, "same")


def revision(server):
    return {
        **digests(server),
        **{
            name: hashlib.sha256((ROOT / name).read_bytes()).hexdigest()
            for name in ("tools/pressure.py", "tools/sustain.py")
        },
    }


def prefix(directory, row):
    # Decisions start at ticks 0,3,6,... A stage change that lands within
    # a decision is first seen on the following decision boundary.
    start = sum(row["periods"][:-1]) if row["stage"] == "final" else row["ticks"]
    turn = (start + 2) // 3
    with gzip.open(directory / "replay") as f:
        journal = orjson.loads(f.read())
    actions = journal["actions"]
    assert len(actions) == (row["ticks"] + 2) // 3
    row["decisions_before_final"] = turn
    row["prefix"] = hashlib.sha256(orjson.dumps(actions[:turn])).hexdigest()
    later = actions[turn:]
    row["final_ops"] = {
        op: sum(a["op"] == op for step in later for a in step)
        for op in ("primary", "secondary", "skill", "ultimate", "repair", "dodge", "jump", "revive")
    }
    row["final_motion"] = sum(a["move"] != [0, 0] for step in later for a in step)
    return row


def report(rows):
    policies = ("solo", "crew", "pressure")
    by_policy = {name: [r for r in rows if r["policy"] == name] for name in policies}
    paired = []
    for i in sorted({r["block"] for r in rows}):
        r = {s: next(p for p in g if p["block"] == i) for s, g in by_policy.items()}
        assert len({p["seed"] for p in r.values()}) == 1
        paired.append(
            {
                "block": i,
                "boss": r["crew"]["boss"],
                "equal_orders": r["crew"]["prefix"] == r["pressure"]["prefix"],
                "both_enter": all(r[m]["stage"] == "final" for m in ("crew", "pressure")),
            }
        )
    complete = {q["block"] for q in paired if q["equal_orders"] and q["both_enter"]}
    return {
        "profile": "agent",
        "blocks": len(paired),
        "rows": len(rows),
        "by_policy": {name: group(v) for name, v in by_policy.items()},
        "by_boss": {
            b: {
                name: sum(r["score"] == 1 for r in v if r["boss"] == b)
                for name, v in by_policy.items()
            }
            for b in range(6)
        },
        "prefixes": paired,
        "matching": len(complete),
        "matched_wins": {
            s: sum(r["score"] == 1 and r["block"] in complete for r in by_policy[s])
            for s in ("crew", "pressure")
        },
        "crew_minus_solo": comparison(rows, "solo"),
        "crew_minus_pressure": comparison(rows, "pressure"),
    }


def run(args):
    assert args.jobs > 0 and args.rounds > 0
    path = args.out
    if path.is_file():
        reader = gzip.open if path.suffix == ".gz" else open
        with reader(path, "rt") as fh:
            print(json.dumps(report([json.loads(line) for line in fh]), indent=2))
        return
    server = ROOT / "target/release/expedition"
    trials = list(assignment(args.base, args.rounds))
    spec = {
        "base": args.base,
        "rounds": args.rounds,
        "panel": "sustain",
        "profile": "agent",
        "blocks": args.rounds * 6,
        "episodes": len(trials),
        "digests": revision(server),
    }
    full = path / "rows.jsonl"
    if args.recheck:
        source = args.recheck
        if spec != json.loads((source / "spec.json").read_text()):
            raise ValueError("Use the same design, game build and pilot sources")
        prior = [json.loads(line) for line in (source / "rows.jsonl").read_text().splitlines()]
        if len(prior) != len(trials):
            raise ValueError("Wait for the full original study")
        from recheck import faults

        affected = {p["block"] for p in prior if faults(p)}
        print("Affected blocks", sorted(affected), flush=True)
        args.jobs = 1
        full = path / "sensitivity.jsonl"
    path.mkdir(exist_ok=False, parents=True)
    (path / "spec.json").write_text(json.dumps(spec, indent=2) + "\n")

    def evaluate(case):
        i, t = case
        if args.recheck and t.block not in affected:
            assert (prior[i]["seed"], prior[i]["policy"]) == (t.seed, t.policy)
            return prior[i]
        d = path / t.key
        programs = ["tools/pressure.py" if style == "pressure" else style for style in t.policies]
        raw = episode(d, "agent", t.seed, t.boss, t.lineup, programs, server=server)
        result = prefix(d, readout(t, d, raw))
        (d / "row.json").write_text(json.dumps(result) + "\n")
        return result

    rows = []
    with concurrent.futures.ThreadPoolExecutor(args.jobs) as pool, full.open("w") as file:
        for row in pool.map(evaluate, enumerate(trials)):
            rows.append(row)
            print(json.dumps(row, separators=(",", ":")), file=file, flush=True)
            if len(rows) % 12 == 0:
                print(len(rows), "/", len(trials), flush=True)
    if revision(server) != spec["digests"]:
        raise ValueError("Experiment changed")
    summary = report(rows)
    (path / "report.json").write_text(json.dumps(summary, indent=2) + "\n")
    for name, s in summary["by_policy"].items():
        print(name, s["wins"], "wins,", s["network"]["timeouts"], "timeouts", flush=True)
    print(summary["matching"], "matched final starts", summary["matched_wins"])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("out", type=Path)
    parser.add_argument("--rounds", type=int, default=12)
    parser.add_argument("--base", type=int, default=7021134)
    parser.add_argument("--jobs", type=int, default=3)
    parser.add_argument("--recheck", type=Path)
    run(parser.parse_args())
