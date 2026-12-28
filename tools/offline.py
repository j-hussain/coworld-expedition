"""Keep a private, restorable copy of the locally certified package.

This is an outer backup for the creator. The original SDK manifest and viewer
are copied verbatim. No publishing command or runner credentials are used.
"""

import argparse
import gzip
import hashlib
import json
import os
import re
import shutil
import subprocess
import tarfile
import tempfile
from pathlib import Path

from components import DIST, MANIFEST, ROOT, digest
from extract_player import code, extract

EVIDENCE = ROOT / "evidence"
GAMES = ("fixture", "drydock", "vault", "vault-solo")
NAME = "expedition-local"


def read(path):
    return json.loads(path.read_bytes())


def hash_stream(stream):
    checksum = hashlib.sha256()
    for part in iter(lambda: stream.read(1 << 20), b""):
        checksum.update(part)
    return checksum.hexdigest()


def sha(path):
    with path.open("rb") as stream:
        return hash_stream(stream)


def scan_docker(archive, inventory):
    """Check the selected Linux image descriptors and each configuration."""
    tags = {inventory[key]["tag"]: inventory[key]["image_id"] for key in ("game", "pilot")}
    with tarfile.open(archive, "r:") as img:
        rows = json.load(img.extractfile("manifest.json"))
        # Containerd reports the digest of an OCI index, including the
        # attestation. Saving --platform would silently drop that parent
        # descriptor and change Docker's identity on the round trip.
        verified = set()

        def blob(descriptor):
            algorithm, checksum = descriptor["digest"].split(":")
            assert algorithm == "sha256" and re.fullmatch("[0-9a-f]{64}", checksum)
            name = f"blobs/sha256/{checksum}"
            if name not in verified:
                data = img.getmember(name)
                assert data.isfile() and data.size == descriptor["size"]
                assert hash_stream(img.extractfile(data)) == checksum
                verified.add(name)
            return name

        def load(descriptor):
            return json.load(img.extractfile(blob(descriptor)))

        refs = {
            x["annotations"]["io.containerd.image.name"].removeprefix("docker.io/library/"): x
            for x in json.load(img.extractfile("index.json"))["manifests"]
        }
        seen = {}
        for record in rows:
            body = img.extractfile(record["Config"]).read()
            desc = json.loads(body)
            assert [desc["os"], desc["architecture"]] == ["linux", "amd64"]
            config_digest = "sha256:" + hashlib.sha256(body).hexdigest()
            assert len(record["Layers"]) == len(desc["rootfs"]["diff_ids"])
            for tag in record["RepoTags"]:
                assert tag not in seen
                ref = refs[tag]
                root = load(ref)
                candidates = []
                for child in root.get("manifests", [ref]):
                    doc = load(child)
                    config = blob(doc["config"])
                    layers = [blob(layer) for layer in doc["layers"]]
                    if (
                        child.get("annotations", {}).get("vnd.docker.reference.type")
                        == "attestation-manifest"
                    ):
                        assert all(
                            x["mediaType"] == "application/vnd.in-toto+json" for x in doc["layers"]
                        )
                        continue
                    assert config == record["Config"] and layers == record["Layers"]
                    assert doc["config"]["digest"] == config_digest
                    candidates.append(child["digest"])
                assert len(candidates) == 1
                seen[tag] = ref["digest"] if tags[tag] != config_digest else config_digest
        assert set(refs) == set(seen)
        assert seen == tags, "Saved image set differs from certified tags"
    return seen


