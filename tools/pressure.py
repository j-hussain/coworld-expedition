"""Diagnostic policy for triple-Restorer balance tests. A normal socket seat.

Crew exploration and night decisions put us in the same starting position
as the comparison pilot. In the last arena, try to out-repair incoming
damage, keep the station firing and move only to maintain firing distance.
This is a specific stress test for an easy sustained-fire win condition.
"""

import asyncio
import os
import sys
from math import dist
from pathlib import Path
from time import perf_counter_ns

import orjson
from websockets.asyncio.client import connect

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "policies"))
from geometry import direction
from strategy import Pilot


class Pressure(Pilot):
    def act(self):
        if self.stage != "final":
            return super().act()
        assert self.cls == 5
        e = self.focus
        p = self.p
        if not p["busy"]:
            aid = self.rescue()
            if aid:
                return aid
        # Space the signatures. Save only the last ready one for emergencies.
        reserve = any(
            q is not p
            and q["class"] == 5
            and not q["cd"][3]
            and dist(self.pos, q["pos"]) < 21
            and j > self.slot
            for j, q in enumerate(self.team)
            if q["hp"]
        )
        hurt = any(q["max_hp"] - q["hp"] >= 48 and dist(q["pos"], self.pos) < 20 for q in self.live)
        if hurt and self.ready(3) and not reserve:
            return {"op": "ultimate"}
        if self.ready(1):
            ally = self.link_target()
            if ally is not None:
                return {"op": "secondary", "ally": ally}
        if p["kits"] and p["hp"] < p["max_hp"] * 0.43 and self.ready(6):
            return {"op": "repair"}
        if not e:
            return {}
        d = dist(self.pos, e["pos"]) - e["radius"]
        if not e["clear"][self.slot]:
            return self.move(e["pos"])
        # Remain in the injector to convert the repair budget into damage.
        move = (0, 0)
        if d > 11:
            move = direction(self.pos, e["pos"])
        elif d < 5.5:
            move = direction(e["pos"], self.pos)
        order = {"move": move}
        if d < 19 and self.ready(3) and (reserve or e["vulnerable"]):
            order.update(op="ultimate", target=e["id"])
        elif d < 13.5 and self.ready(2):
            order.update(op="skill", target=e["id"])
        elif d < 17.4 and self.ready(0):
            order.update(op="primary", target=e["id"])
        return order


async def run():
    pilot = None
    calls = ns = 0
    start = perf_counter_ns()
    async with connect(
        os.environ["COWORLD_PLAYER_WS_URL"],
        ping_timeout=None,
        compression=None,
        proxy=None,
        close_timeout=1,
    ) as ws:
        submitted = False
        async for packet in ws:
            before = perf_counter_ns()
            msg = orjson.loads(packet)
            if msg["type"] == "selection" and not submitted:
                submitted = True
                await ws.send('{"class":5,"ready":true}')
            elif msg["type"] == "final":
                print("complete", msg["results"]["outcome"])
                break
            elif msg["type"] == "observation":
                if pilot is None:
                    pilot = Pressure(msg["slot"], msg["info"])
                w = msg["world"]
                out = orjson.dumps({"tick": w["tick"], "action": pilot.decide(w)})
                ns += perf_counter_ns() - before
                calls += 1
                await ws.send(out, text=True)
    print(
        orjson.dumps(
            dict(
                style="pressure",
                calls=calls,
                errors=0,
                compute_us=ns // 1000,
                wall_ms=(perf_counter_ns() - start) // 1000000,
            )
        ).decode()
    )


if __name__ == "__main__":
    asyncio.run(run())
