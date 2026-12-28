"""Check the local diagnostic player's log against the final replay.

Run after tools/confirm.py. The optional output contains integer measurements
only. Accept a native episode directory as well for faster iteration.
"""

import argparse
import gzip
import json
from pathlib import Path


def check(workspace):
    episode = json.loads(gzip.decompress((workspace / "replay").read_bytes()))
    results = episode["results"]
    assert results == json.loads((workspace / "results.json").read_bytes())
    log = workspace / "logs/policy_agent_1.log"
    if not log.exists():
        log = workspace / "policy1.log"
    (probe,) = (
        json.loads(line) for line in log.read_text().splitlines() if line.startswith('{"pongs":')
    )
    assert set(probe) == {"pongs", "seen", "released", "resumed", "final", "atlases"}
    assert all(v is None or type(v) is int for v in probe.values())
    assert probe["final"] == results["checksum"]
    n = results["network"][1]
    assert probe["atlases"] == n["connections"]
    decisions = len(episode["actions"])
    reasons = [None] * decisions
    for entry in episode["fallbacks"][1]:
        assert entry["tick"] % 3 == 0
        index = entry["tick"] // 3
        for k in range(index, index + entry["count"]):
            assert reasons[k] is None
            reasons[k] = entry["reason"]
    assert n["timeouts"] == reasons.count("timeout")
    assert n["absent"] == reasons.count("absent")
    assert n["actions"] == reasons.count(None)
    assert decisions == (results["ticks"] + 2) // 3
    for frame, reason in zip(episode["actions"], reasons, strict=True):
        a = frame[1]
        if reason:
            assert a["op"] == "idle" and not any(a["move"])
            assert not any(v for k, v in a.items() if k not in ("op", "move"))
        else:
            # A queued negative or late evasive reply may never be applied.
            assert a["move"] == [1, 0] and a["op"] == "idle"
    if results["profile"] == "fixture":
        assert reasons[:4] == ["malformed", "malformed", "invalid", "no_repair"]
        assert reasons[4:27] == ["timeout"] * 23
        assert n["timeouts"] >= 23 and n["late"] >= 24 and n["absent"] > 0
        assert (n["invalid"], n["illegal"]) == (3, 1)
        assert (n["connections"], n["disconnects"]) == (2, 1)
        assert probe["pongs"] == 2 and probe["released"] == 22
        assert probe["resumed"] > 108 and None in reasons[probe["resumed"] // 3 :]
    else:
        assert results["profile"] == "agent"
        assert (n["connections"], n["disconnects"]) == (1, 0)
        assert probe["pongs"] > 1 and probe["seen"] > 600 and probe["resumed"] is None
        assert n["timeouts"] == decisions and n["actions"] == 0
    return {"decisions": decisions, **probe}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workspace", type=Path)
    parser.add_argument("--out", type=Path)
    args = parser.parse_args()
    report = check(args.workspace)
    if args.out:
        args.out.write_text(json.dumps(report, indent=2) + "\n")
    print(report)
