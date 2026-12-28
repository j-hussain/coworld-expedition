# A seat in Expedition

Private developer copy. All names are working labels. No publishing permission or distribution licence comes with this kit.

A pilot uses a single WebSocket. The live game runs separately. You never need to load the renderer, link the Rust game or infer positions from images.

## 1. Make your first decision

Read `guide/player.md`. Each file under `cases/` contains twelve consecutive observations from **one** seat. Each line is a complete JSON object. The first line includes the survey as it would on a fresh connection. Later lines omit it. Keep it in memory. The excerpts start mid-game, so initialise state from the first observation you actually see.

```sh
python3 < cases/evade.jsonl -c 'import json,sys
for msg in map(json.loads,sys.stdin):
    world = msg["world"]
    me = world["team"][msg["slot"]]
    print(world["tick"], me["hp"], me["energy"], len(world["hazards"]))'
```

Start with the following complete offline decision function. Save it as `turn.py`. Replace the wait action as you learn the game.

```python
import json
import sys

for message in map(json.loads, sys.stdin):
    world = message["world"]
    me = world["team"][message["slot"]]
    action = {}
    if (me["hp"] and me["hp"] < 0.3 * me["max_hp"] and me["kits"]
            and not (me["busy"] or me["stagger"] or me["travel"])
            and not me["cd"][6] and me["energy"] >= me["cost"][6]):
        action = {"op": "repair"}
    print(json.dumps({"tick": world["tick"], "action": action}))
```

Use a virtual environment with Python 3.12 and `jsonschema==4.26.0` for the optional checker. For other languages the same message and action schemas are in `guide/`. The sample programs need no schema library in a live game.

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install jsonschema==4.26.0
python check.py
python turn.py < cases/evade.jsonl > mine.jsonl
python check.py evade mine.jsonl
```

The checker validates JSON shapes, ticks and seat consistency. A conforming decision can still fail in the game, for example when an attack is on cooldown. The `orders/` directory contains the corresponding resolved decisions as separate examples. A new pilot can disagree. These observations will not change in response to your orders.

## 2. Inspect six tactical examples

| Excerpt | What to inspect |
|---|---|
| `transfer` | Which socket does a moving Vanguard give up and who can receive it? |
| `burst` | How does a Ranger communicate a burst while committing to a signature attack? |
| `field` | How does an Artillerist select a target for its class tool? |
| `evade` | Where does a Duelist move as an impact approaches? |
| `supply` | How can a Restorer pass a reward and start a kit handoff in one order? |
| `cable` | Why does a Conduit target a clamp instead of the main machine? |

`index.json` identifies the measured CLI run, stage, pilot, marked tick and replay digest. The first observation of the next clip has its own survey. No selection, intro, link telemetry or final packets are included. The separate `starter/` program demonstrates a live selection and decision loop.

## 3. Play real episodes

You need the full, matching Coworld package and Docker for this part. In this private project the package is the built `dist/` folder together with its game and player images. The creator's separate local backup can restore them. Set `GAME` to the path to that manifest and use the same compatible Coworld CLI listed in `index.json`. Keep the output directory private.

```sh
umask 077
docker buildx build --platform linux/amd64 --load -t my-ranger:local starter
coworld scrimmage "$GAME" my-ranger:local --variant fixture -o first --verify-replay
coworld replay "$GAME" first/replay
```

The starter picks Ranger. The independent Node example is in `javascript/`. Compare results with two different teammates in the same world before drawing conclusions from a change. See `guide/participate.md` for the full author workflow and `guide/strategy.md` for tactical ideas. Stop before any upload or submission unless the creator has explicitly approved it.
