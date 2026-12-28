"""Keep the real policy and delay transmission of its own decisions.

Only for use inside the local pilot image. Injection happens after the policy's
computation timer. The other seats and the authoritative game are unchanged.
"""

import asyncio
import os
from time import perf_counter_ns

import orjson
from client import Seat
from websockets.asyncio.client import connect


class Delayed:
    def __init__(self, ws):
        self.ws = ws
        self.seen = 0
        self.chosen = {9: 0, 33: 0, 420: 0}
        self.actual = []

    def __aiter__(self):
        return self.ws.__aiter__()

    async def send(self, data, **options):
        if b'"tick":' in data:
            self.seen += 1
            ms = 420 if self.seen % 250 == 0 else 33 if self.seen % 10 == 0 else 9
            self.chosen[ms] += 1
            before = perf_counter_ns()
            await asyncio.sleep(ms / 1000)
            self.actual.append((perf_counter_ns() - before) // 1000)
        await self.ws.send(data, **options)


async def test():
    pilot = Seat("crew")
    start = perf_counter_ns()
    async with connect(
        os.environ["COWORLD_PLAYER_WS_URL"],
        ping_timeout=None,
        compression=None,
        proxy=None,
        close_timeout=1,
        max_queue=3,
    ) as ws:
        socket = Delayed(ws)
        await pilot.play(socket)
    assert pilot.calls == len(socket.actual) == socket.seen
    print(
        orjson.dumps(
            dict(
                style="crew",
                calls=pilot.calls,
                errors=pilot.errors,
                compute_us=pilot.nanos // 1000,
                wall_ms=(perf_counter_ns() - start) // 1_000_000,
            )
        ).decode()
    )
    elapsed = sorted(socket.actual)
    print(
        orjson.dumps(
            dict(
                requested_ms={str(k): v for k, v in socket.chosen.items()},
                wait_us=sum(elapsed),
                p50_us=elapsed[(len(elapsed) - 1) // 2],
                p95_us=elapsed[(len(elapsed) - 1) * 95 // 100],
                p99_us=elapsed[(len(elapsed) - 1) * 99 // 100],
                max_us=elapsed[-1],
            )
        ).decode()
    )


if __name__ == "__main__":
    asyncio.run(test())
