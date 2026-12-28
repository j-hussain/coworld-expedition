"""Check the private release and derived evidence without contacting a registry.

Run in the checkout that produced this release, before rebuilding or editing.
Use --record when qualifying a new release. Ordinary checks write nothing.
"""

import argparse
import csv
import hashlib
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

from extract_player import extract
from measurements import read, verify

E = Path("evidence")
REPORT = E / "release.json"
MANIFEST = Path("dist/coworld_manifest.json")


def sha(file):
    with file.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def tree(root, *, filter_local=False):
    files = {}
    for path in sorted(root.rglob("*")):
        if path.name == ".DS_Store" or "__pycache__" in path.parts or path == REPORT:
            continue
        if filter_local and (path.suffix in {".log", ".pyc"} or path.name.startswith(".env")):
            continue
        if path.is_file():
            assert not path.is_symlink(), path
            files[path.relative_to(root).as_posix()] = sha(path)
    return files


def check_guide(package):
    """Match public pilot files, actual seat images, outcomes and reconstruction."""
    ref = read(E / "official/independent.json")
    assert ref["manifest_sha256"] == package["manifest_sha256"]
    image = ref["python"]
    with tempfile.TemporaryDirectory() as d:
        path = Path(d) / "pilot"
        extract(MANIFEST, path)
        assert (
            sha(path / "minimal.py") == image["source_sha256"] == sha(Path("policies/minimal.py"))
        )
        assert sha(path / "Dockerfile") == image["dockerfile_sha256"]
    total = 0
    for tag in ("fixture", "self", "partners"):
        folder = E / "author" / ("starter-" + tag)
        clock = read(folder / "clock.json")
        assert clock["exit_code"] == 0 and clock["manifest_sha256"] == package["manifest_sha256"]
        assert clock["argv"][1] == ("run-episode" if tag == "partners" else "scrimmage")
        assert "--verify-replay" in clock["argv"]
        data, result, _, _ = verify(folder, package, sha(Path("dist/viewer/rules.wasm")))
        assert result["classes"] == ([2, 2, 5] if tag == "partners" else [2, 2, 2])
        assert len(data["players"]) == len(result["network"]) == 3
        for i, (pilot, stats) in enumerate(zip(data["players"], result["network"])):
            expected = package["pilot"] if i and tag == "partners" else image
            assert pilot["id"] == expected["image_id"] and pilot["slot"] == i
            assert pilot["exit"] == pilot["sdk_exit"] == 0 and not pilot["running"]
            assert not pilot["oom_killed"]
            assert stats["actions"] == (result["ticks"] + 2) // 3
            assert not any(stats[k] for k in ["illegal", "invalid", "late", "absent", "timeouts"])
            total += stats["actions"]
    return total


def check_platform(package, rules):
    checksum = package["manifest_sha256"]
    assert sha(MANIFEST) == checksum
    for file, value in package["source_inputs"].items():
        assert sha(Path(file)) == value, file
    for file, value in package["pilot"]["policy_sha256"].items():
        assert sha(Path("policies") / file) == value, file
    for key in ("game", "pilot"):
        assert package[key]["platform"] == "linux/amd64"
    viewer = tree(Path("dist/viewer"))
    assert viewer["rules.wasm"] == rules == sha(Path("public/rules.wasm"))
    assert viewer == {
        k.removeprefix("build/client/"): v
        for k, v in package["game"]["opt_game_sha256"].items()
        if k.startswith("build/client/")
    }
    cert = read(E / "official/fixture/summary.json")["certification"]["checks"]
    assert len(cert) == 10 and set(cert.values()) == {"pass"}
    archive, restored = read(E / "archive.json"), read(E / "restore.json")
    assert restored["exit_code"] == 0
    assert archive["members"] == restored["verified_members"] + 1
    assert archive["manifest_sha256"] == restored["manifest_sha256"] == checksum
    assert restored["restored_tags"] == {k: package[k]["tag"] for k in ("game", "pilot")}
    assert sha(Path("build") / archive["filename"]) == archive["sha256"]
    native = E / "native"
    with (native / "comparisons.csv").open() as f:
        rows = list(csv.DictReader(f))
    assert len(rows) == 15 and len(set(r["run"] for r in rows)) == 15
    for r in rows:
        assert sha(native / (r["run"] + ".replay")) == r["native_sha256"]
        run = E / "official" / r["source"]
        assert r["docker_sha256"] == sha(run / "replay")
        assert r["events_sha256"] == read(run / "summary.json")["events_sha256"]
        for k in (
            "same_setup",
            "same_actions",
            "same_fallbacks",
            "same_checkpoints",
            "same_events",
            "same_state",
            "same_result",
        ):
            assert r[k] == "True", (r["run"], k)
    return {
        "sdk_checks": len(cert),
        "native_matches": len(rows),
        "starter_orders": check_guide(package),
    }


