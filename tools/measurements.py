"""Derive tables from portable Coworld evidence and the native replay archive.

python tools/measurements.py --check
python tools/measurements.py --out build/tables --available
Run from the project root. No dependence on the SDK workspace or player secrets.
"""

import argparse
import csv
import gzip
import hashlib
import io
import json
from collections import Counter
from pathlib import Path

ROOT = Path("evidence/official")
LIBRARY = Path("evidence/replays")
MIB = 1 << 20


def read(path):
    return json.loads(path.read_bytes())


def sha(payload):
    return hashlib.sha256(payload).hexdigest()


def verify(folder, package, rules):
    data = read(folder / "summary.json")
    result = read(folder / "results.json")
    verify = read(folder / "verification.json")
    raw = (folder / "replay").read_bytes()
    replay = json.loads(gzip.decompress(raw))
    assert replay["results"] == result
    assert all(result[k] == data[k] for k in (data.keys() & result.keys()) - {"players"})
    assert data["manifest_sha256"] == package["manifest_sha256"]
    assert data["game"] == package["game"]["tag"]
    assert data["sdk"] == package["sdk"]
    assert verify["rules"] == rules
    (entry,) = verify["verified"]
    assert entry["checksum"] == result["checksum"]
    assert entry["sha256"] == data["replay_sha256"] == sha(raw)
    assert entry["ticks"] == result["ticks"] == sum(result["periods"])
    assert len(replay["actions"]) == (result["ticks"] + 2) // 3
    assert result["scores"] == [entry["score"]] * 3
    assert (entry["score"] == 1) == (result["outcome"] == "victory")
    events = gzip.decompress((folder / "events.jsonl.gz").read_bytes())
    assert data["events_sha256"] == sha(events)
    assert entry["events"] == len(events.splitlines())
    assert {k: data["sizes"][k] for k in ["results.json", "events.json", "replay"]} == {
        "results.json": (folder / "results.json").stat().st_size,
        "events.json": len(events),
        "replay": len(raw),
    }
    return data, result, replay, entry


def run_row(name, d, result, entry, wall):
    timing = d["timing"]
    active = timing["play_ms"] / 1000
    sim = d["ticks"] / 30
    inner = timing["simulation_us"] / 1e6
    network = d["network"]
    return dict(
        run=name,
        profile=d["profile"],
        seed=d["seed"],
        boss="ABCDEF"[d["boss"]],
        classes="-".join(map(str, d["classes"])),
        level=result["level"],
        outcome=d["outcome"],
        stage=d["stage"],
        score=d["scores"][0],
        ticks=d["ticks"],
        simulated_s=round(sim, 3),
        **{
            k: round(t / 30, 3)
            for k, t in zip(
                ("day1", "night1", "day2", "night2", "prep", "final"), d["periods"], strict=True
            )
        },
        cli_s=wall,
        start_s=timing["startup_ms"] / 1000,
        play_s=active,
        advance_s=inner,
        export_ms=d["completed"]["export_ms"],
        container_elapsed_s=d["completed"]["elapsed_ms"] / 1000,
        cli_other_s=round(wall - d["completed"]["elapsed_ms"] / 1000, 3),
        x_cli=round(sim / wall, 3),
        x_play=round(sim / active, 3),
        ticks_per_advance_s=round(d["ticks"] / inner),
        ticks_per_play_s=round(d["ticks"] / active, 1),
        payload_kib_per_play_s=round(
            sum(n["sent_bytes"] + n["received_bytes"] for n in network) / 1024 / active, 2
        ),
        **{
            k: sum(n[k] for n in network)
            for k in ("actions", "timeouts", "absent", "invalid", "illegal", "late", "disconnects")
        },
        result_bytes=d["sizes"]["results.json"],
        events_bytes=d["sizes"]["events.json"],
        replay_bytes=entry["bytes"],
        events=entry["events"],
        seeks=entry["seeks"],
        checksum=d["checksum"],
    )


def peers(name, data):
    pilots = {p["slot"]: p for p in data["policies"]}
    decisions = (data["ticks"] + 2) // 3
    for seat, network in enumerate(data["network"]):
        p = pilots.get(seat)
        if p:
            assert p["errors"] == 0
        # The local play runner may start a pilot on the browser seat during
        # selection. Keep that process in the summary, without attributing its
        # zero calls or wall time to the person who played the episode.
        if seat == data.get("browser_seat"):
            style = f"{p['style']}+browser" if p and p["calls"] else "browser"
            if p and not p["calls"]:
                p = None
        else:
            style = p["style"] if p else "external"
        yield dict(
            run=name,
            seat=seat,
            style=style,
            decisions=decisions,
            **network,
            sent_per_round=round(network["sent_bytes"] / decisions, 2),
            received_per_round=round(network["received_bytes"] / decisions, 2),
            calls=p["calls"] if p else None,
            retries=p.get("retries") if p else None,
            policy_us_per_call=round(p["compute_us"] / p["calls"], 2) if p and p["calls"] else None,
            policy_wall_ms=p["wall_ms"] if p else None,
        )


