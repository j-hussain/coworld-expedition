# Expedition 0.1.5

The `v0.1.5` tag records the source for the first private Softmax release. The package includes the server, three independent pilot seats, a browser viewer and a [pilot protocol](PLAYER.md). The game and league were private at verification. The league awaits a three-seat cooperative setup by Softmax.

## Local checks

* All 51 core tests passed. The clean source checkout also passed launcher and live browser checks.
* All 18 [sample recordings](../evidence/replays/) kept their outcomes and checksums after build paths were removed from the Rust executables.
* The [local certification transcript](../evidence/fixture/certification_report.html) records ten checks. A [full local game](../evidence/agent-1/summary.json) ended in victory at tick 50,245.

## Hosted checks

All 12 hosted certification steps passed. All five smoke episodes completed. A separate full game used the accelerated default variant, seed 41, a Vanguard, a Ranger and a Restorer against the Aerial dreadnought. Each pilot submitted 16,378 actions with zero missed deadlines, retries or disconnects. The team earned 1.0. The downloaded replay reproduced the victory at tick 49,132 with checksum 992149808. The browser viewer passed seeking, rewind and small-screen checks. A dropped telemetry packet appeared in the host log. All three pilot logs and the final results were intact.

See [the local package inventory](../evidence/package.json) for input hashes, dependency notices and image IDs. The hosted manifest substitutes registry references for local images and a content digest for the viewer path. Raw logs, signed links, launch configurations and account data stay outside this repository.

## Reproduce the cooperation study

The [experiment design](../evidence/studies/agent/design.json) records the seeds and policy hashes. The [episode table](../evidence/studies/agent/episodes.jsonl.gz) includes both the full-team comparison and the one-seat experiment. To reproduce the [analysis](../evidence/studies/agent/report.json) from the repository root, run

```sh
mkdir -p build
python3 tools/report.py evidence/studies/agent/episodes.jsonl.gz -o build/study.json
```

The intervals use a bootstrap over worlds. All three seat substitutions on one world stay together. The archived trials predate the presentation update. They ran locally over independent connections to the native server.
