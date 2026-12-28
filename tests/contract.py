"""Exercise a release authority as an untrusted client and a loopback artifact server.

Run 'source tools/env.sh; python tests/contract.py -v' after the native and client builds.
The official SDK's build, play, replay and certify flows are tested separately.
"""

import asyncio
import gzip
import http.server
import json
import os
import secrets
import socket
import subprocess
import sys
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.request
from pathlib import Path

from jsonschema import Draft202012Validator
from websockets.asyncio.client import connect
from websockets.asyncio.server import serve
from websockets.exceptions import ConnectionClosed, InvalidStatus

ROOT = Path(__file__).resolve().parents[1]
SCHEMA = Draft202012Validator(json.loads((ROOT / "docs/results.schema.json").read_text()))


def get(url):
    try:
        with urllib.request.urlopen(url, timeout=1) as reply:
            return reply.status, reply.read()
    except urllib.error.HTTPError as exc:
        return exc.code, exc.read()


def start(port, directory, config, **artifacts):
    with (directory / "config.json").open("w") as f:
        json.dump(config, f)
    env = dict(os.environ, COGAME_HOST="127.0.0.1", COGAME_PORT=str(port))
    for key, filename in [
        ("CONFIG", "config.json"),
        ("SAVE_REPLAY", "replay"),
        ("RESULTS", "results.json"),
        ("EVENTS", "events.json"),
    ]:
        env["COGAME_" + key + "_URI"] = (directory / filename).as_uri()
    env.update(artifacts)
    with (directory / "log").open("wb") as log:
        return subprocess.Popen(
            [ROOT / "target/release/expedition"], env=env, stdout=log, stderr=log, cwd=ROOT
        )


def reserve_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def config():
    return {
        "tokens": [secrets.token_hex(17) for _ in range(3)],
        "players": [{"name": name} for name in ("One", "Two", "三")],
        "classes": [0, 1, 2],
        "profile": "fixture",
        "seed": 893273,
        "player_connect_timeout_seconds": 3,
        "selection_seconds": 1,
    }


