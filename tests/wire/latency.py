"""Check the controlled-delay trial against the original public recording."""

import argparse
import gzip
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "tools"))

from measurements import compare_inputs, read, sha  # noqa: E402


def inspect(test, dest, reference):
    def recording(folder):
        raw = (folder / "replay").read_bytes()
        assert read(folder / "summary.json")["replay_sha256"] == sha(raw)
        return json.loads(gzip.decompress(raw))

    orig = recording(reference)
    experiment = recording(dest)
    assert orig["setup"] == experiment["setup"]
    before = read(reference / "summary.json")
    after = read(dest / "summary.json")
    assert before["manifest_sha256"] == after["manifest_sha256"]
    for role in ("game", "player-0", "player-1", "player-2"):
        a, b = (s["containers"][role]["limits"] for s in (before, after))
        assert (a["image_id"] != b["image_id"]) == (role == "player-1")
        for key in ("cpu", "memory", "memorySwap"):
            assert a[key] == b[key]
    log = (test / "logs/policy_agent_1.log").read_text().splitlines()
    (delays,) = [json.loads(line) for line in log if line.startswith('{"requested_ms"')]
    orders = sum(delays["requested_ms"].values())
    assert delays["requested_ms"]["420"] == orders // 250
    assert delays["requested_ms"]["33"] == orders // 10 - orders // 250
    names = [
        "first_different_tick",
        "same_actions",
        "same_fallbacks",
        "same_checkpoints",
        "same_result",
    ]
    comparison = compare_inputs("delay", reference.name, orig, experiment)
    data = dict(
        reference=reference.name,
        manifests_equal=True,
        same_events=before["events_sha256"] == after["events_sha256"],
        reference_sha256=before["replay_sha256"],
        experiment_sha256=after["replay_sha256"],
        **{key: comparison[key] for key in names},
        orders=orders,
        delay=delays,
    )
    if data["same_actions"]:
        assert data["same_events"] and data["same_checkpoints"] and data["same_result"]
    (dest / "delay.json").write_text(json.dumps(data, indent=2) + "\n")
    print(
        data["orders"],
        "delayed replies. Action match",
        data["same_actions"],
        "events",
        data["same_events"],
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("test", type=Path)
    parser.add_argument("dest", type=Path)
    parser.add_argument("--reference", type=Path, default=Path("evidence/official/drydock"))
    args = parser.parse_args()
    inspect(args.test, args.dest, args.reference)