def guide(version, keys):
    return f"""# Expedition · Private backup

Keep this directory on a trusted computer. The project has no distribution licence. Do not publish or upload this package. No account or sign-in is required for these local steps.

This is the recorded build of a three-player action RPG. The original Coworld manifest, replay client and both Linux AMD64 images are included. Use a compatible Docker installation with AMD64 support and Coworld {version}. On Apple Silicon, enable Linux AMD64 emulation. Extract the outer archive first. Run commands here, next to `coworld_manifest.json`.

```sh
shasum -a 256 -c SHA256SUMS
docker image load --input images.tar
coworld certify coworld_manifest.json --no-open-report
coworld replay coworld_manifest.json recordings/drydock/replay
```

On Linux you can substitute `sha256sum` for `shasum -a 256`. The image load restores these two tags. Check local Docker for conflicting tags before importing.

{chr(10).join("* `" + k + "` → `" + v + "`" for k, v in keys.items())}

## Play

```sh
umask 077
coworld play coworld_manifest.json --variant compact -o play-01
```

Use the player link printed by the CLI. Keep that link and raw job files private. Try Ranger and the aerial dreadnought. Use the map with M and follow a partner with N. Press H for the controls. Use a fresh output path every time. For a full-length game on this machine, use `--variant local`.

## Inspect the recordings

The drydock example shows a full expedition. `vault` and `vault-solo` share a seed and classes. Compare their routes, restarts and endings. The `fixture` is the short certification example. Open the HTML report in `recordings/fixture`. No credentials or original job folders are needed.

## Build a player

`starter/minimal.py` and its Dockerfile were extracted from the public documentation in the manifest. The `guide/` directory holds the same pages for convenience. Read `guide/participate.md` and `guide/player.md` first. The local scrimmage and episode commands are sufficient for testing. Remote submission requires approval.

The `guide/` directory also contains four machine-readable draft 2020-12 schemas for actions, incoming messages, configuration and results. The `policies/` directory has the exact Python sources from the bundled pilot. The independent JavaScript escort lives under `examples/js-player`.

## Test one revised decision

With Node 24 you can use a completed recording to test a decision without running a server. No npm packages are required. This example uses the public frames through the static rule bundle. It first obtains the information a single pilot had and then checks the effect of changing one of its orders.

```sh
export RULES_WASM=viewer/rules.wasm
node tools/rehearsal.mjs view examples/ranger.replay 0 20877 8 | python3 examples/repair.py > proposals.jsonl
node tools/rehearsal.mjs test examples/ranger.replay 0 60 < proposals.jsonl
```

The example comes from a separate keyboard playtest. The repair at tick 20892 leaves the pilot with 76 more integrity after six seconds but costs 116 damage dealt. Each result compares one proposed order with the recorded order, keeping the other inputs fixed for up to 60 decisions. `self` and `team` report proposed minus recorded differences with zeroes omitted. Check the impact on partners. To evaluate a complete policy change, replay fresh games against the same seeds and partners.

The SDK package is `coworld_manifest.json` and `viewer/` with locally installed images. This outer backup is for local restoration only.
"""


def stage(folder):
    inventory = read(EVIDENCE / "package.json")
    manifest = read(MANIFEST)
    assert digest(MANIFEST) == inventory["manifest_sha256"]
    assert manifest["game"]["runnable"]["image"] == inventory["game"]["tag"]
    assert manifest["player"][0]["image"] == inventory["pilot"]["tag"]
    shutil.copyfile(MANIFEST, folder / MANIFEST.name)
    shutil.copyfile(EVIDENCE / "package.json", folder / "package.json")
    for key, expected in inventory["game"]["opt_game_sha256"].items():
        if not key.startswith("build/client/"):
            continue
        relative = Path(key).relative_to("build/client")
        path = DIST / "viewer" / relative
        assert path.resolve() == path and digest(path) == expected
        dest = folder / "viewer" / relative
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(path, dest)
    extract(MANIFEST, folder / "starter")
    (folder / "guide").mkdir()
    for page in manifest["game"]["docs"]["pages"]:
        key = page["id"]
        assert re.fullmatch("[a-zA-Z0-9_-]+", key)
        (folder / "guide" / (key + ".md")).write_text(page["content"]["value"])
        if key in {"messages", "actions"}:
            schema = code(page["content"]["value"], "json")
            assert json.loads(schema) == read(ROOT / "docs" / (key + ".schema.json"))
            (folder / "guide" / (key + ".schema.json")).write_text(schema)
    for key in ("config", "results"):
        schema = manifest["game"][key + "_schema"]
        assert schema == read(ROOT / "docs" / (key + ".schema.json"))
        (folder / "guide" / (key + ".schema.json")).write_text(json.dumps(schema, indent=2) + "\n")
    for key in ("player", "global"):
        doc = manifest["game"]["protocols"][key]["value"]
        (folder / "guide" / (key + ".md")).write_text(doc)
    (folder / "guide" / "index.md").write_text(manifest["game"]["docs"]["readme"]["value"])
    for name, expected in inventory["pilot"]["policy_sha256"].items():
        assert re.fullmatch("[a-z0-9_]+[.](py|txt)", name)
        path = ROOT / "policies" / name
        assert digest(path) == expected
        (folder / "policies").mkdir(exist_ok=True)
        shutil.copyfile(path, folder / "policies" / name)
    assert (
        digest(ROOT / "policies" / "Dockerfile")
        == inventory["source_inputs"]["policies/Dockerfile"]
    )
    for name in (
        "policies/Dockerfile",
        "examples/repair.py",
        "examples/js-player/Dockerfile",
        "examples/js-player/pilot.mjs",
        "tools/episode-reader.mjs",
        "tools/rehearsal.mjs",
        "tools/try-order.mjs",
        "web/replay.js",
    ):
        dest = folder / name
        dest.parent.mkdir(exist_ok=True, parents=True)
        shutil.copyfile(ROOT / name, dest)
    (folder / "web" / "package.json").write_text(
        json.dumps({"private": True, "type": "module"}) + "\n"
    )
    catalog = read(EVIDENCE / "replays" / "catalogue.json")
    assert digest(folder / "viewer" / "rules.wasm") == catalog["rules"]
    example = EVIDENCE / "replays" / "sample-pilot.replay"
    assert digest(example) == next(
        s["digest"] for s in catalog["samples"] if s["key"] == "sample-pilot"
    )
    shutil.copyfile(example, folder / "examples" / "ranger.replay")
    for job in GAMES:
        dest = folder / "recordings" / job
        dest.mkdir(parents=True)
        src = EVIDENCE / "official" / job
        data = read(src / "summary.json")
        assert data["manifest_sha256"] == inventory["manifest_sha256"]
        assert digest(src / "replay") == data["replay_sha256"]
        assert read(src / "results.json")["checksum"] == data["checksum"]
        for item in ["results.json", "replay", "verification.json", "events.jsonl.gz"]:
            shutil.copyfile(src / item, dest / item)
        if job == "fixture":
            assert all(v == "pass" for v in data["certification"]["checks"].values())
            shutil.copyfile(src / "certification_report.html", dest / "certification_report.html")
    tags = [inventory[k]["tag"] for k in ("game", "pilot")]
    tar = folder / "images.tar"
    subprocess.run(
        ["docker", "image", "save", "--output", str(tar), *tags],
        check=True,
    )
    keys = scan_docker(tar, inventory)
    (folder / "START.md").write_text(guide(inventory["sdk"], keys))
    index = {}
    for f in sorted(folder.rglob("*")):
        if f.is_file():
            name = f.relative_to(folder).as_posix()
            if f.suffix in {".json", ".md", ".html"}:
                data = f.read_bytes()
                assert not any(
                    k in data for k in [b"/Users/", b"/var/folders/", b"token=", b"Bearer "]
                ), name
            index[name] = sha(f)
    (folder / "SHA256SUMS").write_text("".join(f"{v}  {k}\n" for k, v in index.items()))


