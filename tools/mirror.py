"""Compare Linux AMD64 episodes to new, independent native socket runs.

Use the public setup from each completed recording including the seat labels
covered by the checksum. Supply no resolved actions to the policies. Retain
mismatches, which can result from scheduling or policy differences.
"""

import argparse
import csv
import gzip
import json
import os
import platform
import subprocess
import time
from importlib.metadata import version
from pathlib import Path

from episode import episode
from measurements import compare_inputs, read, sha
from proof import check


def match(folder, destination, styles):
    raw = (folder / "replay").read_bytes()
    record = json.loads(gzip.decompress(raw))
    setup = record["setup"]
    assert setup["profile"] in ("agent", "fixture")
    t0 = time.perf_counter()
    result = episode(destination, styles=styles, **setup)
    elapsed = round(time.perf_counter() - t0, 4)
    copy = (destination / "replay").read_bytes()
    decoded = gzip.decompress(copy)
    check(decoded, read(destination / "config.json"))
    native = json.loads(decoded)
    assert native["setup"] == setup
    events = (destination / "events.json").read_bytes()
    same_events = events == gzip.decompress((folder / "events.jsonl.gz").read_bytes())
    same_orders = record["actions"] == native["actions"]
    same_state = record["results"]["checksum"] == result["checksum"]
    match = compare_inputs(folder.name, destination.name, native, record)
    if same_orders:
        assert same_events and same_state and match["same_checkpoints"] and match["same_result"]

    def timeouts(replay):
        return sum(n["timeouts"] for n in replay["results"]["network"])

    return copy, dict(
        **match,
        same_events=same_events,
        same_state=same_state,
        native_timeouts=timeouts(native),
        docker_timeouts=timeouts(record),
        elapsed_s=elapsed,
        play_s=result["timing"]["play_ms"] / 1000,
        advance_s=result["timing"]["simulation_us"] / 1e6,
        native_sha256=sha(copy),
        docker_sha256=sha(raw),
        events_sha256=sha(events),
    )


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("work", type=Path)
    cli.add_argument("--source", type=Path, default=Path("evidence/official"))
    cli.add_argument("--out", type=Path)
    cli.add_argument("--only", nargs="+")
    args = cli.parse_args()
    os.umask(0o077)
    jobs = [{"name": "fixture"}, *read(args.source / "schedule.json")["jobs"]]
    jobs = [
        j for j in jobs if not j.get("diagnostic") and (not args.only or j["name"] in args.only)
    ]
    assert jobs and (not args.only or len(jobs) == len(args.only))
    out = args.out or args.work / "verified"
    args.work.mkdir(exist_ok=False, parents=True)
    out.mkdir(exist_ok=False, parents=True)
    rows = []
    for job in jobs:
        name = job["name"]
        styles = "crew"
        if name == "vault-solo":
            styles = "solo"
        elif name == "separate":
            styles = ["policies/minimal.py", "examples/js-player/pilot.mjs", "crew"]
        copy, row = match(args.source / name, args.work / name, styles)
        print(name, row["same_actions"], row["same_state"], row["elapsed_s"], "s", flush=True)
        rows.append(row)
        (out / (name + ".replay")).write_bytes(copy)
    with (out / "comparisons.csv").open("w") as stream:
        writer = csv.DictWriter(stream, list(rows[0]), lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)
    config = dict(
        host=f"{platform.system()} {platform.release()} {platform.machine()}",
        python=platform.python_version(),
        orjson=version("orjson"),
        websockets=version("websockets"),
        node=subprocess.check_output(["node", "--version"], text=True).strip(),
        server_sha256=sha(Path("target/release/expedition").read_bytes()),
        sources={
            p.as_posix(): sha(p.read_bytes())
            for p in [*sorted(Path("policies").glob("*.py")), Path("examples/js-player/pilot.mjs")]
        },
    )
    (out / "environment.json").write_text(json.dumps(config, indent=2) + "\n")
    subprocess.run(
        [
            "node",
            "tools/verify-series.mjs",
            "--runs",
            out / "verification.json",
            *(args.work / job["name"] for job in jobs),
        ],
        check=True,
    )


if __name__ == "__main__":
    main()
