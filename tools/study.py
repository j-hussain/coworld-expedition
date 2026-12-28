"""Paired expedition trials with three independent public WebSocket clients.

This is a native development harness. It is never imported by a player or game.
Use the SDK for packaged runs, certification and hosted evidence.
"""

import argparse
import concurrent.futures
import hashlib
import json
import os
import random
import statistics
import time
from collections import Counter
from dataclasses import asdict, dataclass
from pathlib import Path

from episode import ROOT, episode
from recoveries import recovery_stats

ESCORT = "examples/js-player/pilot.mjs"
STYLES = ("reactive", "solo", "crew")
# Each seat holds each class twice against each boss. Each group of
# four lineups has two of every class and one repeated-class lineup.
# Across the twelve rows every pair of distinct classes is represented.
ROSTERS = ("102", "310", "235", "454", "520", "304", "432", "511", "053", "045", "143", "221")
PARTNERS = (("solo", "solo"), ("reactive", "crew"), ("escort", "solo"))


@dataclass(frozen=True)
class Trial:
    block: int
    seed: int
    boss: int
    lineup: str
    slot: int | None
    policy: str
    policies: tuple[str, str, str]
    partners: str

    @property
    def panel(self):
        return "mixed" if self.slot is not None else "team"

    @property
    def expected(self):
        # The separate Node example always selects Artillerist.
        return "".join("3" if p == "escort" else c for c, p in zip(self.lineup, self.policies))

    @property
    def key(self):
        group = "team" if self.slot is None else f"seat{self.slot}"
        return f"{self.block:04d}/{group}/{self.policy}"