class Contract(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(prefix="expedition space ")
        self.addCleanup(temp.cleanup)
        self.folder = Path(temp.name)
        self.port = reserve_port()
        self.web = f"http://127.0.0.1:{self.port}"
        self.ws = f"ws://127.0.0.1:{self.port}"
        self.cfg = config()

    async def launch(self, **env):
        self.process = start(self.port, self.folder, self.cfg, **env)

        def stop():
            if self.process.poll() is None:
                self.process.terminate()
                self.process.wait(3)

        self.addCleanup(stop)
        for _ in range(100):
            try:
                self.assertEqual(get(self.web + "/healthz"), (200, b"ok"))
                return
            except OSError:
                if self.process.poll() is not None:
                    self.fail("Premature game exit")
                await asyncio.sleep(0.02)
        self.fail("Unready server")

    def seat(self, slot):
        return f"/player?slot={slot}&token=" + self.cfg["tokens"][slot]

    async def finish(self, encoded=None, resultdata=None, lines=None):
        self.assertEqual(await asyncio.to_thread(self.process.wait, 8), 0)
        r = json.loads(resultdata or (self.folder / "results.json").read_bytes())
        SCHEMA.validate(r)
        self.assertEqual(r["scores"], [r["scores"][0]] * 3)
        record = json.loads(gzip.decompress(encoded or (self.folder / "replay").read_bytes()))
        self.assertEqual(record["results"], r)
        self.assertEqual(len(record["actions"]), (r["ticks"] + 2) // 3)
        self.assertEqual(len(record["fallbacks"]), 3)
        for slot, runs in enumerate(record["fallbacks"]):
            counters = r["network"][slot]
            # Invalid lobby packets have no tick and do not consume a decision.
            self.assertEqual(
                sum(f["count"] for f in runs), len(record["actions"]) - counters["actions"]
            )
            for name, key in [("absent", "absent"), ("timeout", "timeouts")]:
                self.assertEqual(
                    sum(f["count"] for f in runs if f["reason"] == name), counters[key]
                )
            last = 0
            for f in runs:
                self.assertGreater(f["count"], 0)
                self.assertGreaterEqual(f["tick"], last)
                self.assertEqual(f["tick"] % 3, 0)
                self.assertRegex(f["reason"], "^[a-z_]+$")
                last = f["tick"] + 3 * f["count"]
                for frame in record["actions"][f["tick"] // 3 : last // 3]:
                    self.assertEqual(frame[slot]["op"], "idle")
                    self.assertEqual(frame[slot]["move"], [0, 0])
        events = [
            json.loads(line)
            for line in (lines or (self.folder / "events.json").read_bytes()).splitlines()
        ]
        self.assertEqual(events[0], {"tick": 0, "kind": "stage", "stage": "day1"})
        self.assertEqual(events[-1]["kind"], r["outcome"])
        self.assertTrue(
            all(isinstance(e["kind"], str) and isinstance(e["tick"], int) for e in events)
        )
        self.assertEqual([e["tick"] for e in events], sorted(e["tick"] for e in events))
        for data in (record, r, events, (self.folder / "log").read_text()):
            for token in self.cfg["tokens"]:
                self.assertNotIn(token, str(data))
        return record

    def check(self, raw):
        for secret in self.cfg["tokens"]:
            self.assertNotIn(secret, raw)
        message = json.loads(raw)
        if message["type"] != "final":
            self.assertNotIn('"seed":', raw)
            self.assertNotIn('"rng":', raw)
        return message

    async def test_auth_ping_and_bad_inputs(self):
        self.after_disconnect = asyncio.Event()
        await self.launch()
        self.assertEqual(get(self.web + "/client/global")[0], 200)
        self.assertEqual(get(self.web + "/client" + self.seat(0))[0], 200)
        for bad in [
            self.seat(0).replace("slot=0", "slot=1"),
            self.seat(0).replace("slot=0", "slot=3"),
            self.seat(0) + "x",
        ]:
            self.assertEqual(get(self.web + "/client" + bad)[0], 401)
            with self.assertRaises(InvalidStatus) as error:
                async with connect(self.ws + bad, proxy=None):
                    self.fail("Unexpected seat")
            self.assertEqual(error.exception.response.status_code, 401)
        async with asyncio.timeout(10), connect(self.ws + "/global", proxy=None) as observer:
            pong = await observer.ping(b"watch")
            await asyncio.wait_for(pong, 1)
            await observer.send('{"class":4,"boss":0,"ready":true}')
            readonly = asyncio.create_task(self.watch(observer))
            tasks = [asyncio.create_task(self.play(i)) for i in range(3)]
            states = await asyncio.gather(*tasks, readonly)
        record = await self.finish()
        results = record["results"]
        self.assertTrue(all(state == results for state in states))
        self.assertEqual(results["classes"], [2, 3, 4])
        self.assertEqual(results["boss"], 5)
        a, b, c = results["network"]
        faults = record["fallbacks"][0]
        self.assertEqual(
            [f["reason"] for f in faults[:5]],
            ["malformed", "invalid", "no_repair", "malformed", "timeout"],
        )
        self.assertEqual(
            sum(f["count"] for f in faults if f["reason"] in ("malformed", "invalid")) + 1,
            a["invalid"],
        )
        self.assertGreaterEqual(a["invalid"], 5)
        self.assertGreaterEqual(a["illegal"], 1)
        self.assertGreaterEqual(a["late"], 1)
        self.assertEqual(a["timeouts"], 1)
        self.assertLess(record["actions"][10][0]["move"][0], -0.39)
        self.assertGreater(b["actions"], 20)
        self.assertGreaterEqual(c["connections"], 2)
        self.assertGreaterEqual(c["disconnects"], 1)
        self.assertGreater(c["absent"], 0)
        self.assertTrue(
            all(s[0]["op"] == "idle" and s[0]["move"] == [0, 0] for s in record["actions"][:7])
        )
        self.assertTrue(any(s[1]["move"] != [0, 0] for s in record["actions"]))

    async def watch(self, ws):
        async for raw in ws:
            m = self.check(raw)
            self.assertNotIn("slot", m)
            if m["type"] == "final":
                return m["results"]
            if m.get("world", {}).get("tick") == 0:
                await ws.send('{"tick":0,"action":{"op":"ultimate"}}')
        self.fail("No spectator result")

    async def play(self, i):
        reconnect = False
        selected = False
        while True:
            async with connect(self.ws + self.seat(i), proxy=None, compression=None) as ws:
                pong = await ws.ping(b"seat")
                await asyncio.wait_for(pong, 1)
                first = True
                async for raw in ws:
                    m = self.check(raw)
                    if m["type"] == "final":
                        return m["results"]
                    self.assertEqual(m["slot"], i)
                    if m["type"] == "selection":
                        if not selected:
                            if not i:
                                await ws.send('{"class":99,"ready":true}')
                            await ws.send(json.dumps({"class": 2 + i, "ready": True, "boss": 5}))
                            selected = True
                        continue
                    tick = m["world"]["tick"]
                    if first:
                        self.assertIn("sites", m["info"])
                        first = False
                    msg = {"tick": tick, "action": {}}
                    if i == 0:
                        if tick == 0:
                            await ws.send("not JSON")
                            continue
                        if tick == 3:
                            msg["action"] = {"move": [4, -5]}
                        if tick == 6:
                            msg["action"] = {"op": "repair"}
                        if tick == 9:
                            msg["action"] = {"slot": 1, "op": "primary"}
                        if tick == 12:
                            await ws.send(b"binary")
                            continue
                        if tick == 15:
                            msg["tick"] = tick - 3
                        if tick == 18:
                            msg["action"] = {"op": "unknown"}
                        if tick == 30:
                            # Simulate a single CPU quota pause. The reserve
                            # should absorb it after the stale tick at 15.
                            await asyncio.sleep(0.055)
                            msg["action"] = {"move": [-0.4, 0]}
                    if i == 1:
                        if tick >= 24:
                            self.after_disconnect.set()
                        if tick < 240:
                            await asyncio.sleep(0.004)
                        msg["action"] = {"move": [0.3, 0]}
                    if i == 2 and tick >= 12 and not reconnect:
                        reconnect = True
                        break
                    await ws.send(json.dumps(msg))
            if not reconnect:
                self.fail("Missing final")
            # Wait for two observed rounds beyond the deliberate stall.
            # A fixed sleep can end before the next deadline under load.
            await self.after_disconnect.wait()

    async def test_scheduled_actions_have_one_source_and_one_destination(self):
        self.cfg.update(profile="compact", player_connect_timeout_seconds=0.35)
        await self.launch()
        validator = Draft202012Validator(
            json.loads((ROOT / "docs/messages.schema.json").read_text())
        )

        async def packet(ws, kind, tick=0):
            while True:
                msg = self.check(await ws.recv())
                if msg["type"] == "selection" and kind != "selection":
                    continue
                self.assertEqual(msg["type"], kind)
                if kind != "selection":
                    self.assertEqual(msg["world"]["tick"], tick)
                return msg

        async with (
            asyncio.timeout(6),
            connect(self.ws + self.seat(0) + "&browser=1", proxy=None) as ws,
        ):
            first = await packet(ws, "selection")
            await ws.send('{"class":2,"ready":true}')
            start = await packet(ws, "deployment")
            await ws.send('{"echo": 1}')
            probe = self.check(await ws.recv())
            self.assertEqual(probe, {"type": "echo", "echo": 1})
            ping = await ws.ping(b"hold")
            await asyncio.wait_for(ping, 0.5)
            t0 = await packet(ws, "observation")
            self.assertEqual(t0["world"], start["world"])
            self.assertEqual(t0["info"], start["info"])
            await ws.send('{"tick":0,"lead":2,"action":{"move":[1,0]}}')
            await ws.send('{"tick":0,"lead":1,"action":{"move":[0,1]}}')
            t3 = await packet(ws, "observation", 3)
            await ws.send('{"tick":3,"lead":1,"action":{"op":"primary"}}')
            t6 = await packet(ws, "observation", 6)
            await ws.send('{"tick":6,"lead":1,"action":{"op":"primary"}}')
            t9 = await packet(ws, "observation", 9)
            await ws.send('{"tick":9,"lead":1,"action":{"op":"primary"}}')
            t12 = await packet(ws, "observation", 12)
            await ws.send('{"tick":12,"lead":1,"action":{}}')
            t15 = await packet(ws, "observation", 15)
            await ws.send('{"tick":15,"lead":2,"action":{"ping":{"kind":"help","pos":[75,-80]}}}')
            await packet(ws, "observation", 18)
        async with connect(self.ws + self.seat(0), proxy=None) as replacement:
            # A new socket must get a public atlas but no scheduled help
            # signal from the previous holder of the same credential.
            seen = False
            async for message in replacement:
                m = self.check(message)
                if m["type"] != "observation":
                    continue
                if not seen:
                    self.assertIn("info", m)
                seen = True
                self.assertIsNone(m["world"]["team"][0]["signal"])
                if m["world"]["tick"] >= 27:
                    break
        for m in (first, start, probe, t0, t3, t6, t9, t12, t15):
            validator.validate(m)
        self.assertEqual(
            [m["last"] for m in (t3, t6, t9, t12, t15)],
            ["timeout", "timeout", None, None, "committed"],
        )

        def pos(frame):
            return frame["world"]["team"][0]["pos"]

        self.assertEqual(pos(t0), pos(t6))
        self.assertGreater(pos(t9)[0], pos(t6)[0])
        self.assertEqual(pos(t9)[1], pos(t6)[1])
        self.assertEqual(t12["world"]["team"][0]["cast"]["op"], "primary")

    async def test_local_http_destinations_and_no_players(self):
        self.cfg["player_connect_timeout_seconds"] = 0.2
        urls = {}
        calls = []
        body = json.dumps(self.cfg).encode()

        class Mock(http.server.BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def reply(self, code, payload=b""):
                self.send_response(code)
                self.send_header("Content-Length", str(len(payload)))
                self.end_headers()
                self.wfile.write(payload)

            def do_GET(self):
                calls.append((self.command, self.path))
                self.reply(200, body)

            def do_PUT(self):
                calls.append((self.command, self.path))
                data = self.rfile.read(int(self.headers["Content-Length"]))
                if self.path == "/replay" and calls.count(("PUT", "/replay")) == 1:
                    self.reply(503)
                    return
                urls[self.path] = (self.headers.get("Content-Type"), data)
                self.reply(204)

            do_POST = do_PUT

        with http.server.HTTPServer(("127.0.0.1", 0), Mock) as server:
            base = f"http://127.0.0.1:{server.server_port}"
            thread = threading.Thread(target=server.serve_forever, args=(0.02,), daemon=True)
            thread.start()
            try:
                await self.launch(
                    COGAME_CONFIG_URI=base + "/config",
                    COGAME_SAVE_REPLAY_URI=base + "/replay",
                    COGAME_EVENTS_URI=base + "/events",
                    COGAME_RESULTS_URI=base + "/results",
                    COGAME_RESULTS_METHOD="POST",
                )
                self.assertEqual(await asyncio.to_thread(self.process.wait, 6), 0)
            finally:
                await asyncio.to_thread(server.shutdown)
                thread.join()
        self.assertEqual(
            calls,
            [
                ("GET", "/config"),
                ("PUT", "/events"),
                ("PUT", "/replay"),
                ("PUT", "/replay"),
                ("POST", "/results"),
            ],
        )
        for path in ("/events", "/results"):
            self.assertEqual(urls[path][0], "application/json")
        self.assertEqual(urls["/replay"][0], "application/octet-stream")
        rec = await self.finish(urls["/replay"][1], urls["/results"][1], urls["/events"][1])
        self.assertTrue(all(p["absent"] == len(rec["actions"]) for p in rec["results"]["network"]))
        self.assertIn(rec["results"]["outcome"], ("wipe", "collapse"))

    async def test_recover_outstanding_replies(self):
        """A delayed client can have many real observations awaiting an answer."""
        await self.launch()

        async def seat(i):
            async with connect(self.ws + self.seat(i), proxy=None, compression=None) as ws:
                selected = False
                queued = []
                async for raw in ws:
                    m = self.check(raw)
                    if m["type"] == "selection":
                        if not selected:
                            await ws.send(json.dumps({"class": i, "ready": True}))
                            selected = True
                        continue
                    if m["type"] == "final":
                        return m["results"]
                    tick = m["world"]["tick"]
                    if tick == 0:
                        self.assertIn("info", m)
                    elif tick >= 3:
                        # Even the silent reader received the atlas. A full
                        # map should not be retransmitted on every decision.
                        self.assertNotIn("info", m)
                    if i == 2 and tick in (30, 45, 63):
                        # Seat 1 has exhausted its own reserve by now. This
                        # independent player is still entitled to a long turn.
                        await asyncio.sleep(0.075)
                    queued.append(json.dumps({"tick": tick, "action": {"move": [1, 0]}}))
                    if i == 1 and tick < 66:
                        continue
                    for answer in queued:
                        await ws.send(answer)
                    queued.clear()
            self.fail(f"Seat {i} lost after answering one time per observation")

        async with asyncio.timeout(12):
            answers = await asyncio.gather(*(seat(i) for i in range(3)))
        record = await self.finish()
        self.assertTrue(all(r == record["results"] for r in answers))
        stats = answers[0]["network"][1]
        self.assertEqual(stats["disconnects"], 0)
        self.assertEqual(stats["absent"], 0)
        self.assertGreaterEqual(stats["timeouts"], 22)
        self.assertGreaterEqual(stats["late"], 22)
        for tick in (30, 45, 63):
            self.assertEqual(record["actions"][tick // 3][2]["move"], [1, 0])
        self.assertGreater(stats["actions"], 5)
        self.assertTrue(all(s[1]["move"] == [0, 0] for s in record["actions"][:22]))
        self.assertTrue(any(s[1]["move"] == [1, 0] for s in record["actions"][22:]))

    async def test_policy_resumes_interrupted_seat(self):
        """Run the independent policy through a proxy that drops TCP once."""
        await self.launch()
        attempts = 0
        joins = []

        async def relay(client):
            nonlocal attempts
            attempts += 1
            first = True
            async with connect(self.ws + self.seat(1), proxy=None, compression=None) as upstream:
                async for raw in upstream:
                    msg = self.check(raw)
                    if msg["type"] == "observation" and first:
                        joins.append(("info" in msg, msg["world"]["tick"]))
                        first = False
                        if attempts == 1:
                            await client.send("not JSON")
                    await client.send(raw)
                    if msg["type"] == "final":
                        return
                    reply = await client.recv()
                    await upstream.send(reply)
                    if attempts == 1 and msg.get("world", {}).get("tick", -1) >= 12:
                        client.transport.abort()
                        return

        async def idle(i):
            async with connect(self.ws + self.seat(i), proxy=None, compression=None) as ws:
                async for raw in ws:
                    msg = self.check(raw)
                    if msg["type"] == "final":
                        return
                    if msg["type"] == "selection":
                        await ws.send(json.dumps({"class": i, "ready": True}))
                        continue
                    tick = msg["world"]["tick"]
                    if tick < 300:
                        await asyncio.sleep(0.005)
                    await ws.send(json.dumps({"tick": tick, "action": {}}))

        async with asyncio.timeout(12), serve(relay, "127.0.0.1", 0) as proxy:
            port = proxy.sockets[0].getsockname()[1]
            key = secrets.token_hex(8)
            env = dict(os.environ, COWORLD_PLAYER_WS_URL=f"ws://127.0.0.1:{port}/?token={key}")
            client = await asyncio.create_subprocess_exec(
                sys.executable,
                "policies/client.py",
                "crew",
                env=env,
                cwd=ROOT,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
            )
            try:
                await asyncio.gather(idle(0), idle(2))
                out, _ = await client.communicate()
            finally:
                if client.returncode is None:
                    client.kill()
                    await client.wait()
        self.assertEqual(client.returncode, 0)
        self.assertNotIn(key.encode(), out)
        self.assertEqual(out.count(b"seat 1 fixture"), 1)
        self.assertIn(b"complete ", out)
        stats = json.loads(out.splitlines()[-1])
        self.assertEqual((attempts, stats["retries"], stats["errors"]), (2, 1, 1))
        self.assertEqual(joins[0], (True, 0))
        self.assertTrue(joins[1][0] and joins[1][1] > 12)
        record = await self.finish()
        seat = record["results"]["network"][1]
        self.assertEqual(seat["connections"], 2)
        self.assertGreater(seat["actions"], 10)
        self.assertEqual(seat["invalid"], 0)

    async def test_close_unsolicited_flood(self):
        await self.launch()
        async with connect(self.ws + self.seat(1), proxy=None, compression=None) as ws:
            async with asyncio.timeout(2):
                self.assertEqual(json.loads(await ws.recv())["type"], "selection")
                with self.assertRaises(ConnectionClosed):
                    for _ in range(40):
                        await ws.send('{"class":1,"ready":true}')
                    while True:
                        await ws.recv()

    async def test_oversized_frame_and_shutdown(self):
        await self.launch()
        async with connect(self.ws + self.seat(1), proxy=None) as ws:
            async with asyncio.timeout(2):
                self.assertEqual(json.loads(await ws.recv())["type"], "selection")
                await ws.send("m" * 2049)
                with self.assertRaises(ConnectionClosed):
                    while True:
                        await ws.recv()
        before = time.monotonic()
        self.process.terminate()
        self.assertEqual(await asyncio.to_thread(self.process.wait, 2), 0)
        self.assertLess(time.monotonic() - before, 2)
        self.assertFalse((self.folder / "results.json").exists())


if __name__ == "__main__":
    unittest.main()
