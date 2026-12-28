"""Summarise a completed matched study. No game, runner or player imports.

For uncertainty intervals, bootstrap complete world blocks. In the mixed
panel this keeps the three related seat substitutions together. Do not
interpret outcomes from different seats as independent victories.
"""

from __future__ import annotations

import argparse
import gzip
import json
import math
import random
from collections import Counter, defaultdict
from pathlib import Path
from statistics import fmean

STYLES = ("reactive", "solo", "crew")
FACTORS = ("formation", "assist")


def quantile(data, fraction):
    values = sorted(data)
    if not values:
        return None
    x = (len(values) - 1) * fraction
    low = int(x)
    return round(values[low] + (values[math.ceil(x)] - values[low]) * (x - low), 5)


def spread(data):
    return {
        key: quantile(data, q)
        for key, q in zip(("min", "p10", "p50", "p90", "max"), (0, 0.1, 0.5, 0.9, 1))
    }


def average(data):
    values = list(data)
    return round(fmean(values), 6) if values else None


def group(rows):
    victors = [r for r in rows if r["outcome"] == "victory"]
    last = [r for r in rows if r["stage"] == "final"]

    def mean(key):
        return average(r[key] for r in rows)

    return {
        "episodes": len(rows),
        "wins": len(victors),
        "win_rate": round(len(victors) / len(rows), 6),
        "score": mean("score"),
        "scores": spread([r["score"] for r in rows]),
        "success_sec": spread([r["ticks"] / 30 for r in victors]),
        "final_success_sec": spread([r["periods"][-1] / 30 for r in victors]),
        "successful_fights_sec": {
            name: spread([r["periods"][index] / 30 for r in victors])
            for name, index in (("night1", 1), ("night2", 3), ("final", 5))
        },
        "final_success_by_boss_sec": {
            str(boss): spread([r["periods"][-1] / 30 for r in victors if r["boss"] == boss])
            for boss in sorted({r["boss"] for r in victors})
        },
        "final_attempts": len(last),
        "mean_level": mean("level"),
        "mean_sites": mean("sites"),
        "mean_intercepts": mean("intercept"),
        "mean_sockets": average(sum(len(x) for x in r["gear"]) / 3 for r in rows),
        "failed_at": dict(
            sorted(Counter(r["stage"] for r in rows if r["outcome"] != "victory").items())
        ),
        "outcomes": dict(sorted(Counter(r["outcome"] for r in rows).items())),
        "mean_recovery": {
            k: average(r["recovery"][k] for r in rows) for k in rows[0].get("recovery", {})
        },
        "mean_stats": {k: average(r["stats"][k] for r in rows) for k in rows[0]["stats"]},
        "network": {k: sum(r["network"][k] for r in rows) for k in rows[0]["network"]},
        "budget": {
            k: spread([r["evidence"][k] for r in rows])
            for k in ("wall", "sim_us", "play_ms", "bytes", "py_us_per_action", "worst_seat_p95_us")
        },
    }


def comparison(rows, control, treatment="crew", draws=5000):
    """Match on a world and focal seat, then aggregate deltas by world."""
    paired = defaultdict(dict)
    for r in rows:
        if r["policy"] not in (control, treatment):
            continue
        k = (r["block"], r["slot"])
        if r["policy"] in paired[k]:
            raise ValueError(f"Duplicate {k}")
        paired[k][r["policy"]] = r

    clusters = defaultdict(list)
    wins = losses = equal = gains = drops = level = 0
    for key, obs in paired.items():
        a, b = obs[control], obs[treatment]
        if any(a[f] != b[f] for f in ("seed", "boss", "classes", "profile", "partners")):
            raise ValueError(f"Mismatched pair in {key}")
        if a["slot"] is not None:
            if any(
                x != y
                for i, (x, y) in enumerate(zip(a["policies"], b["policies"]))
                if i != a["slot"]
            ):
                raise ValueError("Partner changed")
        delta = int(b["outcome"] == "victory") - int(a["outcome"] == "victory")
        score = b["score"] - a["score"]
        clusters[key[0]].append((score, delta))
        gains += score > 0
        drops += score < 0
        level += score == 0
        wins += delta > 0
        losses += delta < 0
        equal += delta == 0

    if not paired:
        return {}
    expected = 3 if rows[0]["panel"] == "mixed" else 1
    # A seat or focal-class breakdown can include fewer than three. Use the
    # same block weight for a full, pre-specified comparison.
    if any(len(x) != expected for x in clusters.values()):
        raise ValueError("Incomplete comparison")
    diffs = [(fmean(d[0] for d in q), fmean(d[1] for d in q)) for _, q in sorted(clusters.items())]
    mean = [average(q[i] for q in diffs) for i in range(2)]
    rng = random.Random(720449)
    estimates = [[], []]
    for _ in range(draws):
        boot = rng.choices(diffs, k=len(diffs))
        for i in range(2):
            estimates[i].append(fmean(v[i] for v in boot))

    def effect(k):
        return {"mean": mean[k], "interval": [quantile(estimates[k], q) for q in (0.025, 0.975)]}

    return {
        "control": control,
        "change": treatment,
        "pairs": len(paired),
        "blocks": len(diffs),
        "score": effect(0),
        "wins": effect(1),
        "score_up_equal_down": [gains, level, drops],
        "victory_up_equal_down": [wins, equal, losses],
    }


