# Spectator and replay interfaces v1

The browser spectator at `/client/global` connects to the read-only `/global` WebSocket. No seat credential is needed. The server answers Ping with Pong. Send no game actions. A slow spectator may skip frames without slowing the episode.

| Text message | Meaning |
|---|---|
| `waiting` | The roster has not formed. |
| `selection` | Shows the same proposed roster and configuration as the pilots, without a controlled slot. |
| `deployment` | Paced games show the public tick-zero view and `info` for 1.25 seconds while clients prepare the scene. |
| `observation` | Carries `world` as documented in the pilot protocol. `info` refreshes at tick zero and every 60 ticks. Wait for it if joining in progress. |
| `arrival` | Carries `world` and `info` at the start of the real-time final introduction. The clock stays frozen for five seconds. |
| `final` | Includes `world`, `info` and `results`. Scores and diagnostics follow slot order. |

The live radio combines detections around living teammates. It omits future encounters, random state, unobserved machines, private decisions and credentials. The seed is released in the final results.

Follow a pilot with 1, 2 or 3. Cycle between following, director and overhead cameras with V. Drag to orbit, scroll to zoom and open the map with M. Time continues during live inspection. Overhead view reveals the ground beneath large machines, with the collision footprint, crew positions and facing visible through the hull. Use **O** to toggle this view's cutaway.

## Playback

Launch `coworld replay dist/coworld_manifest.json PATH_TO_REPLAY` using the matching build. The static viewer accepts a URL in `#replay=` or `?replay=`. The archive is a gzip-compressed JSON record with `version`, `setup`, seat-ordered `actions`, `checkpoints` and `results`. Action group `n` starts at simulation tick `3n`. The 150 display ticks of the final approach have no action records.

The viewer compiles the same rules to WebAssembly at build time. It checks the complete recording before playback, caches 10-second intervals and reconstructs intermediate states on demand. A missing or mismatched checkpoint stops playback. Timing and network counters are measured annotations. The game-state checksum detects divergence and does not authenticate the file.

Use Space for pause, the slider or arrows to seek, comma and period to step decisions and brackets to change speed. Select a stage or event to inspect the preceding action. Playback loops after the summary unless held. The viewer labels each pilot with its episode identity and sends loading, phase, ready or error messages to the Coworld parent frame.

The compact playback bar recedes when idle. Pointer movement restores it. **U** switches to cinematic framing and keeps policy identities on screen. Use **N** for the detailed decision view, including the event track and map.

### Revisit a local view

On the loopback launcher, pause and drag in Follow mode to orbit the selected pilot. The camera keeps that direction while paused. Open the trace with **N**, then use **Local link** to open or copy the same decision, pilot and viewing direction. The camera still corrects for obstructions and window size. After playback resumes it returns to tracking.

Bookmarks on the launcher use `seat` 0–2, `view` of `track`, `director` or `overview`, and `tick` in authoritative ticks. `at` instead addresses the viewer playhead in thirtieths of a second including the arrival. Use `hold=1` for a paused view. An optional `pose` in Follow mode supplies yaw and pitch in radians, then boom length in metres, separated by commas. The viewer ignores out-of-range poses. Add `trace=trial&test=repair,same,60` to try a repair while preserving movement for that order, followed by the next recorded orders for a total of six seconds. Only menu choices are recognised. Hosted URLs and file drops do not expose a local bookmark.

### Follow a shutdown

Select a pilot's last shutdown in the debrief to return to the preceding decision. **N** opens the decision trace. The upper plot shows twelve seconds of integrity, energy and stability, with the current evasion reserve drawn as a dotted line. Click the plot or a row to seek. Use **Pressure** for damage and transport faults, **Gear** for commitments and transfers, **Team** for interactions and **JSON** for the resolved command. Seat labels 01–03 correspond to protocol indices 0–2. In the Team view, look for `shunt` on a fallen relay, `snag` when a chain catches, `short` when a primary hit cancels the lens, `shear` when a pilot cuts a cable and `overrun` when a rolling vault crushes a spool.

**Try order** pauses playback. Replace one command with a preset, preserving recorded movement or turning relative to that vector. When stationary, turns use facing. Attacks reuse a recorded weapon target or aim point when available. Review the exact submitted JSON beneath the table. The two rows show ending integrity and energy, the selected pilot's damage taken and dealt, and team shutdowns within the sample.

The viewer clones a verified checkpoint, advances to that tick and compares the next one, two, four or six simulated seconds (10 decisions per second). The default is two seconds. The local launcher's **Local link** remembers the proposed action, direction and comparison length. The trial runs without policies. Everyone follows the subsequent resolved commands. If a later command becomes illegal, it falls back to idle and the comparison shows the count and first cause. An illegal replacement is rejected. Each path stops on termination or at the end of the last input group. An active branch at the cutoff establishes only that it reached that boundary. The result, playhead and recorded orders are unchanged.

### Read a recording

* Use a reader matching the **exact game build**. Loading is bounded to 32 MiB before and after decompression. Version 1 describes the envelope. It does not promise that different game editions simulate identical physics.
* `fallbacks` contains one list per seat of `{tick, count, reason}` for missing or rejected orders. Counts are in decisions. The corresponding action is a legal idle. No rejected payload is stored. A timed-out command that arrived late can affect both counters.
* `checkpoints` are `[tick,stateChecksum]` at deployment, every 300 ticks and termination. A terminal decision may advance fewer than three ticks. `results.periods` counts actual simulated ticks in each stage. `timing` measures wall time, with `simulation_us` counting time in the rules loop, `play_ms` the active session and `startup_ms` the server's pre-game interval. External scheduling, image pulls and runner teardown require separate measurement.
* In the source package `node tools/try-order.mjs PATH_TO_REPLAY 0 300 '{"op":"jump"}' 20` tests any single action. Use the true seat, decision tick and a horizon of 1–60 decisions. `tools/episode-reader.mjs` exposes verified frame access, a journal index, decision windows and trials. These are offline diagnostics. There is no live player or spectator command to read future inputs.
