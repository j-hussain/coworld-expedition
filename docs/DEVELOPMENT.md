# Developing Expedition 0.1.5

Run commands from the repository root in a POSIX shell. You can play, develop a pilot and check recordings locally without Docker or a Coworld account.

## First launch

Install Git, rustup, Node.js 24 with npm, uv and a native C/C++ build toolchain. On macOS, install the Xcode Command Line Tools. Use a browser with WebGL 2, a keyboard and a mouse.

```sh
tools/local.sh --open
```

The first run downloads dependencies. The script creates a Python 3.12 environment in `.venv`, installs the pilot dependencies, builds the browser client and compiles the native server. Rustup reads `rust-toolchain.toml` to select Rust 1.90.0 and install the required targets.

Open [the launcher](http://127.0.0.1:8077/) if the browser does not start. Under **Crew & pacing**, choose **Seat 01 · You** for two Python partners or **Watch three pilots** to spectate. Choose a class and final encounter, then press **Deploy**. See [Controls](CONTROLS.md) for movement, combat and replay shortcuts.

The launcher listens on loopback. For additional human seats, open the private links printed in the terminal in separate browser profiles on the same computer. Closing a tab leaves the game running. Press **Ctrl+C** in the terminal to stop the launcher and its child processes. Keep seat links, configuration files and raw logs private.

To start the same build again, run the following command. Change the port if another service is using 8077.

```sh
.venv/bin/python tools/play.py --port 8077 --open
```

## Build without starting a game

For development and tests, install the full set of Python tools. Skip the first command if `.venv` already exists. Run `. tools/env.sh` in each new shell to put the environment on your path.

```sh
uv venv --python 3.12
uv pip install --python .venv/bin/python -r tools/development.txt
. tools/env.sh
npm ci
tools/client.sh
cargo build --release --locked --bin expedition
```

| What changed | What to run |
| --- | --- |
| Browser UI, camera or rendering | `npm run dev` for live edits. Drop a replay into the page. Run `npm run build` to refresh `build/client/` for the launcher. |
| Rust rules, survey or server | Repeat the last two build commands, then restart the launcher. |
| npm dependencies | Run `npm ci` after a lockfile change. |
| Pilot behavior | Edit the policy and start a new match. Each seat runs in its own process. |
| Art or geometry | The checkout includes generated assets. See [Assets](ASSETS.md) for the relevant bake commands. |

The native server in `target/release/expedition` owns the simulation. `tools/client.sh` runs the terrain survey, builds the shared Rust rules into `public/rules.wasm`, checks dependency notices and bundles the client. Vite alone serves an archive viewer. Use the Python launcher to create live games.

## Check a recording

The checkout includes 18 examples in `evidence/replays/`. Choose **Replays** in the launcher or open [sample D at the final encounter](http://127.0.0.1:8077/?replay=/samples/sample-d&chapter=final). Use **Space** to pause, **1–3** to switch seats, **V** to change cameras and **N** to inspect decisions. The launcher saves local games and their matching viewers under `runs/play/`.

To check every example without a browser, run the following after building the client.

```sh
node tools/check-replay.mjs evidence/replays/*.replay
```

The command checks the outcome and seeks forward and backward using the WebAssembly rules. It prints the tick count, outcome, checksum and elapsed milliseconds for each recording. The launcher checks the viewer and recording hashes against `catalogue.json`. A different rules build can hide examples from the list. Try dropping a file into the viewer directly. If the rules reject it, use the viewer built for that recording.

### Try one different order

The simulation advances at 30 ticks per second. Each pilot can send one decision every three ticks. The following exercise reads eight observations for the first seat, asks the example pilot for a repair order and simulates the next 60 decisions.

```sh
clip=evidence/replays/sample-pilot.replay
node tools/rehearsal.mjs view "$clip" 0 20877 8 \
  | python examples/repair.py \
  | node tools/rehearsal.mjs test "$clip" 0 60
```

Look for `"tick":20892` and `"op":"repair"`. The result compares six seconds of play with subsequent orders held fixed and checked again for legality. It leaves the original recording unchanged. See [the pilot protocol](PLAYER.md) for the live observation and action formats.

## Run three pilots locally

With the native server and client built, run a short fixture on loopback. Use a fresh output directory for each match.

```sh
python tools/episode.py --profile fixture --seed 18 --classes 025 --boss 4 --out runs/fixture-18
python tools/brief.py runs/fixture-18
node tools/check-replay.mjs runs/fixture-18/replay
```

The class digits `025` request Vanguard, Ranger and Restorer in seat order. For a full accelerated expedition, use `--profile agent`. To try a pilot of your own in the first seat, pass a `.py` or `.mjs` file followed by two partner strategies. The included Python starter selects Ranger, so this example uses `225`.

```sh
python tools/episode.py --profile agent --seed 41 --classes 225 --boss 3 \
  --styles policies/minimal.py,crew,crew --out runs/starter-41
```

Each pilot receives its private WebSocket address through `COWORLD_PLAYER_WS_URL`. Review `results.json` and the individual policy logs for timeouts or rejected orders.

## Run focused tests

After the development build, these commands exercise the Rust rules, server, native sockets, controls, display sizing and replay reconstruction.

```sh
cargo test --locked --lib
cargo test --locked --bin expedition
python tools/check.py --core --out build/checks --only controls quality link contract
python tests/rehearsal.py
```

For all core checks, omit `--only` and the names that follow it. The runner writes a log per check and a summary in `tests.json` under the chosen output directory.

For browser coverage, install Google Chrome. The following Playwright checks launch their own local sessions. The selected examples use the bundled recordings. Other examples and archive checks need additional galleries or study data.

```sh
python tools/check.py --browser --out build/browser-checks --only launcher browser
python tools/check.py --examples --out build/replay-checks --only equipment inspector trial
```

## Optional local Coworld package

Use the development environment above and a running Docker daemon with Compose v2, Buildx and `linux/amd64` support. The development requirements pin Coworld 0.1.69. Run these commands from a Git clone with its origin configured.

```sh
. tools/env.sh
umask 077
tools/package.sh 0.1.5
GAME=dist/coworld_manifest.json
coworld certify "$GAME" --no-open-report
coworld run-episode "$GAME" --variant fixture -o runs/package-015-check --verify-replay
```

Keep `dist/viewer/` beside the manifest and retain the local Docker images it references. Packaging rebuilds the client and Linux server, regenerates the schemas and manifest, then checks that the packaged viewer matches the browser bundle. These commands run locally.

The package variant `default` selects the accelerated `agent` profile. Use `compact` for shorter real-time games, `local` for full-length home play and `fixture` for integration checks.
