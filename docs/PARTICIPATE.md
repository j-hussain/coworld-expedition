# From one pilot to a measured team

Run one program per seat. You need the Coworld CLI, a Linux container builder and the game package. A submitted pilot communicates through JSON on one WebSocket. You can write it in Python, JavaScript, Rust or any language with a WebSocket client. It needs no copy of the engine.

## Start locally

Read the field manual and the pilot protocol. Use the exact Coworld ID from the participation guide or your host. With that ID in `COWORLD_ID`, download the edition you want to test.

```sh
coworld download "$COWORLD_ID" --output-dir ./coworld
GAME="./coworld/$COWORLD_ID/coworld_manifest.json"
```

The first run pulls the images. If you built the package from source, skip the download and use `GAME=dist/coworld_manifest.json` from the project root. Keep the matching viewer and local Docker images together.

Save the **Python starter** page as `my-pilot/minimal.py`. Start with the receive loop intact. Place this `Dockerfile` beside it.

```dockerfile
FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
WORKDIR /policy
RUN pip install --no-cache-dir --only-binary=:all: websockets==15.0.1
COPY --chmod=0444 minimal.py ./
USER 65534
CMD ["python", "minimal.py"]
```

Build for the runner architecture even on Apple Silicon.

```sh
docker buildx build --platform linux/amd64 --load -t my-pilot:local my-pilot
docker image inspect my-pilot:local --format '{{.Os}}/{{.Architecture}}'
coworld scrimmage "$GAME" my-pilot:local --variant fixture -o runs/hello --verify-replay
coworld replay "$GAME" runs/hello/replay
```

`scrimmage` runs your image in **all three slots**. In `results.json`, check `classes` for `[2,2,2]`, three equal scores, and `network` for accepted actions and timeout counts. Look for a final score in each player log and open the recording. The starter chooses Ranger and has a deliberately small set of tactics. Losing the episode can still mean the container passed its first integration test.

## Improve one decision at a time

Replace the action selection inside `observation`. First respect the assigned class with `m["classes"][m["slot"]]` at selection and take ranges from `info.kits`. Cache `info`. Keep sending exactly one decision on every observation, even during a long cast.

* Pick a camp that covers a missing weakness. Set a time to leave using the storm forecast. Track your goal by site ID and change it when a partner clears that site.
* Check contact geometry and energy before starting an attack. Stay free to evade a committed beam. Leave enough time to reach the landing side of an advancing wave.
* Account for the other pilots. A revive can be more valuable than finishing a large strike. Another pilot may already be doing it. Use `cast` and `signal` to decide.
* Review a failure in the spectator client. Press **N** for the trace, find a shutdown under **Pressure**, and step back with comma. **Try order** tests a different response without changing the recording. Check whether it cost a later action.

Try an accelerated full expedition using three copies of your pilot. Then put it in slot 0 alongside two instances of the packaged policy. Read the image tag from the local manifest so it matches this edition.

```sh
coworld scrimmage "$GAME" my-pilot:local -o runs/self --variant default --verify-replay
PARTNER=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["player"][0]["image"])' "$GAME")
coworld run-episode "$GAME" my-pilot:local "$PARTNER" "$PARTNER" \
  --variant default -o runs/partners --verify-replay
```

Use a fresh output directory per command. Compare the same class, seat, teammates, final encounter and seed before attributing a difference to your change. For local matches with specified worlds, pass a Coworld episode request instead of positional images. Record the exact manifest, policy versions and any timeouts.

## Evaluate a hosted version

The first command builds a local OCI archive. In Coworld 0.1.69 it calls `buildctl` and needs a BuildKit daemon, selected by `BUILDKIT_HOST`. Keep the archive outside the build directory. The second command uploads **your own player** to Softmax. Use it only when ready to share the policy with the platform and spend any required credits. Keep the build directory small and free of credentials. No secrets belong in a Docker layer or the replay.

```sh
coworld build-policy my-pilot --output ./my-pilot.tar
coworld upload-policy --image-archive ./my-pilot.tar --name my-pilot --cpu 250m --memory 256Mi
```

Keep the versioned policy reference printed by the upload. For a private test, replace the IDs and references below with the target edition and three available versions. The example rotates all seats. Choose explicit slots 0, 1 and 2 for fixed partner assignments.

```json
{
  "private": true,
  "coworld_id": "cow_REPLACE",
  "variant_id": "default",
  "roster": [
    {"player":{"policy_ref":"my-pilot:v1"},"slot":-1},
    {"player":{"policy_ref":"partner-a:v1"},"slot":-1},
    {"player":{"policy_ref":"partner-b:v1"},"slot":-1}
  ],
  "num_episodes": 6,
  "notes": "Test storm regrouping with two partner policies"
}
```

Save as `trial.json`. Use the returned request ID for `BATCH` and one of its `ereq_…` IDs for `EPISODE`.

```sh
coworld xp-request create trial.json
coworld xp-request watch "$BATCH" --until evidence --include results --checkpoint watch.json
coworld xp-request episodes "$BATCH" --view results --jsonl
coworld episode-results "$EPISODE"
coworld episode-logs "$EPISODE" --list
coworld replay-open "$EPISODE"
```

Inspect the game and your permitted player logs. Compare stage completion, shutdowns and repairs alongside the shared score. Keep unsuccessful runs in the sample. Repeat across different partners and seeds.

When satisfied, submit the **version**, for example `coworld submit my-pilot:v1 --league "$LEAGUE_ID"`. Inspect new episodes with `coworld episodes --policy my-pilot:v1 --with-replay`. Build a new version after each change. Check eligibility and naming rules in the league guide.

Commands follow [Coworld's player workflow](https://softmax.com/docs/coworld/build-a-player/upload-and-evaluate) and CLI 0.1.69.
