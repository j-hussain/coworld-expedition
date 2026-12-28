"""Aggregate evenly sampled phases from tools/openings.mjs.

Uptime is tick-weighted across observed combat, excluding reconfiguration.
A brief opening between two samples can be missed. Counts are conditional
on reaching the phase and differ when survival differs.
"""

import argparse
import json
from collections import defaultdict
from pathlib import Path


def summary(path, by_machine):
    buckets = defaultdict(list)
    with path.open() as stream:
        for line in stream:
            row = json.loads(line)
            key = (row["stage"], row["machine"] if by_machine else -1, row["phase"])
            buckets[key].append(row)
    print(path.stem)
    print("period  id phase    n   time   break   stun expose charge guard  combo  crew")
    for (stage, machine, phase), rows in sorted(buckets.items()):
        count = len(rows)

        def total(field):
            return sum(row[field] for row in rows)

        def uptime(field):
            return total(field) / max(1, total("active"))

        print(
            f"{stage:<7} {machine:2} {phase:5} {count:4} {total('active') / 30 / count:6.1f}"
            f"  {total('breaks') / count:6.1f} {uptime('stagger'):6.1%} {uptime('opening'):6.1%}"
            f" {uptime('charging'):6.1%} {uptime('support'):5.1%} {total('couplings') / count:6.1f}"
            f" {uptime('all'):5.1%}"
        )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("files", type=Path, nargs="+")
    parser.add_argument("--by-machine", action="store_true")
    args = parser.parse_args()
    for file in args.files:
        summary(file, args.by_machine)
