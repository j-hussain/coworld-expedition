"""Entrypoint for one independent expedition seat. No game imports."""

import asyncio
import os
import sys
from time import perf_counter_ns

import orjson
from strategy import Pilot
from websockets.asyncio.client import connect
from websockets.exceptions import ConnectionClosedError, ConnectionClosedOK, InvalidHandshake


class Seat:
    def __init__(self, style):
        self.style = style
        self.pilot = None
        self.calls = self.errors = self.nanos = 0

    async def play(self, ws):
        selected = False
        async for data in ws:
            before = perf_counter_ns()
            try:
                msg = orjson.loads(data)
                if msg["type"] == "selection":
                    if not selected:
                        choice = int(os.environ.get("PILOT_CLASS", msg["classes"][msg["slot"]]))
                        await ws.send(orjson.dumps({"class": choice, "ready": True}), text=True)
                        selected = True
                    continue
                if msg["type"] == "final":
                    print("complete", msg["results"]["outcome"], msg["results"]["scores"][0])
                    return
                if msg["type"] != "observation":
                    continue
                w = msg["world"]
                tick = w["tick"]
                if type(tick) is not int or tick < 0:
                    raise ValueError("Invalid tick")
            except (ValueError, TypeError, KeyError, IndexError, OverflowError):
                self.errors += 1
                continue
            try:
                if self.pilot is None:
                    self.pilot = Pilot(msg["slot"], msg["info"], self.style)
                    print("seat", self.pilot.slot, self.pilot.profile, flush=True)
                action = self.pilot.decide(w)
                out = orjson.dumps({"tick": tick, "action": action})
            except (
                ValueError,
                TypeError,
                KeyError,
                IndexError,
                ArithmeticError,
                AttributeError,
            ) as error:
                self.errors += 1
                if self.errors < 4:
                    print("fallback", tick, type(error).__name__, flush=True)
                out = orjson.dumps({"tick": tick, "action": {}})
            self.calls += 1
            self.nanos += perf_counter_ns() - before
            await ws.send(out, text=True)


async def main():
    url = os.environ["COWORLD_PLAYER_WS_URL"]
    seat = Seat(sys.argv[1] if len(sys.argv) > 1 else "crew")
    t0 = perf_counter_ns()
    print("starting", seat.style, flush=True)
    # Keep the planner's memory across a transient link loss. A normal close
    # can mean a human took this seat. Never contend with a replacement.
    for attempt, delay in enumerate((0, 0.05, 0.2)):
        if delay:
            await asyncio.sleep(delay)
        try:
            async with connect(
                url,
                ping_timeout=None,
                compression=None,
                proxy=None,
                close_timeout=1,
                open_timeout=2 if attempt else 10,
                max_queue=3,
            ) as ws:
                await seat.play(ws)
            break
        except (ConnectionClosedOK, InvalidHandshake):
            break
        except (ConnectionClosedError, OSError) as error:
            # Never log a runner URL, an exception message or a response body.
            print("seat stream interrupted", type(error).__name__, flush=True)
    print(
        orjson.dumps(
            dict(
                style=seat.style,
                calls=seat.calls,
                errors=seat.errors,
                compute_us=seat.nanos // 1000,
                wall_ms=(perf_counter_ns() - t0) // 1000000,
                retries=attempt,
            )
        ).decode()
    )


if __name__ == "__main__":
    asyncio.run(main())
