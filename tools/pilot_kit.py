"""Extract a small player-author kit without distributing private runner files.

Requires the tested build, six official recordings, Python and Node. New
players can then work entirely from the public schemas and the examples.
"""

import argparse
import gzip
import hashlib
import json
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

from extract_player import code, extract

MANIFEST = Path("dist/coworld_manifest.json")
EVIDENCE = Path("evidence")
KIT = EVIDENCE / "author" / "pilot.zip"
# name, example recording, seat, marked tick, decision index within the clip.
CASES = (
    ("transfer", "siege", 0, 5505, 4),
    ("burst", "relays", 1, 18138, 7),
    ("field", "lens", 1, 21324, 3),
    ("evade", "chains", 0, 38613, 5),
    ("supply", "drydock", 0, 43464, 0),
    ("cable", "vault", 0, 42057, 6),
)
STAGES = ("day1", "night1", "day2", "night2", "prepare", "final")


def read(file):
    return json.loads(file.read_bytes())


def digest(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()


def write(path, data):
    path.write_text(json.dumps(data, indent=2) + "\n")


def include(folder, pkg, edition, key, run, seat, tick, offset, stage):
    start, count = tick - 3 * offset, 12
    job = EVIDENCE / "official" / run
    verified = read(job / "summary.json")
    assert verified["manifest_sha256"] == pkg["manifest_sha256"]
    replay = job / "replay"
    assert verified["replay_sha256"] == digest(replay)
    recorded = json.loads(gzip.decompress(replay.read_bytes()))
    assert recorded["results"]["profile"] == "agent" and not any(recorded["fallbacks"])
    sample = subprocess.check_output(
        ["node", "tools/rehearsal.mjs", "view", replay, str(seat), str(start), str(count)]
    )
    lines = sample.splitlines()
    assert len(lines) == count
    intro = json.loads(lines[0])["info"]
    orders = []
    for i, raw in enumerate(lines):
        data = json.loads(raw)
        assert data["slot"] == seat and ("info" in data) == (i == 0)
        assert data["world"]["tick"] == start + i * 3 and data["world"]["stage"] == stage
        assert not any(k in raw for k in (b'"tokens"', b'"seed"', b'"password"', b'"rng"'))
        chosen = recorded["actions"][start // 3 + i][seat]
        action = {k: v for k, v in chosen.items() if v is not None}
        orders.append(json.dumps({"tick": start + i * 3, "action": action}, separators=(",", ":")))
    expected = {
        "transfer": lambda a: a.get("give") == 2 and a.get("ally") == 2,
        "burst": lambda a: a["op"] == "ultimate" and a["ping"]["kind"] == "burst",
        "field": lambda a: a["op"] == "skill" and a.get("target") is not None,
        "evade": lambda a: a["op"] == "dodge",
        "supply": lambda a: a["op"] == "supply" and a.get("ally") == 1 and a.get("choose") == 2,
        "cable": lambda a: a["op"] == "secondary"
        and a["target"]
        in {e["id"] for e in json.loads(lines[offset])["world"]["enemies"] if e["kind"] == 46},
    }
    assert expected[key](json.loads(orders[offset])["action"])
    (folder / "cases" / f"{key}.jsonl").write_bytes(sample)
    (folder / "orders" / f"{key}.jsonl").write_text("\n".join(orders) + "\n")
    return dict(
        run=run,
        replay=verified["replay_sha256"],
        slot=seat,
        stage=stage,
        start=start,
        marked=tick,
        count=count,
        **{"class": edition["classes"][intro["classes"][seat]]},
    )


def stage(folder):
    pkg = read(EVIDENCE / "package.json")
    assert digest(MANIFEST) == pkg["manifest_sha256"]
    game = read(MANIFEST)["game"]
    pages = {p["id"]: p["content"]["value"] for p in game["docs"]["pages"]}
    guide = folder / "guide"
    guide.mkdir()
    for name in ("rules", "strategy", "actions", "participate", "controls", "messages"):
        (guide / (name + ".md")).write_text(pages[name] + "\n")
    (guide / "player.md").write_text(game["protocols"]["player"]["value"] + "\n")
    for name in ("messages", "actions"):
        data = json.loads(code(pages[name], "json"))
        assert data == read(Path("docs") / (name + ".schema.json"))
        write(guide / (name + ".schema.json"), data)
    write(guide / "results.schema.json", game["results_schema"])
    extract(MANIFEST, folder / "starter")
    for path in ("javascript", "orders", "cases"):
        (folder / path).mkdir()
    for name in ("Dockerfile", "pilot.mjs"):
        (folder / "javascript" / name).write_bytes((Path("examples/js-player") / name).read_bytes())
    for name in ("README.md", "check.py"):
        (folder / name).write_bytes((Path("examples/kit") / name).read_bytes())
    names = read(Path("data/names.json"))
    clips = {
        case[0]: include(folder, pkg, names, *case, stage)
        for case, stage in zip(CASES, STAGES, strict=True)
    }
    assert len({x["class"] for x in clips.values()}) == 6
    write(folder / "index.json", dict(sdk=pkg["sdk"], manifest=pkg["manifest_sha256"], clips=clips))
    subprocess.run([sys.executable, "-B", "check.py"], cwd=folder, check=True)
    # Exercise the README example on one of the original cases.
    example = code((folder / "README.md").read_text(), "python")
    with (folder / "cases/evade.jsonl").open("rb") as reader:
        replies = subprocess.check_output([sys.executable, "-c", example], stdin=reader, cwd=folder)
    with tempfile.NamedTemporaryFile() as file:
        file.write(replies)
        file.flush()
        subprocess.run(
            [sys.executable, "-B", "check.py", "evade", file.name], cwd=folder, check=True
        )


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument(
        "--check", action="store_true", help="Verify existing copy by regenerating all files"
    )
    cli.add_argument("--out", type=Path, default=KIT)
    args = cli.parse_args()
    with tempfile.TemporaryDirectory() as name:
        folder = Path(name)
        stage(folder)
        files = {
            "pilot/" + f.relative_to(folder).as_posix(): f
            for f in sorted(folder.rglob("*"))
            if f.is_file()
        }
        assert len(files) == 29, list(files)
        if not args.check:
            args.out.parent.mkdir(exist_ok=True, parents=True)
            with zipfile.ZipFile(args.out, "w") as archive:
                for dest, src in files.items():
                    info = zipfile.ZipInfo(dest)
                    info.external_attr = 0o100600 << 16
                    archive.writestr(
                        info, src.read_bytes(), compress_type=zipfile.ZIP_DEFLATED, compresslevel=9
                    )
        with zipfile.ZipFile(args.out) as archive:
            assert archive.namelist() == list(files)
            for dest, src in files.items():
                assert archive.read(dest) == src.read_bytes()
        print(args.out, args.out.stat().st_size, digest(args.out))


if __name__ == "__main__":
    main()
