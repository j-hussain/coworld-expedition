"""Local reliability test only. This seat is never a policy in a strategy study.

On the fixture, send several bad replies, hold 22 replies, then briefly
disconnect. On the agent variant, read observations without answering.
No access to a server, another seat or the game implementation is needed.
"""

import asyncio
import os

import orjson
from websockets.asyncio.client import connect


async def probe(ws, report):
    waiter = await ws.ping(b"expedition")
    await asyncio.wait_for(waiter, 3)
    report["pongs"] += 1


async def check():
    endpoint = os.environ["COWORLD_PLAYER_WS_URL"]
    report = dict(pongs=0, seen=0, released=0, resumed=None, final=None, atlases=0)
    for attempt in range(2):
        async with connect(endpoint, compression=None, proxy=None, ping_timeout=None) as ws:
            await probe(ws, report)
            selected = False
            pending = []
            async for raw in ws:
                msg = orjson.loads(raw)
                if msg["type"] == "final":
                    report["final"] = msg["results"]["checksum"]
                    print(orjson.dumps(report).decode())
                    return
                assert '"seed":' not in raw and '"rng":' not in raw and '"token":' not in raw
                assert msg["slot"] == 1
                if msg["type"] == "selection":
                    if not selected:
                        await ws.send('{"class":2,"ready":true}')
                        selected = True
                    continue
                if msg["type"] != "observation":
                    continue
                if "info" in msg:
                    report["atlases"] += 1
                    mode = msg["info"]["profile"]
                tick = msg["world"]["tick"]
                if attempt and report["resumed"] is None:
                    assert "info" in msg
                    report["resumed"] = tick
                report["seen"] += 1
                if mode == "agent":
                    if report["seen"] % 600 == 0:
                        await probe(ws, report)
                    continue
                assert mode == "fixture"
                if tick == 0:
                    await ws.send("not JSON")
                elif tick == 3:
                    await ws.send('{"tick":3,"action":{"op":"idle","slot":2}}')
                elif tick == 6:
                    await ws.send('{"tick":6,"action":{"move":[7,0]}}')
                elif tick == 9:
                    await ws.send('{"tick":9,"action":{"op":"repair"}}')
                elif tick == 12:
                    await ws.send('{"tick":9,"action":{"op":"jump"}}')
                    await ws.send('{"tick":15,"action":{"op":"dodge"}}')
                elif 15 <= tick < 81:
                    pending.append(orjson.dumps({"tick": tick, "action": {"move": [-1, 0]}}))
                else:
                    while pending:
                        await ws.send(pending.pop(0), text=True)
                        report["released"] += 1
                    await ws.send(
                        orjson.dumps({"tick": tick, "action": {"move": [1, 0]}}), text=True
                    )
                if tick >= 108 and not attempt:
                    # Allow one normal response after the batch before leaving.
                    break
        await asyncio.sleep(0.13)
    raise RuntimeError("No final observation")


if __name__ == "__main__":
    asyncio.run(check())
