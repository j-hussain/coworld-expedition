"""Measure the first change to the public Python example, one seat at a time.

Run from the repository root. No Docker, network service or account required.
The two public-source players use only their individual WebSocket connections.
"""

import argparse
import csv
import gzip
import hashlib
import json
import os
import random
import subprocess
from pathlib import Path

from episode import episode
from extract_player import extract

MANIFEST = Path("dist/coworld_manifest.json")
PATCH = Path("examples/repair.patch")
START = Path("evidence/author/starter-partners/replay")
BASE = 2207853467
ARMS = ("starter", "repair")
FAULTS = ("illegal", "invalid", "late", "timeouts", "absent", "disconnects")


def sha(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()


def save(path, value):
    path.write_text(json.dumps(value, indent=2) + "\n")


def schedule():
    # Keep the inspected episode separate. The next 36 worlds rotate the
    # three pilots together. This holds their classes and turn order fixed
    # within a pair and balances all six selected finals and the three seats.
    train = json.loads(gzip.decompress(START.read_bytes()))["setup"]
    assert train["classes"] == [2, 2, 5]
    yield {"set": "practice", "seat": 0, "seed": train["seed"], "boss": train["boss"]}
    rng = random.Random(BASE)
    for _ in range(2):
        for boss in range(6):
            for seat in range(3):
                yield {"set": "test", "seat": seat, "seed": rng.getrandbits(32), "boss": boss}


def prepare(path):
    for arm in ARMS:
        extract(MANIFEST, path / arm)
    with PATCH.open() as patch:
        subprocess.run(["patch", "-p1"], cwd=path / "repair", stdin=patch, check=True)
    assert sha(path / "starter" / "Dockerfile") == sha(path / "repair" / "Dockerfile")
    players = {arm: path / arm / "minimal.py" for arm in ARMS}
    for pilot in players.values():
        compile(pilot.read_text(), pilot.name, "exec")
    return players


def changed(pair, seat):
    # A different outcome cannot be attributed to a repair if another
    # decision differed first. Report anomalies instead of filtering them.
    a, b = pair
    assert a["setup"] == b["setup"]
    for i, (u, v) in enumerate(zip(a["actions"], b["actions"])):
        if u != v:
            slots = [s for s in range(3) if u[s] != v[s]]
            op = v[seat]["op"] if slots == [seat] else "other"
            return i * 3, op
    return None, "same" if a["actions"] == b["actions"] else "length"


def run(path, plans, players):
    dirs, rows = [], []
    for ix, job in enumerate(plans):
        seat = job["seat"]
        classes = [2, 2, 5]
        classes = classes[-seat:] + classes[:-seat]
        orders, observations = {}, {}
        for arm in ARMS[::-1] if ix % 2 else ARMS:
            pilots = ["crew"] * 3
            pilots[seat] = str(players[arm].resolve())
            folder = path / f"{ix:02}-{arm}"
            dirs.append(folder)
            result = episode(
                folder,
                boss=job["boss"],
                seed=job["seed"],
                classes=classes,
                styles=pilots,
                names=["Pilot 1", "Pilot 2", "Pilot 3"],
            )
            assert result["classes"] == classes
            orders[arm] = json.loads(gzip.decompress((folder / "replay").read_bytes()))
            status = result["players"][seat]
            faults = {k: sum(n[k] for n in result["network"]) for k in FAULTS}
            observations[arm] = dict(
                **job,
                arm=arm,
                classes="".join(map(str, classes)),
                ticks=result["ticks"],
                stage=result["stage"],
                outcome=result["outcome"],
                score=round(result["scores"][0], 4),
                level=result["level"],
                **{k: status["stats"][k] for k in ("downed", "damage", "taken", "repairs", "kits")},
                **faults,
                checksum=result["checksum"],
                replay_sha256=sha(folder / "replay"),
            )
        tick, op = changed([orders[arm] for arm in ARMS], seat)
        for arm in ARMS:
            row = observations[arm]
            row.update(first_change=tick, first_op=op)
            rows.append(row)
        if job["set"] == "practice":
            source = json.loads(gzip.decompress(START.read_bytes()))
            print("Original actions reproduced", source["actions"] == orders["starter"]["actions"])
        print(ix, job["seed"], tick, op, *(r["score"] for r in rows[-2:]), flush=True)
    return dirs, rows


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("directory", type=Path, help="Fresh private directory")
    cli.add_argument(
        "--prepare", action="store_true", help="Extract both player sources and schedule only"
    )
    args = cli.parse_args()
    os.umask(0o077)
    root = args.directory
    root.mkdir(parents=True)
    evidence = root / "evidence"
    evidence.mkdir()
    players = prepare(root)
    plans = list(schedule())
    assert len(set(p["seed"] for p in plans)) == len(plans)
    save(
        evidence / "plan.json",
        dict(
            manifest=sha(MANIFEST),
            patch=sha(PATCH),
            base=BASE,
            programs={k: sha(v) for k, v in players.items()},
            rules=sha(Path("public/rules.wasm")),
            worlds=plans,
        ),
    )
    if args.prepare:
        return
    dirs, rows = run(root, plans, players)
    with (evidence / "pairs.csv").open("w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0]), lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)
    subprocess.run(
        ["node", "tools/verify-series.mjs", "--runs", evidence / "verification.json", *dirs],
        check=True,
    )


if __name__ == "__main__":
    main()
