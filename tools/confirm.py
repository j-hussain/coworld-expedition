"""Run selected checks on a built package with the real, local Coworld CLI.

Run from the repository root. 'agents' expands to the reviewed job schedule.
Uses a fresh private directory per job. No publishing commands.
"""

import argparse
import datetime as dt
import json
import os
import re
import subprocess
import sys
import time
from pathlib import Path

from budget import MANIFEST
from proof import sha


def python(script, *args):
    subprocess.run([sys.executable, f"tools/{script}.py", *args], check=True)


def certify(root):
    cmd = ["coworld", "certify", MANIFEST, "--no-open-report"]
    previous = set(Path("tmp").glob("coworld-cert-*"))
    stamp = dt.datetime.now(dt.timezone.utc).isoformat()
    with (root / "certify.log").open("xb") as stream:
        start = time.perf_counter()
        status = subprocess.run(cmd, stdout=stream, stderr=stream)
        elapsed = round(time.perf_counter() - start, 3)
    clock = dict(
        started=stamp,
        argv=cmd,
        cli_seconds=elapsed,
        exit_code=status.returncode,
        manifest_sha256=sha(Path(MANIFEST).read_bytes()),
    )
    (root / "certify.json").write_text(json.dumps(clock, indent=2) + "\n")
    status.check_returncode()
    # The local 0.1.69 runner puts new certification reports in the
    # project tmp directory. Never guess if two certifiers overlapped.
    fresh = set(Path("tmp").glob("coworld-cert-*")) - previous
    found = [p for p in fresh if (p / "certification_report.html").is_file()]
    if len(found) != 1:
        raise RuntimeError(f"Expected one new certification workspace, found {len(found)}")
    print("Local certification", elapsed, "s", found[0], flush=True)
    return found[0]


def run_job(root, job, target, boss, height):
    name = job["name"]
    print("Running", name, flush=True)
    workspace = root / name
    if name == "fixture":
        workspace = certify(root)
    elif name in ("local", "compact"):
        python("mixed", workspace, "--variant", name, "--height", str(height), "--boss", str(boss))
    else:
        params = ["--samples"]
        if job["verify"]:
            params.append("--verify")
        if job["options"]:
            spec = root / (name + ".json")
            python("request", spec, *job["options"])
            params.extend(["--episode", spec])
        python("budget", workspace, *params)
    python("proof", workspace, target / name)
    if job.get("diagnostic"):
        subprocess.run(
            [
                sys.executable,
                "tests/wire/audit.py",
                workspace,
                "--out",
                target / name / "probe.json",
            ],
            check=True,
        )
    if name == "fixture":
        (target / name / "clock.json").write_bytes((root / "certify.json").read_bytes())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("work", type=Path)
    parser.add_argument(
        "jobs", nargs="+", help="fixture, agents, diagnostics, job names, compact or local"
    )
    parser.add_argument("--schedule", type=Path, default=Path("evidence/official/schedule.json"))
    parser.add_argument("--evidence", type=Path, help="Defaults to WORK/verified")
    parser.add_argument("--boss", type=int, default=3, choices=range(6), help="Browser vote")
    parser.add_argument("--height", type=int, default=1080, help="Browser height in pixels")
    args = parser.parse_args()
    schedule = json.loads(args.schedule.read_bytes())["jobs"]
    by_name = {job["name"]: job for job in schedule}
    if len(by_name) != len(schedule) or any(not re.fullmatch("[a-z0-9-]+", k) for k in by_name):
        parser.error("Schedule names must be unique slugs")
    jobs = []
    for requested in args.jobs:
        if requested in ("agents", "diagnostics"):
            diagnostic = requested == "diagnostics"
            jobs.extend(job for job in schedule if job.get("diagnostic", False) == diagnostic)
        elif requested in ("fixture", "compact", "local"):
            jobs.append({"name": requested})
        elif requested in by_name:
            jobs.append(by_name[requested])
        else:
            parser.error("Unknown job " + requested)
    if len({j["name"] for j in jobs}) != len(jobs):
        parser.error("List each job only once")
    os.umask(0o077)
    root = args.work
    target = args.evidence or root / "verified"
    # Keep clock records portable and free from personal directory prefixes.
    if root.is_absolute() or ".." in root.parts or root.parts[:1] != ("runs",):
        parser.error("Use a path under runs/ relative to the repository root")
    for job in jobs:
        name = job["name"]
        paths = [root / name, target / name, root / (name + ".json")]
        if name == "fixture":
            paths.extend([root / "certify.log", root / "certify.json"])
        if any(p.exists() for p in paths):
            parser.error("Use a fresh output path for " + name)
    root.mkdir(exist_ok=True, parents=True)
    digest = sha(Path(MANIFEST).read_bytes())
    for job in jobs:
        run_job(root, job, target, args.boss, args.height)
        if digest != sha(Path(MANIFEST).read_bytes()):
            raise RuntimeError("The package changed during measurement")


if __name__ == "__main__":
    main()