def differences(rows, field, control="solo", change="crew"):
    groups = defaultdict(list)
    for r in rows:
        groups[field(r)].append(r)
    result = {}
    for key, vals in sorted(groups.items()):
        by_style = {}
        for policy in (control, change):
            chunk = [r for r in vals if r["policy"] == policy]
            by_style[policy] = {
                "n": len(chunk),
                "wins": sum(r["outcome"] == "victory" for r in chunk),
                "score": average(r["score"] for r in chunk),
            }
        result[str(key)] = by_style
    return result


def report(rows, draws=5000):
    if not rows or len({r["profile"] for r in rows}) != 1:
        raise ValueError("Supply one complete timing profile")
    blocks = {(r["block"], r["seed"]) for r in rows}
    if len({r[1] for r in blocks}) != len(blocks) or len({r[0] for r in blocks}) != len(blocks):
        raise ValueError("Conflicting seed assignments")
    team = [r for r in rows if r["panel"] == "team"]
    mixed = [r for r in rows if r["panel"] == "mixed"]
    out = {
        "profile": rows[0]["profile"],
        "rows": len(rows),
        "blocks": len(blocks),
        "pooled_nights": dict(sorted(Counter(k for r in rows for k in r["nights"]).items())),
        "simulation_ticks": sum(r.get("ticks", 0) for r in rows),
        "bootstrap": {
            "unit": "world block",
            "draws": draws,
            "interval": "percentile 95%",
            "seed": 720449,
        },
    }
    for label, panel, styles in (("team", team, STYLES), ("mixed", mixed, STYLES[1:])):
        if not panel:
            continue
        present = {r["policy"] for r in panel}
        if not {"solo", "crew"}.issubset(present):
            raise ValueError("Need both crew and solo for a paired comparison")
        out[label] = {
            s: group([r for r in panel if r["policy"] == s]) for s in styles if s in present
        }
        out[label]["crew_minus_solo"] = comparison(panel, "solo", draws=draws)
        out[label]["by_boss"] = differences(panel, lambda r: r["boss"])
    if team:
        if any(r["policy"] in FACTORS for r in team):
            for policy in FACTORS:
                out["team"][policy] = group([r for r in team if r["policy"] == policy])
            out["team"]["tactics"] = {
                "route_alone": comparison(team, "solo", "formation", draws),
                "route_with_assistance": comparison(team, "assist", "crew", draws),
                "help_alone": comparison(team, "solo", "assist", draws),
                "help_with_route": comparison(team, "formation", "crew", draws),
            }
        if "reactive" in out["team"]:
            out["team"]["solo_minus_reactive"] = comparison(team, "reactive", "solo", draws)
            out["team"]["crew_minus_reactive"] = comparison(team, "reactive", draws=draws)
        out["team"]["by_lineup"] = differences(team, lambda r: "".join(sorted(r["classes"])))
        out["team"]["by_unique_classes"] = differences(team, lambda r: len(set(r["classes"])))
    if mixed:
        out["mixed"]["by_focal_class"] = differences(mixed, lambda r: r["classes"][r["slot"]])
        out["mixed"]["by_seat"] = differences(mixed, lambda r: r["slot"])
        out["mixed"]["by_partners"] = differences(mixed, lambda r: r["partners"])
        out["mixed"]["partner_effects"] = {
            p: comparison([r for r in mixed if r["partners"] == p], "solo", draws=draws)
            for p in sorted({r["partners"] for r in mixed})
        }
    return out


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("rows", type=Path)
    p.add_argument("-o", "--output", type=Path)
    p.add_argument("--draws", type=int, default=5000)
    args = p.parse_args()
    if args.draws < 1:
        raise ValueError("Draw count must be positive")
    opener = gzip.open if args.rows.suffix == ".gz" else open
    with opener(args.rows, "rt") as stream:
        result = report([json.loads(x) for x in stream], args.draws)
    if args.output:
        args.output.write_text(json.dumps(result, indent=2) + "\n")
        for name in ("team", "mixed"):
            if name not in result:
                continue
            print(name)
            for style in STYLES + FACTORS:
                group_ = result[name].get(style)
                if group_:
                    print(style, group_["wins"], "/", group_["episodes"], "mean", group_["score"])
            print(result[name]["crew_minus_solo"])
    else:
        print(json.dumps(result, indent=2))
