"""Read completed game results. Accept files, episode directories or a batch root."""

import argparse
import json
from pathlib import Path

NAMES = json.loads((Path(__file__).resolve().parents[1] / "data/names.json").read_text())


def records(paths):
    seen = set()
    for source in paths:
        if not source.exists():
            raise SystemExit(f"No such path {source}")
        files = sorted(source.rglob("results.json")) if source.is_dir() else [source]
        for file in files:
            if file.resolve() in seen:
                continue
            seen.add(file.resolve())
            result = json.loads(file.read_text())
            # Intentionally read only the public game result. A job directory
            # can also contain per-seat tokens, image records and private logs.
            if len(result["scores"]) != 3 or len(set(result["scores"])) != 1:
                raise SystemExit(f"Expected three equal team scores in {file}")
            yield file, result
    if not seen:
        raise SystemExit("No results.json files found")


def report(file, r):
    enemy = NAMES["enemies"]
    stage = NAMES["stages"]
    destination = enemy[32 + r["boss"]]
    result = r["outcome"].upper()
    print(f"{file.parent.name}   {r['profile']}   seed {r['seed']}   {destination}")
    print(f"{result}   {stage[r['stage']]}   score {r['scores'][0]:.4f}   level {r['level']}")
    elapsed = r["ticks"] / 30
    play = r["timing"]["play_ms"] / 1000
    labels = ("D1", "N1", "D2", "N2", "Prep", "Final")
    periods = "  ".join(f"{label} {t / 30:.1f}" for label, t in zip(labels, r["periods"]) if t)
    print(f"{elapsed:.1f} s simulated   {play:.2f} s in play   {periods}")
    if r["defeated"]:
        print("Cleared   " + "   ".join(enemy[k] for k in r["defeated"]))
    print("Seat   Chassis       HP  Kits   Dealt   Taken   Downs   Restarts  Ally HP  Protected")
    for i, p in enumerate(r["players"]):
        s = p["stats"]
        chassis = NAMES["classes"][r["classes"][i]]
        print(
            f"  {i}    {chassis:<11} {p['hp']:>4}  {p['kits']:>4}  {s['damage']:>6} "
            f" {s['taken']:>6}   {s['downed']:>5}   {s['revives']:>8} "
            f" {s['ally_repairs']:>7}  {s['ally_prevented']:>9}"
        )
    issues = []
    for i, n in enumerate(r["network"]):
        cols = ("illegal", "invalid", "late", "timeouts", "absent", "disconnects")
        faults = [f"{n[k]} {k}" for k in cols if n[k]]
        if faults:
            issues.append(f"seat {i} " + "  ".join(faults))
    print(f"{sum(n['actions'] for n in r['network']):,} accepted orders", *issues, sep="   ")


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("inputs", nargs="+", type=Path)
    cli.add_argument("--jsonl", action="store_true", help="One complete game result per line")
    args = cli.parse_args()
    for i, (file, result) in enumerate(records(args.inputs)):
        if args.jsonl:
            print(json.dumps(result, separators=(",", ":")))
        else:
            if i:
                print()
            report(file, result)


if __name__ == "__main__":
    main()