def archive(folder, path):
    # Omit local user names and make the file metadata stable.
    with path.open("xb") as target:
        with gzip.GzipFile(filename="", mode="wb", fileobj=target, mtime=0, compresslevel=3) as z:
            with tarfile.open(fileobj=z, mode="w|") as tar:
                for f in sorted(folder.rglob("*")):
                    if not f.is_file():
                        continue
                    name = f.relative_to(folder).as_posix()
                    item = tarfile.TarInfo(NAME + "/" + name)
                    item.size = f.stat().st_size
                    item.mode = 0o600
                    with f.open("rb") as stream:
                        tar.addfile(item, stream)


def audit(path):
    files = {}
    listing = None
    with tarfile.open(path, "r|gz") as tar:
        for member in tar:
            assert member.isfile()
            key = Path(member.name).relative_to(NAME).as_posix()
            assert ".." not in key and key not in files
            assert re.fullmatch(r"[A-Za-z0-9/_.-]+", key)
            stream = tar.extractfile(member)
            if key == "SHA256SUMS":
                assert listing is None
                listing = stream.read().decode().splitlines()
            else:
                files[key] = hash_stream(stream)
    assert listing == [f"{v}  {k}" for k, v in files.items()]
    package = read(EVIDENCE / "package.json")
    assert files["coworld_manifest.json"] == package["manifest_sha256"]
    assert files["package.json"] == digest(EVIDENCE / "package.json")
    return dict(
        filename=path.name,
        bytes=path.stat().st_size,
        sha256=sha(path),
        members=len(files) + 1,
        manifest_sha256=files["coworld_manifest.json"],
        docker_archive_sha256=files["images.tar"],
        recordings=list(GAMES),
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path)
    parser.add_argument("--check", action="store_true", help="Verify only")
    parser.add_argument("--report", type=Path, help="Write or check the small outer file inventory")
    args = parser.parse_args()
    os.umask(0o077)
    if not args.check:
        with tempfile.TemporaryDirectory(dir=args.destination.parent) as tmp:
            folder = Path(tmp)
            stage(folder)
            archive(folder, args.destination)
    result = audit(args.destination)
    if args.report:
        if args.check:
            assert result == read(args.report)
        else:
            args.report.write_text(json.dumps(result, indent=2) + "\n")
    print(result["filename"], result["members"], result["bytes"], result["sha256"])


if __name__ == "__main__":
    main()