def containers(name, data, folder, package, independent):
    expected = {f"player-{i}": package["pilot"] for i in range(3) if i != data.get("browser_seat")}
    if name == "separate":
        expected.update({"player-0": independent["python"], "player-1": independent["node"]})
    if name in ("interrupt", "silent"):
        expected["player-1"] = independent["diagnostic"]
        report = read(folder / "probe.json")
        assert report["final"] == data["checksum"]
        assert report["decisions"] == (data["ticks"] + 2) // 3
    state = {f"player-{p['slot']}": p for p in data["players"] or []}
    if state:
        assert state.keys() == expected.keys()
        for k, p in state.items():
            assert p["id"] == expected[k]["image_id"]
            assert not p["running"] and not p["oom_killed"] and p["exit"] == p["sdk_exit"] == 0
    if name == "fixture":
        return
    expected["game"] = package["game"]
    samples = json.loads(gzip.decompress((folder / "samples.json.gz").read_bytes()))
    assert data["containers"].keys() == expected.keys() == samples.keys()
    for role in sorted(expected):
        rec = data["containers"][role]
        spec = rec["limits"]
        last = rec["last"]
        series = samples[role]
        assert series[-1] == last and series[0] == rec["first"]
        assert len(series) == rec["samples"]
        assert spec["image_id"] == expected[role]["image_id"]
        assert spec["cpu"] == (1 if role == "game" else 0.25)
        assert spec["memory"] == (512 if role == "game" else 256) * MIB
        assert rec["sampled_max_mib"] == round(max(p["memory_bytes"] for p in series) / MIB, 2)
        yield dict(
            run=name,
            role=role,
            cpu_limit=spec["cpu"],
            memory_limit_mib=spec["memory"] // MIB,
            samples=rec["samples"],
            last_s=last["wall_s"],
            cpu_s=last["cpu_s"],
            throttled_periods=last["throttled_periods"],
            periods=last["periods"],
            throttled_s=last["throttled_s"],
            sampled_max_mib=rec["sampled_max_mib"],
            rx=last["rx"],
            tx=last["tx"],
            image_id=spec["image_id"],
        )


def compare(name, source, current, library):
    p = LIBRARY / f"{source}.replay"
    assert library[source] == sha(p.read_bytes())
    reference = json.loads(gzip.decompress(p.read_bytes()))
    for key in ["profile", "seed", "classes", "boss"]:
        assert reference["setup"][key] == current["setup"][key]
    return compare_inputs(name, source, reference, current)


def compare_inputs(name, source, reference, current):
    a, b = reference["actions"], current["actions"]
    diff = next((i for i, (x, y) in enumerate(zip(a, b, strict=False)) if x != y), None)
    if len(a) != len(b) and diff is None:
        diff = min(len(a), len(b))
    exclude = {"timing", "network", "checksum"}
    left, right = (
        {k: v for k, v in d["results"].items() if k not in exclude} for d in [reference, current]
    )
    return dict(
        run=name,
        source=source,
        native_ticks=left["ticks"],
        docker_ticks=right["ticks"],
        native_score=left["scores"][0],
        docker_score=right["scores"][0],
        first_different_tick=diff * 3 if diff is not None else None,
        same_setup=reference["setup"] == current["setup"],
        same_actions=a == b,
        same_fallbacks=reference["fallbacks"] == current["fallbacks"],
        same_checkpoints=reference["checkpoints"] == current["checkpoints"],
        same_result=left == right,
        native_hash=reference["results"]["checksum"],
        docker_hash=current["results"]["checksum"],
    )


