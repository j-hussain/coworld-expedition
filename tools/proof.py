"""Collect credential-free local evidence from completed Coworld CLI runs.

Pass an SDK workspace and a fresh destination. Run on trusted local output.
Do not export raw logs, player links, environment variables or config.json.
"""

import argparse
import gzip
import hashlib
import json
import re
import subprocess
import tempfile
from importlib.metadata import version
from pathlib import Path

import jsonschema
from budget import MANIFEST, metadata


def sha(data):
    return hashlib.sha256(data).hexdigest()


def report(folder, dest):
    """Replace only the local workspace prefix and retain the SDK's check text."""
    raw = (folder / "certification_report.html").read_text()
    cleaned = raw.replace(str(folder.resolve()), "LOCAL_EPISODE")
    ids = re.findall(r'<span class="step-id">([^<]+)</span>', cleaned)
    statuses = re.findall(r'<span class="status-pill status-(\w+)">', cleaned)
    assert ids and len(ids) == len(set(ids)) and len(statuses) == len(ids)
    assert all(status == "pass" for status in statuses)
    assert not re.search(r"(?i)<(script|iframe)|href=|src=", cleaned)
    (dest / "certification_report.html").write_text(cleaned)
    return {
        "original_sha256": sha(raw.encode()),
        "replacement": "Local episode directory replaced with LOCAL_EPISODE",
        "checks": dict(zip(ids, statuses, strict=True)),
    }


def players(folder):
    paths = folder / "player_containers.json", folder / "player_status.json"
    if not paths[0].exists() and not paths[1].exists():
        return None
    info, states = [json.loads(p.read_bytes())["players"] for p in paths]
    output = []
    for left, right in zip(info, states, strict=True):
        d = left["inspection"]
        assert left["slot"] == right["slot"]
        status = d["state"]
        output.append(
            {
                "slot": left["slot"],
                "id": d["image_id"],
                "exit": status["exit_code"],
                "oom_killed": status["oom_killed"],
                "running": status["running"],
                "sdk_state": right["state"],
                "sdk_exit": right["exit_code"],
            }
        )
    return output


def check(data, config):
    # Check the payload before compressing any event stream.
    for key in config["tokens"]:
        if key.encode() in data:
            raise ValueError("Found a seat credential")
    for marker in (
        b"token=",
        b"token%3D",
        b"/Users/",
        b"/home/",
        b"://127.0.0.1",
        b"Bearer ",
        b"wss://",
        b"ws://",
        b"COWORLD_PLAYER_WS_URL=",
    ):
        if marker in data:
            raise ValueError("Found private or machine-specific data")


def collect(folder, dest):
    manifest = Path(MANIFEST).read_bytes()
    game = json.loads(manifest)["game"]
    config = json.loads((folder / "config.json").read_bytes())
    results = (folder / "results.json").read_bytes()
    episode = json.loads(results)
    jsonschema.validate(episode, game["results_schema"])
    assert len(episode["scores"]) == 3 and len(set(episode["scores"])) == 1
    assert sum(episode["periods"]) == episode["ticks"]
    assert (episode["outcome"] == "victory") == (episode["scores"][0] == 1)
    assert len(episode["network"]) == 3
    raw = metadata(folder)
    record = {
        "sdk": version("coworld"),
        "manifest_sha256": sha(manifest),
        "game": game["runnable"]["image"],
        "players": players(folder),
        **raw,
    }
    (dest / "results.json").write_bytes(results)
    events = (folder / "events.json").read_bytes()
    replay = (folder / "replay").read_bytes()
    check(gzip.decompress(replay), config)
    check(events, config)
    (dest / "replay").write_bytes(replay)
    (dest / "events.jsonl.gz").write_bytes(gzip.compress(events, compresslevel=9, mtime=0))
    record["events_sha256"] = sha(events)
    record["replay_sha256"] = sha(replay)
    if (folder / "certification_report.html").is_file():
        record["certification"] = report(folder, dest)
    limits = folder / "limits.json"
    if limits.is_file():
        audit = json.loads(limits.read_bytes())
        for key in ("checksum", "ticks", "scores", "network", "timing", "completed"):
            assert raw[key] == audit[key]
        assert audit["command"][:2] in (["coworld", "run-episode"], ["coworld", "play"])
        assert audit["containers"]["game"]["limits"]["image"] == record["game"]
        for key in (
            "started",
            "command",
            "platform",
            "cli_seconds",
            "interval_s",
            "containers",
            "browser_seat",
            "height",
        ):
            if key in audit:
                record[key] = audit[key]
        data = (folder / "raw-limits.json").read_bytes()
        check(data, config)
        samples = json.loads(data)
        for role, d in record["containers"].items():
            assert len(samples[role]) == d["samples"]
            assert samples[role][-1] == d["last"] and samples[role][0] == d["first"]
            assert (
                round(max(p["memory_bytes"] for p in samples[role]) / 2**20, 2)
                == d["sampled_max_mib"]
            )
        (dest / "samples.json.gz").write_bytes(gzip.compress(data, mtime=0))
    if (folder / "render.json").exists():
        (dest / "render.json").write_bytes((folder / "render.json").read_bytes())
        shots = folder.with_name(folder.name + "-browser")
        for name in ("frames.jsonl", "memory.jsonl"):
            data = (shots / name).read_bytes()
            check(data, config)
            (dest / (name + ".gz")).write_bytes(gzip.compress(data, mtime=0))
    (dest / "summary.json").write_text(json.dumps(record, indent=2) + "\n")
    for out in dest.iterdir():
        if out.name != "replay" and out.suffix != ".gz":
            check(out.read_bytes(), config)
    # Audit the original uncompressed log. The stored .gz file decodes to these exact bytes.
    subprocess.run(
        ["node", "tools/verify-series.mjs", "--runs", dest / "verification.json", folder],
        check=True,
    )
    check((dest / "verification.json").read_bytes(), config)
    return record


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workspace", type=Path)
    parser.add_argument("dest", type=Path)
    args = parser.parse_args()
    if args.dest.exists():
        parser.error("Use a fresh output directory")
    args.dest.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=args.dest.parent) as t:
        d = Path(t) / "checked"
        d.mkdir()
        summary = collect(args.workspace, d)
        d.rename(args.dest)
    print("Exported", args.dest, summary["profile"], summary["outcome"], summary["ticks"], "ticks")


if __name__ == "__main__":
    main()
