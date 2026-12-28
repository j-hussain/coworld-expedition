"""Inventory a trusted, locally built Coworld. Never pulls an image.

Include exact image IDs and package provenance for release review. Compare the
unpacked client, compressed transport copies and replay files against each other.
"""

import argparse
import hashlib
import json
import re
import subprocess
from importlib.metadata import version
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
MANIFEST = DIST / "coworld_manifest.json"


def docker(*args):
    return subprocess.check_output(["docker", *args], text=True).strip()


def digest(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()


def local_image(tag, role):
    if not re.fullmatch(rf"expedition-{role}:coworld-[0-9a-f]{{12}}", tag):
        raise ValueError(f"Expected the local {role} image built by tools/package.sh")
    info = json.loads(docker("image", "inspect", tag))[0]
    if not info["Id"].startswith("sha256:" + tag.split("-")[-1]):
        raise ValueError(f"Image tag is stale for {role}")
    assert (info["Os"], info["Architecture"]) == ("linux", "amd64")
    return {
        "tag": tag,
        "image_id": info["Id"],
        "platform": "linux/amd64",
        "inspect_size": info["Size"],
        "layers": info["RootFS"]["Layers"],
    }


def inside(image, tool, *args):
    return docker(
        "run",
        "--rm",
        "--pull=never",
        "--network=none",
        "--read-only",
        "--user=65534:65534",
        "--cap-drop=ALL",
        "--entrypoint",
        tool,
        image["image_id"],
        *args,
    )


def verify_game(game):
    raw = inside(game, "/bin/cat", "/lib/apk/db/installed")
    records = []
    for group in raw.split("\n\n"):
        pairs = dict(
            line.split(":", 1)
            for line in group.splitlines()
            if line[:2] in {"P:", "V:", "L:", "o:"}
        )
        if "P" in pairs:
            records.append([pairs[k] for k in ("P", "V", "o", "L")])
    game["alpine_name_version_source_license"] = sorted(records)
    # Hash gzip copies after decoding, so the bytes covered by the integrity
    # check are those the browser will receive after HTTP decompression.
    lines = inside(
        game,
        "/bin/sh",
        "-ec",
        r"""
    cd /opt/game
    find . -type f | while read -r name; do
        case "$name" in
            *.gz) gzip -t "$name"; hash=$(gzip -cd "$name" | sha256sum); printf '%s  %s\n' "${hash%% *}" "$name";;
            *) sha256sum "$name";;
        esac
    done
    """,
    )
    viewer = {
        p.relative_to(DIST / "viewer").as_posix(): digest(p)
        for p in sorted((DIST / "viewer").rglob("*"))
        if p.is_file()
    }
    expected = {"expedition": digest(ROOT / "build/expedition")}
    for f in ["server.txt", "musl-1.2.3.txt"]:
        expected["notices/" + f] = digest(ROOT / "notices" / f)
    for key, value in viewer.items():
        assert digest(ROOT / "build/client" / key) == value, key
        expected["build/client/" + key] = value
    actual = {}
    compressed = []
    for line in lines.splitlines():
        sha, name = line.split("  ./", 1)
        if name.endswith(".gz"):
            assert sha == expected[name[:-3]], name
            compressed.append(name)
        else:
            actual[name] = sha
    if expected != actual:
        raise ValueError(
            f"Docker payload differs under /opt/game at {sorted(set(expected.items()) ^ set(actual.items()))}"
        )
    game["checked_gzip"] = sorted(compressed)
    game["opt_game_sha256"] = dict(sorted(actual.items()))


POLICY = r"""
from importlib.metadata import distributions
from pathlib import Path
import sys,hashlib,json,subprocess
out = dict(python=sys.version.split()[0],python_license='/usr/local/lib/python3.12/LICENSE.txt',python_packages={})
assert Path(out['python_license']).is_file()
for d in distributions():
    name=d.metadata['Name']
    if name not in {'orjson','websockets'}: continue
    files = [str(x.locate()) for x in d.files if 'license' in x.name.lower()]
    assert files and all(Path(x).is_file() for x in files)
    out['python_packages'][name]=dict(version=d.version,license=d.metadata.get('License-Expression') or d.metadata.get('License'),files=files)
db=subprocess.check_output(['dpkg-query','-W','-f=${binary:Package}\t${source:Package}\t${Version}\n'],text=True)
deps=[]
for line in db.splitlines():
    name,source,version=line.split('\t')
    p=Path('/usr/share/doc')/name.split(':')[0]/'copyright'
    deps.append([name,source,version,str(p) if p.is_file() else None])
out['debian_name_source_version_copyright']=sorted(deps)
out['policy_sha256']={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in Path('/policy').iterdir() if p.is_file()}
print(json.dumps(out))
"""


def build():
    m = json.loads(MANIFEST.read_bytes())
    game = local_image(m["game"]["runnable"]["image"], "game")
    pilot = local_image(m["player"][0]["image"], "policy")
    verify_game(game)
    pilot.update(json.loads(inside(pilot, "/usr/local/bin/python", "-c", POLICY)))
    assert set(pilot["python_packages"]) == {"orjson", "websockets"}
    files = sorted((ROOT / "policies").glob("*.py")) + [ROOT / "policies/requirements.txt"]
    assert {f.name: digest(f) for f in files} == pilot["policy_sha256"]
    return {
        "sdk": version("coworld"),
        "manifest_sha256": digest(MANIFEST),
        "source_inputs": {
            name: digest(ROOT / name)
            for name in [
                "Dockerfile",
                "policies/Dockerfile",
                "compose.yaml",
                "coworld_manifest_template.json",
                "Cargo.lock",
                "package-lock.json",
            ]
        },
        "game": game,
        "pilot": pilot,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("path", type=Path)
    args = parser.parse_args()
    record = build()
    args.path.parent.mkdir(exist_ok=True, parents=True)
    args.path.write_text(json.dumps(record, indent=2) + "\n")
    print(
        "Reviewed client and replay bundle, Linux executables and dependency inventories", args.path
    )
