"""Time a local, unmodified Coworld CLI run and sample its four Docker cgroups.

The SDK maps explicitly declared CPU and memory requests to Docker limits
unless the manifest declares separate limits. This stress test runs against
a local Unix Docker socket, without pulling in a Docker library or collecting
a container's environment, credentials or log bodies in its output.
"""

from __future__ import annotations

import argparse
import datetime as dt
import http.client
import json
import os
import platform
import re
import socket
import subprocess
import time
import urllib.parse
from importlib.metadata import version
from pathlib import Path

MIB = 2**20
MANIFEST = "dist/coworld_manifest.json"


def docker(*argv):
    return subprocess.check_output(["docker", *argv], text=True).strip()


class Engine(http.client.HTTPConnection):
    def __init__(self):
        endpoint = os.environ.get("DOCKER_HOST") or docker(
            "context", "inspect", "--format", "{{.Endpoints.docker.Host}}"
        )
        if not endpoint.startswith("unix://"):
            raise RuntimeError("For local Unix Docker sockets only")
        self.path = endpoint[7:]
        super().__init__("localhost", timeout=2)

    def connect(self):
        self.sock = socket.socket(socket.AF_UNIX)
        self.sock.settimeout(2)
        self.sock.connect(self.path)

    def read(self, path):
        try:
            self.request("GET", path)
            response = self.getresponse()
            raw = response.read()
            if response.status != 200:
                return None
            return json.loads(raw)
        except (OSError, http.client.HTTPException, ValueError):
            self.close()
            return None


class Monitor:
    def __init__(self, manifest, attach=False, seat=None):
        self.api = Engine()
        self.image = manifest["game"]["runnable"]["image"]
        self.mode = "play" if seat is not None else "run"
        self.players = [i for i in range(3) if i != seat]
        self.filters = "?all=1&filters=" + urllib.parse.quote(
            json.dumps({"name": [f"^/coworld-{self.mode}-game-"]})
        )
        self.previous = set() if attach else set(self.games())
        self.prefix = None
        self.samples = {}
        self.limits = {}
        self.origin = time.perf_counter()

    def games(self):
        items = self.api.read("/containers/json" + self.filters)
        return [
            n[1:]
            for v in items or []
            if v["Image"] == self.image
            for n in v["Names"]
            if re.match(rf"^/coworld-{self.mode}-game-[0-9a-f]{{16}}$", n)
        ]

    def now(self):
        return round(time.perf_counter() - self.origin, 3)

    def sample(self):
        if not self.prefix:
            fresh = set(self.games()) - self.previous
            if len(fresh) != 1:
                return
            self.prefix = next(iter(fresh)).split("-")[-1]
        names = [f"game-{self.prefix}"] + [f"player-{self.prefix}-{k}" for k in self.players]
        for n in names:
            role = n.replace("-" + self.prefix, "")
            name = f"coworld-{self.mode}-" + n
            if role not in self.limits:
                fmt = "{{.HostConfig.NanoCpus}} {{.HostConfig.Memory}} {{.HostConfig.MemorySwap}} {{.Config.Image}} {{.Image}}"
                try:
                    cpu, memory, swap, image, digest = docker(
                        "inspect", "--format", fmt, name
                    ).split()
                except (subprocess.CalledProcessError, ValueError):
                    continue
                self.limits[role] = dict(
                    cpu=int(cpu) / 1e9,
                    memory=int(memory),
                    memorySwap=int(swap),
                    image=image,
                    image_id=digest,
                )
            point = self.api.read(f"/containers/{name}/stats?stream=false&one-shot=true")
            if not point or not point.get("memory_stats", {}).get("usage"):
                continue
            c = point["cpu_stats"]
            budget = c.get("throttling_data", {})
            net = list(point.get("networks", {}).values())
            self.samples.setdefault(role, []).append(
                dict(
                    wall_s=self.now(),
                    memory_bytes=point["memory_stats"]["usage"],
                    cpu_s=round(c["cpu_usage"]["total_usage"] / 1e9, 6),
                    throttled_s=round(budget.get("throttled_time", 0) / 1e9, 5),
                    periods=budget.get("periods"),
                    throttled_periods=budget.get("throttled_periods"),
                    rx=sum(v["rx_bytes"] for v in net),
                    tx=sum(v["tx_bytes"] for v in net),
                )
            )

    def dump(self):
        summary = {}
        for role, rows in self.samples.items():
            summary[role] = dict(
                limits=self.limits[role],
                samples=len(rows),
                first=rows[0],
                last=rows[-1],
                sampled_max_mib=round(max(v["memory_bytes"] for v in rows) / MIB, 2),
            )
        return summary


