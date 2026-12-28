"""Exercise a paced browser seat through the real Coworld CLI with two containers.

Use a fresh output path. Keep the run directory private. The generated report
contains measurements and public game details, never player access links.
"""

import argparse
import datetime as dt
import json
import os
import signal
import subprocess
import sys
import tempfile
from pathlib import Path

from budget import MANIFEST, Monitor, metadata, platform_record


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("out", type=Path)
    parser.add_argument("--variant", choices=["compact", "local"], default="compact")
    parser.add_argument("--boss", type=int, choices=range(6), default=3)
    parser.add_argument(
        "--height", type=int, choices=[720, 810, 900, 1080, 1440, 2160], default=1080
    )
    args = parser.parse_args()
    os.umask(0o077)
    out = args.out
    if out.exists() or out.with_name(out.name + "-browser").exists():
        parser.error("Use a fresh output directory")
    out.parent.mkdir(exist_ok=True, parents=True)
    shots = out.with_name(out.name + "-browser")
    shots.mkdir()
    cfg = json.loads(Path(MANIFEST).read_text())
    system = platform_record()
    timeout = 1070 if args.variant == "compact" else 2480
    command = [
        "coworld",
        "play",
        MANIFEST,
        "--variant",
        args.variant,
        "--timeout-seconds",
        str(timeout),
        "--no-open-browser",
        "-o",
        str(out),
    ]
    browser = ["node", "tools/live-test.mjs"]
    env = {**os.environ, "PLAY_HEIGHT": str(args.height), "METRICS": "1"}
    with tempfile.TemporaryDirectory() as private:
        # The transient log contains the CLI's seat links and is deleted on exit.
        log = Path(private) / "play.log"
        with log.open("wb") as stream:
            monitor = Monitor(cfg, seat=1)
            stamp = dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat()
            game = subprocess.Popen(command, stdout=stream, stderr=stream)
            pilot = None
            try:
                pilot = subprocess.Popen([*browser, log, shots, str(args.boss)], env=env)
                while game.poll() is None:
                    monitor.sample()
                    if pilot.poll() not in (None, 0):
                        raise RuntimeError("Browser seat exited early")
                    if monitor.now() > timeout + 90:
                        raise RuntimeError("Play deadline exceeded")
                    try:
                        game.wait(timeout=1 if monitor.samples else 0.15)
                    except subprocess.TimeoutExpired:
                        pass
                elapsed = monitor.now()
                if game.returncode:
                    raise RuntimeError("Coworld play exited with status " + str(game.returncode))
                if pilot.wait(timeout=30) != 0:
                    raise RuntimeError("Browser exercise failed")
            finally:
                monitor.api.close()
                for proc in (pilot, game):
                    if proc and proc.poll() is None:
                        proc.send_signal(signal.SIGINT)
                        try:
                            proc.wait(timeout=45)
                        except subprocess.TimeoutExpired:
                            proc.kill()
                            proc.wait()
    report = dict(
        started=stamp,
        command=command,
        platform=system,
        cli_seconds=elapsed,
        interval_s=1,
        containers=monitor.dump(),
        browser_seat=1,
        height=args.height,
        **metadata(out),
    )
    print("Run", out, "took", elapsed, "seconds including CLI teardown", flush=True)
    (out / "limits.json").write_text(json.dumps(report, indent=2) + "\n")
    (out / "raw-limits.json").write_text(json.dumps(monitor.samples) + "\n")
    subprocess.run(
        [sys.executable, "tools/live-report.py", shots / "frames.jsonl", "-o", out / "render.json"],
        check=True,
    )
    subprocess.run(["node", "tools/check-replay.mjs", out / "replay"], check=True)
    if set(report["containers"]) != {"game", "player-0", "player-2"}:
        raise RuntimeError("Missing cgroup measurements")
    if (report["profile"], report["classes"][1], report["boss"]) != (args.variant, 2, args.boss):
        raise RuntimeError("Browser selection did not resolve as requested")


if __name__ == "__main__":
    main()