def check_docs():
    checked = 0
    for doc in (Path("README.md"), *Path("docs").glob("*.md")):
        text = doc.read_text()
        assert not re.search(r"<!-- [A-Z]+ -->", text), doc
        for link in re.findall(r"\]\(([^)\s]+)\)", text):
            loc = link.split("#", 1)[0]
            if not loc or loc.startswith(("https://", "http://")):
                continue
            target = doc.parent / loc
            assert not loc.startswith("/") and (
                target.exists() or target.resolve() == REPORT.resolve()
            ), (doc, loc)
            checked += 1
    return checked


def inventory():
    # The digest set covers authored inputs. Ignore user preferences, system
    # toolchains and raw working directories which may contain private tokens.
    files = {
        k: sha(Path(k))
        for k in (
            ".dockerignore .gitignore .prettierrc.json Cargo.lock Cargo.toml Dockerfile README.md "
            "compose.yaml coworld_manifest_template.json eslint.config.js index.html package-lock.json "
            "package.json pyproject.toml rust-toolchain.toml rustfmt.toml vite.config.js"
        ).split()
    }
    for k in ".cargo data docs examples notices policies public src tests tools web".split():
        files.update(
            {f"{k}/{file}": digest for file, digest in tree(Path(k), filter_local=True).items()}
        )
    return dict(sorted(files.items()))


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--record", action="store_true", help="Record new digests after validation")
    args = cli.parse_args()
    if not __debug__:
        raise SystemExit("Assertions must be enabled")
    pkg = read(E / "package.json")
    samples = read(E / "replays/catalogue.json")
    counts = check_platform(pkg, samples["rules"])
    for s in samples["samples"]:
        assert sha(E / "replays" / (s["key"] + ".replay")) == s["digest"]
    counts["recordings"] = len(samples["samples"])
    for name in ("core", "browser"):
        groups = read(E / "checks" / (name + ".json"))
        assert groups and all(g["exit"] == 0 for g in groups.values())
        counts[name] = len(groups)
    counts["local_links"] = check_docs()
    for tool in (
        "pilot_kit.py --check",
        "measurements.py --check",
        "transport.py --check",
        "display.py evidence/performance --check",
        "exhibit.py",
        "review.py --check",
    ):
        subprocess.run([sys.executable, *(("tools/" + tool).split())], check=True)
    result = {
        "sdk": pkg["sdk"],
        "manifest": pkg["manifest_sha256"],
        "rules": samples["rules"],
        "local_only": True,
        "checks": counts,
        "inputs": inventory(),
        "evidence": tree(E),
    }
    if args.record:
        REPORT.write_text(json.dumps(result, indent=2) + "\n")
    else:
        previous = read(REPORT)
        for group in ("inputs", "evidence"):
            before, after = previous[group], result[group]
            changed = sorted(
                k for k in before.keys() | after.keys() if before.get(k) != after.get(k)
            )
            if changed:
                raise SystemExit(f"{group} changed " + ", ".join(changed[:15]))
        assert previous == result
    print("Verified", REPORT, counts)


if __name__ == "__main__":
    main()
