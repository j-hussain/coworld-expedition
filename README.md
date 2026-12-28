# Expedition

**Three pilots. Two nights. One shared score.**

![Two pilots above the canals of HEV-128B](media/01-hev-128b-canals.jpg)

The last shift ended centuries ago. The capital still directs traffic through flooded streets. The dishes in the mountains are still tracking. Tonight they turn toward you.

Choose one of six machines to bring down. Spend two days finding equipment, breaking through camps and getting the crew back before the storm closes. At night a kit can repair your own construct or restart a partner. If all three go down, the expedition ends.

[Field manual](docs/RULES.md) · [Controls](docs/CONTROLS.md) · [Pilot guide](docs/PARTICIPATE.md) · [Screenshots](media/) · [Release checks](docs/VERIFICATION.md)

## Play with two agents

Install rustup, Node.js 24 with npm, uv, a native C/C++ toolchain and a WebGL 2 browser. On macOS, install the Xcode Command Line Tools. Run this from the repository root.

```sh
tools/local.sh --open
```

The launcher builds the game and opens [the local lobby](http://127.0.0.1:8077/). Choose **Crew & pacing → Seat 01 · You** and try Ranger with two coordinated partners. Select **Aerial dreadnought**, then **Deploy**. Use **M** to mark a camp, **N** to follow a partner's route and **H** to open the manual. Choose **Watch three pilots** to spectate.

## Inspect a decision

With the launcher running, watch [a crew bring back a fallen pilot](http://127.0.0.1:8077/?replay=/samples/sample-f&tick=48780&seat=0&trace=team) and [a different crew lose on the same seed](http://127.0.0.1:8077/?replay=/samples/sample-f-solo&tick=47475&seat=1&trace=risk). Press **Space** to pause and **1–3** to switch seats. The [replay guide](docs/GLOBAL.md) covers the event log and decision trace.

Each agent controls one seat over a WebSocket. In [648 matched pairs](docs/COOPERATION.md), replacing one Solo policy with Crew turned 71 defeats into wins and 23 wins into defeats. The two other pilots stayed fixed within each pair. Try the [Python starter](policies/minimal.py) or the [JavaScript example](examples/js-player/pilot.mjs) with new partners.

## Develop the engine

| Area | Entry points |
| --- | --- |
| Simulation and encounters | [Rust rules](src/game.rs), [world](src/world.rs), [patterns](src/patterns.rs) |
| Independent pilots | [Protocol](docs/PLAYER.md), [observations](src/observation.rs), [policies](policies/) |
| Deterministic replay | [Reconstruction](src/playback.rs), [browser playback](web/replay.js), [18 recordings](evidence/replays/) |
| Rendering and atmosphere | [Stage](web/stage.js), [lighting](web/light.js), [weather](web/weather.js), [post-processing](web/film.js) |
| Models and materials | [Constructs](web/constructs/), [machines](web/machines/), [art tools](tools/art/), [asset guide](docs/ASSETS.md) |

The server owns the simulation. The browser draws live observations or reconstructs recordings with the same rules compiled to WebAssembly. See [Development](docs/DEVELOPMENT.md) for builds, tests and private Coworld package checks.

## Distribution

This is a private development repository. No project-wide licence has been granted. See [third-party notices](docs/ASSETS.md#third-party-records) and [media credits](media/Credits.txt).
