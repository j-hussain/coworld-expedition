"""Summarise route-review.mjs JSON lines grouped by study and policy.

Counts through final preparation are conditional on reaching that stage.
First equip times exclude crews that never equipped the matching core.
"""

import json
import statistics
import sys
from collections import Counter, defaultdict
from pathlib import Path


def mean(values):
    seq = list(values)
    return round(statistics.mean(seq), 3) if seq else None


def summary(rows):
    result = dict(
        n=len(rows),
        wins=sum(x["win"] for x in rows),
        any_equipped=sum(x["at"] is not None for x in rows),
        first_equipped_s=mean(x["at"] for x in rows if x["at"] is not None),
        first_site=Counter(x["firstClear"] for x in rows),
    )
    for key in ("picked", "close", "split", "transfers", "coreTrades"):
        result[key] = mean(x[key] for x in rows)
    result["field_live_links"] = [sum(col) for col in zip(*(x["field"] for x in rows))]
    result["camp_off_on"] = [sum(col) for col in zip(*(x["camp"] for x in rows))]
    result["phases"] = {}
    for phase in ["day1", "night1", "day2", "night2", "prepare", "final"]:
        p = [a for row in rows for a in row["staged"] if a["stage"] == phase]
        if not p:
            continue
        info = {key: mean(s[key] for s in p) for key in p[0] if key != "stage"}
        info["n"] = len(p)
        info["all_tuned"] = sum(s["tune"] == 3 for s in p)
        result["phases"][phase] = info
    return result


def main():
    results = defaultdict(list)
    for file in sys.argv[1:]:
        with open(file) as source:
            for line in source:
                row = json.loads(line)
                study, block, panel, policy = Path(row["file"]).parts[-5:-1]
                results[(study, panel, policy)].append(row)
    for group, rows in sorted(results.items()):
        r = summary(rows)
        print(
            " ".join(group),
            r["n"],
            "teams",
            r["wins"],
            "wins",
            r["first_equipped_s"],
            "s to first core",
            r["close"],
            "close",
            r["split"],
            "split",
            r["transfers"],
            "transfers",
        )
        print(
            "Fields cleared by link count", r["field_live_links"], "camp off/on", r["camp_off_on"]
        )
        for i in ["day1", "prepare"]:
            if i in r["phases"]:
                print(i, r["phases"][i])


if __name__ == "__main__":
    main()
