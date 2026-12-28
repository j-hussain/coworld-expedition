"""A complete single-seat player. pip install websockets==15.0.1"""

import asyncio
import json
import math
import os

from websockets.asyncio.client import connect


async def main():
    async with connect(
        os.environ["COWORLD_PLAYER_WS_URL"], ping_timeout=None, compression=None, proxy=None
    ) as ws:
        selected = False
        async for frame in ws:
            m = json.loads(frame)
            if m["type"] == "selection" and not selected:
                selected = True
                await ws.send(json.dumps({"class": 2, "ready": True}))
            elif m["type"] == "observation":
                w = m["world"]
                me = w["team"][m["slot"]]
                action = {}
                if me["hp"]:
                    x, z = me["pos"]
                    foe = min(
                        w["enemies"], key=lambda e: math.dist(me["pos"], e["pos"]), default=None
                    )
                    target = foe["pos"] if foe else w["storm"]["center"]
                    edge = bool(foe and "contact" in foe)
                    if edge:
                        target = foe["contact"][m["slot"]]
                    dx, dz = target[0] - x, target[1] - z
                    distance = math.hypot(dx, dz)
                    if (
                        foe
                        and foe["clear"][m["slot"]]
                        and distance <= 23 + (0 if edge else foe["radius"])
                    ):
                        if (
                            not (me["busy"] or me["stagger"] or me["cd"][0])
                            and me["energy"] >= me["cost"][0]
                        ):
                            action = {"op": "primary", "target": foe["id"]}
                    elif distance > 2:
                        action = {"move": [dx / distance, dz / distance]}
                await ws.send(json.dumps({"tick": w["tick"], "action": action}))
            elif m["type"] == "final":
                print("Team score", m["results"]["scores"][0])
                return


if __name__ == "__main__":
    asyncio.run(main())
