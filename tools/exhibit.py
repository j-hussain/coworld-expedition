"""Capture the public spectator view and assemble a self-contained local index.

After tools/showcase.py populates evidence/replays and a client build, run
python tools/exhibit.py --capture. Without flags, check the existing gallery.
"""

import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path
from urllib.parse import urlencode

ROOT = Path(__file__).resolve().parents[1]
EVIDENCE = ROOT / "evidence"
REPLAYS = EVIDENCE / "replays"
WEB = ROOT / "build" / "client"
TOOLS = ROOT / "tools"
ALBUM = EVIDENCE / "screenshots"
DATA = EVIDENCE / "gallery.json"


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def read(path):
    return json.loads(path.read_text())


def validate(plan, names):
    assert len({x["name"] for x in plan}) == len(plan)
    for x in plan:
        assert re.fullmatch("[a-z0-9-]+", x["name"])
        assert x["take"] in (*"abcdef", "recall")
        assert x["mode"] in ("track", "director", "overview")
        assert x["seat"] in range(3) and x["at"] in range(90000)
        if x.get("clean"):
            assert x["name"].endswith("-arrival")
        if "pose" in x:
            yaw, pitch, zoom = x["pose"]
            assert abs(yaw) <= 3.142 and -0.889 <= pitch <= 1.19 and 5.86 <= zoom <= 32
        if x["group"] == "Night":
            assert x["caption"] == names["enemies"][x["night"]]
    assert set(range(20, 32)) == {x["night"] for x in plan if x["group"] == "Night"}
    for i, k in enumerate("abcdef"):
        boss = [x for x in plan if x["group"] == k.upper()]
        assert all(x["take"] == k for x in boss)
        assert [x.get("phase") for x in boss] == [None, 1, 2]
        assert boss[0]["caption"] == names["enemies"][32 + i] and boss[0]["clean"]


def capture_input(item):
    params = {k: item[k] for k in ("name", "at", "seat", "mode")}
    params.update(lead=40, speed=1, wait=140)
    if item.get("clean"):
        params["clean"] = True
    if pose := item.get("pose"):
        params.update(yaw=pose[0], pitch=pose[1], zoom=pose[2], manual=4)
    return params


def capture(plan, retain=None):
    with tempfile.TemporaryDirectory() as temp:
        scratch = Path(temp)
        checks = {}
        for key in sorted({item["take"] for item in plan}):
            orders = [capture_input(x) for x in plan if x["take"] == key]
            file = scratch / f"{key}.json"
            file.write_text(json.dumps(orders))
            shots = scratch / key
            record = REPLAYS / f"sample-{key}.replay"
            subprocess.run(
                ["node", "tools/capture.mjs", record, shots, file, "1080"],
                cwd=ROOT,
                check=True,
                env={**os.environ, "CLIENT": str(WEB), "GRADE": "2"},
            )
            batch = read(shots / "captures.json")
            assert batch["width"] == 1920 and batch["height"] == 1080
            for s in batch["shots"]:
                obs = s["observations"]
                checks[s["name"]] = {
                    "tick": s["tick"],
                    "stage": s["stage"],
                    "seed": batch["seed"],
                    "pos": s["pos"],
                    "phase": obs.get("phase"),
                    "near": s["near"],
                    "eye": [round(v, 4) for v in obs["eye"]],
                    "sha256": sha(shots / (s["name"] + ".jpg")),
                }
        verify(plan, checks, scratch)
        if retain:
            # Keep the original per-take camera metadata for aligned comparisons.
            shutil.copytree(scratch, retain)
        ALBUM.mkdir(exist_ok=True)
        for item in plan:
            jpg = item["name"] + ".jpg"
            shutil.copyfile(scratch / item["take"] / jpg, ALBUM / jpg)
        return checks


def verify(plan, checks, scratch=None):
    assert set(checks) == {i["name"] for i in plan}
    for item in plan:
        s = checks[item["name"]]
        folder = scratch / item["take"] if scratch else ALBUM
        path = folder / (item["name"] + ".jpg")
        assert not path.is_symlink() and sha(path) == s["sha256"]
        assert item["stage"] == s["stage"], item["name"]
        if "phase" in item:
            assert s["phase"] == item["phase"], item["name"]
        if "night" in item:
            assert item["night"] in s["near"], item["name"]


def href(item):
    query = {
        "replay": "/samples/sample-" + item["take"],
        "at": item["at"],
        "seat": item["seat"],
        "view": item["mode"],
        "hold": 1,
    }
    if item.get("pose"):
        query["pose"] = ",".join(map(str, item["pose"]))
    return "/?" + urlencode(query, safe="/,")


def build(plan, checks, names):
    verify(plan, checks)
    library = read(REPLAYS / "catalogue.json")
    assert library["rules"] == sha(WEB / "rules.wasm")
    samples = {e["key"]: e for e in library["samples"]}
    rows = []
    for item in plan:
        key = "sample-" + item["take"]
        sample = samples[key]
        check = checks[item["name"]]
        assert check["seed"] == sample["seed"]
        record = REPLAYS / (key + ".replay")
        assert sample["digest"] == sha(record)
        assert 0 <= item["at"] - check["tick"] <= (152 if sample["stage"] == "final" else 2)
        cls = names["classes"][sample["classes"][item["seat"]]]
        if item["stage"] == "final":
            label = names["bossPlaces"][sample["boss"]]
        elif item["group"] == "Night":
            label = names["regions"][(item["night"] - 20) // 3]
        else:
            label = item["group"]
        rows.append(
            {
                **item,
                **check,
                "pilot": cls,
                "label": label,
                "href": href(item),
                "recording": sample["digest"],
            }
        )
    deps = [f for f in WEB.rglob("*") if f.is_file() and "licenses" not in f.relative_to(WEB).parts]
    meta = {"client": {p.relative_to(WEB).as_posix(): sha(p) for p in sorted(deps)}, "shots": rows}
    content = (TOOLS / "exhibit.html").read_text()
    assert content.count("/*RECORDS*/[]") == 1
    data = json.dumps(rows, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    return meta, content.replace("/*RECORDS*/[]", data)


def run(args):
    names = read(ROOT / "data" / "names.json")
    plan = read(TOOLS / "collection.json")
    validate(plan, names)
    dest = EVIDENCE / "gallery.html"
    if args.capture:
        checks = capture(plan, args.retain)
    else:
        existing = read(DATA)
        keys = ("tick", "stage", "seed", "pos", "phase", "near", "eye", "sha256")
        checks = {c["name"]: {k: c[k] for k in keys} for c in existing["shots"]}
    meta, page = build(plan, checks, names)
    if args.capture or args.index:
        if not args.capture:
            assert existing["client"] == meta["client"], "Capture the gallery with the new client"
            for before, after in zip(existing["shots"], meta["shots"], strict=True):
                assert capture_input(before) == capture_input(after)
                assert before["take"] == after["take"] and before["recording"] == after["recording"]
        DATA.write_text(json.dumps(meta, indent=2, ensure_ascii=False) + "\n")
        dest.write_text(page)
    else:
        assert existing == meta and page == dest.read_text()
    print(len(meta["shots"]), "verified frames from", len({x["take"] for x in plan}), "recordings")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    exclusive = parser.add_mutually_exclusive_group()
    exclusive.add_argument("--capture", action="store_true")
    exclusive.add_argument("--index", action="store_true", help="Refresh only HTML and captions")
    parser.add_argument("--retain", type=Path, help="Keep verified per-take capture directories")
    run(parser.parse_args())
