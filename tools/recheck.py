"""Repeat whole study blocks affected by transport faults, one episode at a time.

Retains original results. The comparison is a sensitivity analysis. Never
report only the retest or treat the repeated worlds as independent trials.
"""

import argparse
import json
from pathlib import Path

from study import ESCORT, ROOT, digests, episode, readout, schedule


def faults(row):
    counts = row["network"]
    return sum(
        counts.get(k, 0) for k in ("absent", "timeouts", "disconnects", "illegal", "invalid")
    )


def recheck(study, dest, server):
    spec = json.loads((study / "spec.json").read_text())
    if spec["digests"] != digests(server):
        raise ValueError("Use the same policy source and executable that produced these rows")
    rows = [json.loads(line) for line in (study / "rows.jsonl").read_text().splitlines()]
    if len(rows) != spec["episodes"]:
        raise ValueError("Wait for the original study to complete")
    composition = "assignment" in spec
    if composition:
        from compositions import aggregate, design

        trials = design(spec["base"], spec["rounds"])
        if spec["assignment"] != [[t.seed, t.boss, t.lineup] for t in trials]:
            raise ValueError("Unexpected composition assignments")
    else:
        trials = [
            t
            for t in schedule(spec["base"], spec["rounds"], spec["panel"])
            if t.block < spec["blocks"]
        ]
    group = "world" if composition else "block"
    affected = {row[group] for row in rows if faults(row)}
    dest.mkdir(parents=True, exist_ok=False)
    print(len(affected), "blocks affected", sum(faults(r) for r in rows), "faults", flush=True)
    replaced = []
    log = []
    for t, row in zip(trials, rows, strict=True):
        if (t.seed, t.policy, t.slot) != (row["seed"], row["policy"], row["slot"]):
            raise ValueError("Unexpected order of rows")
        if row[group] not in affected:
            replaced.append(row)
            continue
        folder = dest / t.key
        players = [ESCORT if name == "escort" else name for name in t.policies]
        result = episode(folder, spec["profile"], t.seed, t.boss, t.lineup, players, server=server)
        new = readout(t, folder, result)
        if composition:
            new["world"] = row["world"]
        replaced.append(new)
        (folder / "row.json").write_text(json.dumps(new, indent=2))
        identical = row["evidence"]["checksum"] == new["evidence"]["checksum"]
        check = dict(
            key=t.key,
            initial_faults=faults(row),
            repeat_faults=faults(new),
            initial_score=row["score"],
            repeat_score=new["score"],
            same_state=identical,
        )
        log.append(check)
        print(
            t.key,
            check["initial_faults"],
            "to",
            check["repeat_faults"],
            row["score"],
            new["score"],
            identical,
            flush=True,
        )
    if spec["digests"] != digests(server):
        raise ValueError("Experiment changed during recheck")
    (dest / "sensitivity.jsonl").write_text(
        "".join(json.dumps(r, separators=(",", ":")) + "\n" for r in replaced)
    )
    if composition:
        (dest / "report.json").write_text(json.dumps(aggregate(replaced), indent=2) + "\n")
    (dest / "changes.json").write_text(json.dumps(dict(spec=spec, checks=log), indent=2) + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("study", type=Path)
    parser.add_argument("dest", type=Path)
    parser.add_argument("--server", type=Path, default=ROOT / "target/release/expedition")
    args = parser.parse_args()
    recheck(args.study.resolve(), args.dest.resolve(), args.server.resolve())