def metadata(workspace):
    x = json.loads((workspace / "results.json").read_text())
    policies = []
    for i in range(3):
        log = workspace / f"logs/policy_agent_{i}.log"
        if not log.is_file():
            continue
        for line in log.read_text().splitlines():
            if not line.startswith('{"style":'):
                continue
            obs = json.loads(line)
            policies.append(
                {
                    "slot": i,
                    **({"retries": obs["retries"]} if "retries" in obs else {}),
                    **{k: obs[k] for k in ["style", "calls", "errors", "compute_us", "wall_ms"]},
                }
            )
    completed = next(
        json.loads(line)
        for line in (workspace / "logs/game.stdout.log").read_text().splitlines()
        if '"completed"' in line
    )
    return {
        **{
            key: x[key]
            for key in (
                "profile",
                "seed",
                "boss",
                "classes",
                "ticks",
                "scores",
                "stage",
                "outcome",
                "periods",
                "timing",
                "network",
                "checksum",
            )
        },
        "policies": policies,
        "completed": completed,
        "simulated_s": round(x["ticks"] / 30, 3),
        "sizes": {
            p.name: p.stat().st_size
            for p in [workspace / name for name in ("results.json", "events.json", "replay")]
            if p.is_file()
        },
    }


def platform_record():
    return dict(
        host=f"{platform.system()} {platform.release()} {platform.machine()}",
        docker=docker("version", "--format", "{{.Server.Version}}"),
        engine=docker("info", "-f", "{{.Architecture}} cgroup{{.CgroupVersion}} {{.NCPU}} CPUs"),
        sdk=version("coworld"),
    )


def main():
    arg = argparse.ArgumentParser(description=__doc__)
    arg.add_argument("out", type=Path)
    arg.add_argument("--report", type=Path)
    arg.add_argument("--manifest", default=MANIFEST)
    arg.add_argument("--variant", default="default")
    arg.add_argument("--episode", type=Path, help="Local SDK episode request in place of --variant")
    arg.add_argument("--timeout", default=620, type=int)
    arg.add_argument("--interval", type=float, default=1.0)
    arg.add_argument(
        "--attach",
        action="store_true",
        help="Sample an already running CLI episode. Omits wall time.",
    )
    arg.add_argument("--samples", action="store_true")
    arg.add_argument("--verify", action="store_true", help="Enable Coworld --verify-replay")
    opt = arg.parse_args()
    out = opt.out
    report = opt.report or out / "limits.json"
    if opt.attach and (out / "results.json").exists():
        arg.error("Already finished")
    if not opt.attach and out.exists() and any(out.iterdir()):
        arg.error("Use a new output directory")
    manifest = json.loads(Path(opt.manifest).read_text())
    sysinfo = platform_record()
    monitor = Monitor(manifest, opt.attach)
    args = ["coworld", "run-episode", opt.manifest]
    args += [str(opt.episode)] if opt.episode else ["--variant", opt.variant]
    args += ["--timeout-seconds", str(opt.timeout), "-o", str(out)]
    if opt.verify:
        args.append("--verify-replay")
    started = dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat()
    with (
        subprocess.Popen(args, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        if not opt.attach
        else NoProcess() as cli
    ):
        while True:
            monitor.sample()
            if opt.attach:
                if (out / "results.json").is_file() or monitor.now() > opt.timeout:
                    break
            elif cli.poll() is not None:
                break
            if not monitor.samples:
                time.sleep(0.145)
            else:
                if len(monitor.samples.get("game", [])) % 15 == 1:
                    print(
                        monitor.now(),
                        "s",
                        {
                            k: (v[-1]["cpu_s"], v[-1]["throttled_periods"])
                            for k, v in monitor.samples.items()
                        },
                        flush=True,
                    )
                if opt.attach:
                    time.sleep(opt.interval)
                else:
                    try:
                        cli.wait(timeout=opt.interval)
                        break
                    except subprocess.TimeoutExpired:
                        pass
        elapsed = monitor.now()
        if not opt.attach and cli.returncode:
            raise SystemExit(f"Coworld exited with status {cli.returncode}. Inspect {out}/logs.")
    monitor.api.close()
    if opt.attach:
        time.sleep(0.7)
    evidence = dict(
        started=started,
        command=args if not opt.attach else None,
        platform=sysinfo,
        cli_seconds=elapsed if not opt.attach else None,
        interval_s=opt.interval,
        containers=monitor.dump(),
        **metadata(out),
    )
    report.parent.mkdir(exist_ok=True, parents=True)
    report.write_text(json.dumps(evidence, indent=2) + "\n")
    if opt.samples:
        (out / "raw-limits.json").write_text(json.dumps(monitor.samples) + "\n")
    print(
        report,
        "CLI seconds",
        evidence["cli_seconds"],
        "simulated",
        evidence["simulated_s"],
        "outcome",
        evidence["outcome"],
        "timeouts",
        [s["timeouts"] for s in evidence["network"]],
        flush=True,
    )
    if len(evidence["containers"]) != 4:
        raise SystemExit("Missing container samples")


if __name__ == "__main__":
    from contextlib import nullcontext as NoProcess

    main()
