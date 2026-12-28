"""Compare public socket frames against the offline policy exercise.

The parent launches three independent processes and a real local server in an
isolated temporary directory. Each child receives exactly one authorised URL.
"""

import argparse
import asyncio
import json
import os
import subprocess
import sys
from itertools import zip_longest
from pathlib import Path
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
COMMAND = ["node", "tools/rehearsal.mjs"]


async def record():
    import orjson
    from websockets.asyncio.client import connect

    sys.path.insert(0, str(ROOT / "policies"))
    from strategy import Pilot

    async with connect(
        os.environ["COWORLD_PLAYER_WS_URL"], ping_timeout=None, compression=None, proxy=None
    ) as ws:
        selected = False
        pilot = None
        async for frame in ws:
            msg = orjson.loads(frame)
            if msg["type"] == "selection" and not selected:
                selected = True
                await ws.send(json.dumps({"class": msg["classes"][msg["slot"]], "ready": True}))
            if msg["type"] == "final":
                return
            if msg["type"] != "observation":
                continue
            print(frame)
            if pilot is None:
                pilot = Pilot(msg["slot"], msg["info"], "crew")
            world = msg["world"]
            action = pilot.decide(world)
            await ws.send(orjson.dumps({"tick": world["tick"], "action": action}), text=True)
    raise RuntimeError("Closed without final")


def check_seat(d, seat):
    count = 0
    stages = set()
    with (d / f"policy{seat}.log").open() as source:
        with subprocess.Popen(
            [*COMMAND, "view", str(d / "replay"), str(seat)], stdout=subprocess.PIPE, text=True
        ) as view:
            for stored, actual in zip_longest(view.stdout, source):
                assert stored and actual, (seat, count, "length mismatch")
                replayed, live = map(json.loads, (stored, actual))
                assert replayed == live, (seat, count, "packet mismatch")
                stages.add(live["world"]["stage"])
                assert live["slot"] == seat and "seed" not in live.get("info", {})
                assert set(live) <= {"type", "v", "slot", "last", "world", "info"}
                assert ("info" in live) == (count == 0)
                count += 1
            assert view.wait(timeout=10) == 0
    assert len(stages) == 6
    return count


def exercise():
    def run(*args, stdin=None, error=False):
        proc = subprocess.run(
            [*COMMAND, *map(str, args)],
            input=stdin,
            capture_output=True,
            text=True,
            timeout=30,
        )
        assert proc.returncode == (2 if error else 0), (args[:2], proc.stderr[:240])
        return proc.stdout

    replay = "evidence/replays/sample-pilot.replay"
    clip = run("view", replay, 0, 20877, 8)
    obs = [json.loads(row) for row in clip.splitlines()]
    assert [m["world"]["tick"] for m in obs] == list(range(20877, 20901, 3))
    assert all("info" not in row for row in obs[1:])
    assert set(obs[0]["world"]["cleared"]) == {
        s["id"] for s in obs[0]["info"]["sites"] if s["cleared"]
    }
    order = subprocess.check_output(
        [sys.executable, "examples/repair.py"], input=clip, text=True, timeout=5
    )
    assert json.loads(order) == {"tick": 20892, "action": {"op": "repair"}}
    tests = order + order.replace("20892", "20877")
    result = [json.loads(r) for r in run("test", replay, 0, 60, stdin=tests).splitlines()]
    repair, early = result
    assert repair["self"]["hp"] == 76 and repair["self"]["damage"] == -116
    assert repair["self"]["downed"] == -1 and repair["first_invalid"][0]["tick"] == 20919
    assert early["rejected"] == "committed"
    run("view", replay, 1, 11, 5, error=True)
    run("view", replay, 3, 0, 1, error=True)
    run("test", replay, 2, 10, stdin='{"tick":0,"action":{},"lead":1}', error=True)
    run("test", replay, 1, 30, stdin='{"tick":0,"action":{"private":3}}', error=True)
    probe = Path("evidence/official/interrupt/replay")
    if probe.is_file():
        messages = [json.loads(r) for r in run("view", probe, 1).splitlines()]
        assert messages[1]["last"] == "malformed"
        assert messages[3]["last"] == "invalid"
        assert messages[4]["last"] == "no_repair"
        assert messages[5]["last"] == "timeout"
        assert sum("info" in r for r in messages) == 2
    return result


def test():
    sys.path.insert(0, str(ROOT / "tools"))
    from episode import episode

    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--full", action="store_true")
    args = ap.parse_args()
    diagnostics = exercise()
    with TemporaryDirectory() as root:
        d = Path(root)
        r = episode(
            d,
            profile="agent" if args.full else "fixture",
            classes="025",
            seed=4251833036 if args.full else 18,
            boss=3 if args.full else 4,
            styles="tests/rehearsal.py",
            names=["test 1", "test 2", "test 3"],
        )
        counts = [check_seat(d, n) for n in range(3)]
        assert counts == [(r["ticks"] + 2) // 3] * 3
    print(
        json.dumps(
            {
                "seed": r["seed"],
                "profile": r["profile"],
                "ticks": r["ticks"],
                "outcome": r["outcome"],
                "matched": counts,
                "changes": diagnostics,
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    if "COWORLD_PLAYER_WS_URL" in os.environ:
        asyncio.run(record())
    else:
        test()