class Coverage:
    """Actual activity in the six selected, complete SDK expeditions."""

    def __init__(self):
        self.victories = set()
        self.actions = [Counter() for _ in range(6)]
        self.kills = Counter()
        self.clamps = Counter()
        self.transitions = []

    def collect(self, folder, result, replay):
        with gzip.open(folder / "events.jsonl.gz") as f:
            events = [json.loads(line) for line in f]
        assert result["outcome"] == "victory"
        self.victories.add(result["boss"])
        for i, role in enumerate(result["classes"]):
            self.actions[role].update(orders[i]["op"] for orders in replay["actions"])
            self.actions[role]["pilots"] += 1
        self.kills.update(e["enemy"] for e in events if e["kind"] == "destroy")
        # The root clamp disappears through capstan() rather than a kill.
        # A pilot can cut it by breaking stability while it still has HP.
        self.clamps.update(e["kind"] for e in events if e["kind"] in ("sever", "detach", "reel"))
        start = 0
        for stage, duration in zip(
            ["day1", "night1", "day2", "night2", "prepare", "final"], result["periods"], strict=True
        ):
            end = start + duration
            if stage in ("night1", "night2", "final"):
                group = [e for e in events if start <= e["tick"] < end]
                (boss,) = (e for e in group if e["kind"] == "boss" and e["stage"] == stage)
                assert boss["tick"] == start
                (change,) = (
                    e["tick"] for e in group if e["kind"] == "phase" and e["enemy"] == boss["enemy"]
                )
                row = dict(
                    run=folder.name,
                    stage=stage,
                    machine=boss["enemy"],
                    enter=start,
                    transition=change,
                    exit=end,
                )
                for part, a, b in (("opening", start, change), ("second", change, end)):
                    section = [e for e in group if a <= e["tick"] < b]
                    warnings = [e["pattern"] for e in section if e["kind"] == "windup"]
                    assert warnings and a < b
                    row[part + "_s"] = round((b - a) / 30, 3)
                    row[part + "_windups"] = len(warnings)
                    row[part + "_patterns"] = " ".join(sorted(set(warnings)))
                    row[part + "_staggers"] = sum(e["kind"] == "stagger" for e in section)
                    row[part + "_punishes"] = sum(
                        e["kind"] == "hit" and e["punish"] for e in section
                    )
                    row[part + "_evades"] = sum(e["kind"] == "evade" for e in section)
                    row[part + "_shutdowns"] = sum(e["kind"] == "down" for e in section)
                self.transitions.append(row)
            start = end

    def tables(self):
        assert self.victories == set(range(6))
        assert sorted(r["machine"] for r in self.transitions) == list(range(20, 38))
        assert set(range(38)) <= set(self.kills)
        assert all(c["pilots"] for c in self.actions)
        columns = "pilots primary secondary skill ultimate dodge jump repair revive use supply recall idle".split()
        return {
            "encounters": sorted(self.transitions, key=lambda x: x["machine"]),
            "skills": [
                dict(chassis=k, **{op: c[op] for op in columns}) for k, c in enumerate(self.actions)
            ],
            "machines": [
                dict(
                    machine=k,
                    name=name,
                    destroyed=self.kills[k],
                    clamp_cuts=self.clamps["sever"] if k == 46 else "",
                    detached=self.clamps["detach"] if k == 46 else "",
                    pulls=self.clamps["reel"] if k == 46 else "",
                )
                for k, name in enumerate(read(Path("data/names.json"))["enemies"])
            ],
        }


def derive(available, source=ROOT):
    coverage = Coverage()
    manifest = read(source / "schedule.json")
    package = read(source.parent / "package.json")
    independent = read(source / "independent.json")
    catalogue = read(LIBRARY / "catalogue.json")
    library = {row["key"]: row["digest"] for row in catalogue["samples"]}
    assert independent["manifest_sha256"] == package["manifest_sha256"]
    tables = {name: [] for name in ["timings", "peers", "containers", "reproduction"]}
    jobs = [{"name": "fixture"}, *manifest["jobs"], {"name": "compact"}, {"name": "local"}]
    for job in jobs:
        name = job["name"]
        folder = source / name
        if available and not folder.exists():
            continue
        data, result, replay, entry = verify(folder, package, catalogue["rules"])
        if name == "fixture":
            clock = read(folder / "clock.json")
            assert (
                clock["exit_code"] == 0 and clock["manifest_sha256"] == package["manifest_sha256"]
            )
            wall = clock["cli_seconds"]
        else:
            wall = data["cli_seconds"]
            assert ("--verify-replay" in data["command"]) == job.get("verify", False)
        tables["timings"].append(run_row(name, data, result, entry, wall))
        tables["peers"].extend(peers(name, data))
        tables["containers"].extend(containers(name, data, folder, package, independent))
        if job.get("source"):
            tables["reproduction"].append(compare(name, job["source"], replay, library))
        if job.get("source") in {f"sample-{letter}" for letter in "abcdef"}:
            coverage.collect(folder, result, replay)
    if not available or len(coverage.victories) == 6:
        tables.update(coverage.tables())
    return tables


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--available", action="store_true", help="Skip runs without folders")
    parser.add_argument(
        "--source",
        type=Path,
        default=ROOT,
        help="Evidence directory with a companion ../package.json",
    )
    parser.add_argument("--out", type=Path, help="Defaults to --source")
    parser.add_argument(
        "--check", action="store_true", help="Verify existing CSVs without replacing them"
    )
    args = parser.parse_args()
    args.out = args.out or args.source
    if not args.check and args.available and args.out.resolve() == ROOT.resolve():
        parser.error("Use a separate --out directory for partial results")
    tables = derive(args.available, args.source)
    if not args.check:
        args.out.mkdir(exist_ok=True, parents=True)
    for key, rows in tables.items():
        if not rows:
            assert args.available
            continue
        dest = args.out / (key + ".csv")
        out = io.StringIO()
        writer = csv.DictWriter(out, list(rows[0]), lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)
        if args.check:
            assert out.getvalue().encode() == dest.read_bytes(), f"Table differs: {dest}"
        else:
            dest.write_text(out.getvalue())
        print(dest, len(rows), "rows")


if __name__ == "__main__":
    main()
