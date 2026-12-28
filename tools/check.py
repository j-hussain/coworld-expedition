"""Run release checks with supplied Coworld recordings or native socket trials.

Use tools/local.sh or tools/package.sh first for browser work. The archive
checks expect tools/study.py output with at least 36 complete 'pair' blocks
and base 740627241. No tool here submits anything to a hosted service.
"""

import argparse
import json
import os
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
NODE = """arenas basin calibration castings clearance controls docking framing front instances irrigation landscape link locks machines
mills models observatory outcrops quality quays radio rails service shards shells strokes
terraces timber traces transfer warnings waterline""".split()
UNIT = "defence waypoints logistics study pairs".split()


class Tests:
    def __init__(self, args):
        self.out = args.out.resolve()
        self.out.mkdir(exist_ok=True, parents=True)
        self.only = set(args.only or [])
        self.checked = {}

    def run(self, name, *cmd, stdin=None, **env):
        if self.only and name not in self.only:
            return
        log = self.out / f"{name}.log"
        start = time.monotonic()
        with open(log, "w") as stream, open(stdin or os.devnull, "rb") as inputs:
            status = subprocess.run(
                cmd,
                cwd=ROOT,
                env={**os.environ, **env},
                stdin=inputs,
                stdout=stream,
                stderr=subprocess.STDOUT,
            ).returncode
        elapsed = round(time.monotonic() - start, 3)
        self.checked[name] = {"exit": status, "seconds": elapsed}
        print(name, "PASS" if status == 0 else "FAIL", elapsed, "s", flush=True)
        (self.out / "tests.json").write_text(json.dumps(self.checked, indent=2) + "\n")

    def js(self, test, *files, tag=None, **env):
        self.run(tag or test, "node", f"tests/{test}.mjs", *files, **env)

    def core(self):
        self.run("unit", "cargo", "test", "--locked", "--lib")
        self.run("authority", "cargo", "test", "--locked", "--bin", "expedition")
        self.run("clippy", "cargo", "clippy", "--locked", "--all-targets", "--", "-D", "warnings")
        self.run("fmt", "cargo", "fmt", "--check")
        self.run("js-lint", "npm", "run", "lint")
        self.run("py-lint", "ruff", "check", "tools", "tests", "policies", "examples")
        self.run("py-format", "ruff", "format", "--check", "tools", "tests", "policies", "examples")
        self.run("build", "cargo", "build", "--locked", "--release", "--bin", "expedition")
        for name in UNIT + ["contract"]:
            self.run(name, sys.executable, f"tests/{name}.py", "-v")
        for script in ("mill", "plates", "sediment", "skylight"):
            self.run("art-" + script, "node", f"tools/art/{script}.mjs", "--check")
        for name in NODE:
            self.js(name)

    def recording(self, archive):
        archive = archive.resolve()

        def file(block, style):
            return archive / f"{block:04}" / "team" / style / "replay"

        crew = [file(i, "crew") for i in range(36)]
        seats = [file(i, style) for i in range(36) for style in ("crew", "solo")]

        def on(*bosses):
            return [p for i, p in enumerate(seats) if (i // 2) % 6 in bosses]

        for path in seats:
            if not path.is_file():
                raise FileNotFoundError(f"Missing paired replay at {path}")
        self.js("samples", *crew[:24])
        self.run("protocol", sys.executable, "tests/protocol.py", stdin=self.out / "samples.log")
        for name in (
            "nightstroke",
            "releases",
            "restart",
            "vanes",
            "debrief",
            "tactics",
            "plants",
            "guidance",
            "ballistics",
        ):
            self.js(name, *crew[:24])
        for name, bosses in [
            ("pressure", [2]),
            ("refraction", [2]),
            ("lens", [2]),
            ("battery", [3]),
            ("landing", [3]),
            ("rupture", [3, 4]),
            ("haul", [4]),
            ("tension", [5]),
            ("tripline", [5]),
        ]:
            self.js(name, *on(*bosses), STRICT="1")
        self.js("overview", *crew[:12])
        self.js("slope", *crew[:12], STRICT="1")
        self.js("chase", *crew[:12], STRICT="1")
        self.js("effects", *crew[:24], FULL="1", STRIDE="3")
        self.js("full-schema", *crew[:24])

    def browser(self):
        self.js("launcher", self.out / "launcher")
        self.js("browser", self.out / "pilot", CAMERA_TEST="1", INPUT_TEST="20")
        self.js("browser", self.out / "restorer", tag="support", SUPPORT_TEST="1")
        for name in ("party", "repair", "startup", "netplay"):
            self.js(name, self.out / name)
        self.js("party", self.out / "party-2", tag="party-2", SECOND="1")

    def examples(self):
        location = ROOT / "evidence" / "replays"
        self.run("rehearsal", sys.executable, "tests/rehearsal.py")
        for test in ("gallery", "paired", "routes"):
            self.js(test)
        for test, suffix in (
            ("equipment", "d"),
            ("inspector", "f"),
            ("trial", "f"),
            ("retire", "c"),
        ):
            self.js(test, location / f"sample-{suffix}.replay", self.out / test)
        self.js("retire", location / "sample-f.replay", self.out / "retire-f", tag="retire-f")
        self.js(
            "trial",
            location / "sample-f-solo.replay",
            self.out / "trial-wipe",
            "810",
            tag="trial-wipe",
        )

    def finish(self):
        unknown = self.only.difference(self.checked)
        if unknown:
            raise SystemExit(
                "Checks were not selected in this suite: " + ", ".join(sorted(unknown))
            )
        failed = [k for k, c in self.checked.items() if c["exit"]]
        print(len(self.checked), "checks,", len(failed), "failed. See", self.out)
        if failed:
            raise SystemExit(", ".join(failed))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=Path("build/checks"))
    parser.add_argument(
        "--core", action="store_true", help="Run build, rules, network and mesh checks (default)"
    )
    parser.add_argument(
        "--archive", type=Path, help="Test against the first 36 paired cases of a study"
    )
    parser.add_argument(
        "--browser", action="store_true", help="Launch local Chromium tests over real sockets"
    )
    parser.add_argument(
        "--examples", action="store_true", help="Exercise the gallery recordings through the viewer"
    )
    parser.add_argument("--only", nargs="+", help="Re-run named checks within the selected suites")
    args = parser.parse_args()
    suite = Tests(args)
    if args.core or not (args.archive or args.browser or args.examples):
        suite.core()
    if args.archive:
        suite.recording(args.archive)
    if args.browser:
        suite.browser()
    if args.examples:
        suite.examples()
    suite.finish()