def schedule(base, rounds=1, panel="both"):
    """Seed, world, order and other seats stay fixed within a comparison."""
    assert all(set(Counter(row[i] for row in ROSTERS).values()) == {2} for i in range(3))
    worlds = random.Random(base).sample(range(2**32), 72 * rounds)
    order = random.Random(base + 1)
    trials = []
    for block, seed in enumerate(worlds):
        rep, case = divmod(block, 72)
        row, boss = divmod(case, 6)
        n = (boss + rep) % 3
        raw = ROSTERS[row]
        lineup = raw[n:] + raw[:n]
        common = block, seed, boss, lineup
        group = []
        if panel in ("pair", "team", "both", "factors", "full"):
            styles = STYLES + (("formation", "assist") if panel in ("factors", "full") else ())
            if panel == "pair":
                styles = ("solo", "crew")
            for policy in styles:
                group.append(Trial(*common, None, policy, (policy,) * 3, "same"))
        if panel in ("mixed", "both", "full"):
            # Compare a single policy change in each seat. In one third of
            # the blocks a partner is a separate Node implementation.
            partners = PARTNERS[(row // 4 + boss // 3 + rep) % len(PARTNERS)]
            if (row + boss // 3 + rep) % 2:
                partners = partners[::-1]
            match = "+".join(sorted(partners))
            for slot in range(3):
                for policy in ("solo", "crew"):
                    players = [""] * 3
                    players[slot] = policy
                    players[(slot + 1) % 3], players[(slot + 2) % 3] = partners
                    group.append(Trial(*common, slot, policy, tuple(players), match))
        # Minimise systematic bias from heating or short-lived machine load.
        order.shuffle(group)
        trials.extend(group)
    return trials


def digests(server):
    files = [
        ROOT / "tools/study.py",
        ROOT / "tools/episode.py",
        ROOT / ESCORT,
        *sorted((ROOT / "policies").glob("*.py")),
    ]
    found = {str(p.relative_to(ROOT)): hashlib.sha256(p.read_bytes()).hexdigest() for p in files}
    found["server"] = hashlib.sha256(server.read_bytes()).hexdigest()
    return found


def readout(trial, folder, r):
    if (
        r["seed"] != trial.seed
        or r["boss"] != trial.boss
        or r["classes"] != list(map(int, trial.expected))
    ):
        raise ValueError(f"Unexpected lineup or world in {trial.key}")
    score, *other = r["scores"]
    if (
        other != [score, score]
        or not 0 <= score <= 1
        or (score == 1) != (r["outcome"] == "victory")
    ):
        raise ValueError(f"Score disagreement in {trial.key}")
    net = r["network"]
    clocks = r["timing"]
    stats = [p["stats"] for p in r["players"]]
    votes = []
    for slot, style in enumerate(trial.policies):
        log = (folder / f"policy{slot}.log").read_text()
        if style == "escort":
            if "Shared score" not in log:
                raise ValueError(f"Missing terminal player message at {trial.key} seat {slot}")
            continue
        last = json.loads(log.splitlines()[-1])
        if last["style"] != style or last["errors"] or "complete " + r["outcome"] not in log:
            raise ValueError(f"Player error in {trial.key} seat {slot}")
        votes.append(last["compute_us"] / max(1, last["calls"]))

    def total(k):
        return sum(s[k] for s in stats)

    def count(kind):
        return sum(e["kind"] == kind for e in r["timeline"])

    # This is the whole team's score. Diagnostics are descriptive only.
    return {
        **asdict(trial),
        "panel": trial.panel,
        "classes": trial.expected,
        "profile": r["profile"],
        "outcome": r["outcome"],
        "stage": r["stage"],
        "ticks": r["ticks"],
        "score": round(score, 4),
        "progress": round(r["progress"], 5),
        "periods": r["periods"],
        "level": r["level"],
        "sites": len(r["cleared"]),
        "encounters": r["encounters"],
        "nights": [e["enemy"] for e in r["timeline"] if e["kind"] == "boss" and e["enemy"] < 32],
        "alive": r["alive"],
        "kits": [p["kits"] for p in r["players"]],
        "gear": [p["gear"] for p in r["players"]],
        "recovery": recovery_stats(r),
        "dispatch": count("dispatch"),
        "intercept": count("recover"),
        "stats": {
            k: total(k)
            for k in (
                "taken",
                "damage",
                "ally_repairs",
                "ally_prevented",
                "combos",
                "couplings",
                "taps",
                "supplied",
                "downed",
                "evades",
                "gifts",
                "interrupts",
                "kits",
                "movement",
                "pings",
                "punish",
                "repairs",
                "revives",
                "recalls",
                "reboots",
                "shared",
                "staggers",
                "swaps",
            )
        },
        "network": {
            k: sum(p[k] for p in net)
            for k in ("absent", "actions", "disconnects", "timeouts", "late", "invalid", "illegal")
        },
        "evidence": {
            "checksum": r["checksum"],
            "bytes": (folder / "replay").stat().st_size,
            "wall": r["wall"],
            "paced": clocks["paced"],
            "sim_us": clocks["simulation_us"],
            "play_ms": clocks["play_ms"],
            "py_us_per_action": round(statistics.mean(votes), 2),
            "worst_seat_p95_us": max(q["p95_us"] for q in net),
        },
    }


def run(args):
    if "PILOT_CLASS" in os.environ:
        raise ValueError("Unset PILOT_CLASS to preserve the scheduled assignments")
    if args.jobs < 1 or args.rounds < 1:
        raise ValueError("Jobs and rounds must be positive")
    server = (args.server or ROOT / "target/release/expedition").resolve()
    trials = schedule(args.base, args.rounds, args.panel)
    if args.blocks is not None:
        if args.blocks <= 0:
            raise ValueError("Specify a positive number of blocks")
        trials = [t for t in trials if t.block < args.blocks]
    spec = {
        "base": args.base,
        "rounds": args.rounds,
        "panel": args.panel,
        "profile": args.profile,
        "blocks": len({t.block for t in trials}),
        "episodes": len(trials),
        "rosters": ROSTERS,
        "partners": PARTNERS,
        "digests": digests(server),
    }
    spec_json = json.dumps(spec, sort_keys=True, indent=2) + "\n"
    if args.list:
        print(spec_json.strip())
        for t in trials:
            print(t.key, t.seed, t.boss, t.expected, *t.policies)
        return
    out = args.output.resolve()
    out.mkdir(parents=True, exist_ok=True)
    plan = out / "spec.json"
    if args.resume and plan.exists():
        if plan.read_text() != spec_json:
            raise RuntimeError("Study configuration or executable changed")
    else:
        if any(out.iterdir()):
            raise FileExistsError("Use a new output directory or --resume")
        plan.write_text(spec_json)

    def evaluate(t):
        folder = out / t.key
        done = folder / "row.json"
        if done.exists():
            return json.loads(done.read_text())
        policies = [ESCORT if name == "escort" else name for name in t.policies]
        r = episode(folder, args.profile, t.seed, t.boss, t.lineup, policies, server=server)
        row = readout(t, folder, r)
        temp = folder / "partial.json"
        temp.write_text(json.dumps(row, separators=(",", ":")) + "\n")
        temp.replace(done)
        return row

    print(len(trials), "scheduled episodes in", spec["blocks"], "blocks", flush=True)
    started = time.monotonic()
    rows = []
    with concurrent.futures.ThreadPoolExecutor(args.jobs) as pool:
        for i, row in enumerate(pool.map(evaluate, trials)):
            rows.append(row)
            if (i + 1) % 9 == 0 or i + 1 == len(trials):
                print(
                    i + 1,
                    "of",
                    len(trials),
                    round(time.monotonic() - started),
                    "seconds",
                    "transport",
                    sum(
                        r["network"][k]
                        for r in rows
                        for k in ("absent", "timeouts", "invalid", "illegal")
                    ),
                    flush=True,
                )
    if spec["digests"] != digests(server):
        raise RuntimeError("Changed code during study")
    with (out / "rows.jsonl").open("w") as stream:
        for row in rows:
            stream.write(json.dumps(row, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument(
        "--base",
        type=int,
        required=True,
        help="Independent random generator seed for world assignment",
    )
    parser.add_argument(
        "--rounds",
        type=int,
        default=1,
        help="Each round contains 72 independent seed and roster blocks",
    )
    parser.add_argument("--blocks", type=int, help="Use a prefix for a smoke test only")
    parser.add_argument(
        "--panel", choices=["both", "pair", "team", "mixed", "factors", "full"], default="both"
    )
    parser.add_argument("--profile", choices=["agent", "compact"], default="agent")
    parser.add_argument("--jobs", type=int, default=3)
    parser.add_argument("--server", type=Path)
    parser.add_argument(
        "--list", action="store_true", help="Print the design without starting any episodes"
    )
    parser.add_argument("--resume", action="store_true")
    run(parser.parse_args())
