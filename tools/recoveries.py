"""Time spent disabled, measured from the public timeline in results.

At dusk a down pilot stays offline. A night victory returns surviving allies
and down pilots to the next stage together. Track both transitions explicitly.
"""

from collections import Counter


def recovery_stats(result):
    pending = {}
    stats = dict(
        disabled_ticks=0,
        day_disabled_ticks=0,
        longest_disabled_ticks=0,
        lost_gear=0,
        lost_kits=0,
        long_outages=0,
        down_at_dusk=0,
    )
    daytime = [(0, result["periods"][0])]
    if result["periods"][2]:
        start = sum(result["periods"][:2])
        daytime.append((start, start + result["periods"][2]))

    def finish(slot, tick):
        if slot not in pending:
            raise ValueError(f"Unexpected recovery of pilot {slot} at {tick}")
        start = pending.pop(slot)
        span = tick - start
        stats["disabled_ticks"] += span
        stats["longest_disabled_ticks"] = max(span, stats["longest_disabled_ticks"])
        stats["long_outages"] += int(span >= 30 * 60)
        stats["day_disabled_ticks"] += sum(max(0, min(tick, b) - max(start, a)) for a, b in daytime)

    for e in result["timeline"]:
        kind = e["kind"]
        if kind == "down":
            if e["agent"] in pending:
                raise ValueError("Two successive shutdowns")
            pending[e["agent"]] = e["tick"]
        elif kind in ("revive", "recall"):
            finish(e["to"], e["tick"])
        elif kind == "reboot":
            stats["lost_gear"] += int(e.get("lost") is not None)
            stats["lost_kits"] += int(e.get("kit", False))
            finish(e["agent"], e["tick"])
        elif kind == "stage" and e["stage"] in ("day2", "prepare", "final"):
            for j in list(pending):
                finish(j, e["tick"])
        elif kind == "stage" and e["stage"].startswith("night"):
            stats["down_at_dusk"] += len(pending)
    for j in list(pending):
        finish(j, result["ticks"])
    return stats


if __name__ == "__main__":
    import json
    import sys
    from pathlib import Path

    for folder in map(Path, sys.argv[1:]):
        totals = Counter()
        longest = None
        for file in sorted(folder.rglob("results.json")):
            result = json.loads(file.read_bytes())
            stats = recovery_stats(result)
            totals.update(stats)
            totals.update(e["kind"] for e in result["timeline"])
            totals["score"] += result["scores"][0]
            totals["episodes"] += 1
            longest = max(longest or (0, ""), (stats["longest_disabled_ticks"], str(file.parent)))
        if totals["episodes"]:
            print(
                folder,
                round(totals["score"] / totals["episodes"], 3),
                totals["victory"],
                "wins",
                totals["down"],
                "downs",
                totals["revive"],
                "restarts",
                totals["recall"],
                "recalls",
                totals["reboot"],
                "auto",
                totals["down_at_dusk"],
                "offline at dusk",
                round(totals["disabled_ticks"] / 30 / totals["episodes"] / 3, 1),
                "s/seat",
                round(longest[0] / 30, 1),
                "s max",
                longest[1],
            )
