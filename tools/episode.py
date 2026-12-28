"""Local three-process harness. The official SDK is used separately for packaging and certification."""

import argparse
import json
import os
import secrets
import socket
import subprocess as sp
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def episode(
    directory,
    profile="agent",
    seed=None,
    boss=None,
    classes="025",
    styles="crew",
    human="",
    port=0,
    wait=True,
    show_links=True,
    server=None,
    names=None,
):
    directory = Path(directory).resolve()
    directory.mkdir(mode=0o700, parents=True, exist_ok=True)
    styles = styles.split(",") if isinstance(styles, str) else styles
    if len(styles) == 1:
        styles = styles * 3
    if not port:
        with socket.socket() as s:
            s.bind(("127.0.0.1", 0))
            port = s.getsockname()[1]
    config = {
        "tokens": [secrets.token_hex(18) for _ in range(3)],
        "players": [
            {"name": f"{'human' if str(i) in human else styles[i]} {i + 1}"} for i in range(3)
        ],
        "classes": list(map(int, classes)),
        "player_connect_timeout_seconds": 90 if human else 5,
        "profile": profile,
    }
    if names is not None:
        if len(names) != 3 or any(not isinstance(n, str) or not n for n in names):
            raise ValueError("Provide three non-empty seat labels")
        config["players"] = [{"name": n} for n in names]
    if not human and profile in ("compact", "local"):
        config["selection_seconds"] = 3
    if seed is not None:
        config["seed"] = seed
    if boss is not None:
        config["boss"] = boss
    (directory / "config.json").write_text(json.dumps(config))
    env = dict(os.environ, COGAME_HOST="127.0.0.1", COGAME_PORT=str(port))
    for name, key in [
        ("config.json", "CONFIG"),
        ("results.json", "RESULTS"),
        ("replay", "SAVE_REPLAY"),
        ("events.json", "EVENTS"),
    ]:
        env[f"COGAME_{key}_URI"] = (directory / name).as_uri()
    t = time.monotonic()
    game = sp.Popen(
        [server or ROOT / "target/release/expedition"],
        cwd=ROOT,
        env=env,
        stdout=(directory / "game.log").open("w"),
        stderr=sp.STDOUT,
    )
    players = []
    try:
        base = f"127.0.0.1:{port}"
        for _ in range(150):
            if game.poll() is not None:
                raise RuntimeError((directory / "game.log").read_text())
            try:
                with urllib.request.urlopen(f"http://{base}/healthz", timeout=0.5):
                    break
            except OSError:
                time.sleep(0.02)
        for i, style in enumerate(styles):
            tail = f"player?slot={i}&token={config['tokens'][i]}"
            if str(i) in human:
                if show_links:
                    print(f"Seat {i} • http://{base}/client/{tail}", flush=True)
                continue
            if style == "absent":
                continue
            program = [sys.executable, "policies/client.py", style]
            if style == "minimal":
                program = [sys.executable, "policies/minimal.py"]
            if style.endswith((".py", ".mjs")):
                program = ["node" if style.endswith(".mjs") else sys.executable, style]
            players.append(
                sp.Popen(
                    program,
                    env=dict(os.environ, COWORLD_PLAYER_WS_URL=f"ws://{base}/{tail}"),
                    cwd=ROOT,
                    stdout=(directory / f"policy{i}.log").open("w"),
                    stderr=sp.STDOUT,
                )
            )
        if not wait:
            return game, players, port, config
        if human:
            print(f"Spectate • http://{base}/client/global", flush=True)
        game.wait(timeout=2800 if profile == "local" else 1150)
        for p in players:
            p.wait(timeout=10)
        if game.returncode:
            raise RuntimeError((directory / "game.log").read_text()[-1200:])
        failures = [p.returncode for p in players if p.returncode]
        if failures:
            raise RuntimeError(
                f"Player process failed in {directory} ({failures}). Inspect the individual policy logs."
            )
        result = json.loads((directory / "results.json").read_text())
        result["wall"] = round(time.monotonic() - t, 3)
        return result
    finally:
        if wait:
            for p in players + [game]:
                if p.poll() is None:
                    p.terminate()
                    p.wait(timeout=3)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--profile", choices=["fixture", "compact", "local", "agent"], default="local")
    ap.add_argument("--seed", type=int)
    ap.add_argument("--boss", type=int, choices=range(6))
    ap.add_argument("--classes", default="025")
    ap.add_argument("--styles", default="crew")
    ap.add_argument("--out", default="runs/local")
    ap.add_argument("--human", default=None)
    ap.add_argument("--port", type=int, default=0)
    ap.add_argument("--server", type=Path)
    args = ap.parse_args()
    if args.human is None:
        args.human = "0" if args.profile in ("local", "compact") else ""
    result = episode(
        args.out,
        args.profile,
        args.seed,
        args.boss,
        args.classes,
        args.styles,
        args.human,
        args.port,
        server=args.server,
    )
    print(
        result["outcome"],
        result["scores"],
        result["ticks"] / 30,
        "simulated seconds",
        result["wall"],
        "wall seconds",
        args.out,
        flush=True,
    )
