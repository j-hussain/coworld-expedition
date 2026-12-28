"""Private replay catalogue. Store one matching static viewer per local build.

Never serve a directory of run artifacts. In particular the config, terminal logs
and launch credentials do not belong on the replay or archive endpoints.
"""

import hashlib
import json
import os
import re
import tempfile
from pathlib import Path

KEY = re.compile(r"[0-9]{8}-[0-9]{6}-[0-9a-f]{8}")
STAMP = re.compile(r"[0-9a-f]{64}")
ASSET = re.compile(
    r"(?:index\.html|rules\.wasm|elevation\.bin|licenses/(?:client|rust-[0-9.]+)\.txt|"
    r"assets/[0-9a-zA-Z_.-]+\.(?:js|css|webp|png|woff2?|bin))"
)
MIMES = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript",
    ".css": "text/css",
    ".webp": "image/webp",
    ".png": "image/png",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
    ".wasm": "application/wasm",
    ".txt": "text/plain; charset=utf-8",
    ".bin": "application/octet-stream",
}


def pin(web: Path, runs: Path) -> str:
    """Copy one consistent content-addressed snapshot, including styles and WASM."""
    root = runs / ".viewers"
    root.mkdir(parents=True, exist_ok=True)
    digest = hashlib.sha256()
    assets = {}
    for path in sorted(web.rglob("*")):
        name = path.relative_to(web).as_posix()
        if not ASSET.fullmatch(name) or path.is_symlink() or not path.is_file():
            continue
        data = assets[name] = path.read_bytes()
        digest.update(name.encode() + b"\0")
        digest.update(len(data).to_bytes(8, "little"))
        digest.update(data)
    if not all(name in assets for name in ("index.html", "rules.wasm", "elevation.bin")):
        raise RuntimeError("Rebuild the local client before starting a run")
    stamp = digest.hexdigest()
    if (root / stamp).is_dir():
        return stamp
    with tempfile.TemporaryDirectory(dir=root) as staging:
        tree = Path(staging) / "viewer"
        (tree / "assets").mkdir(parents=True)
        (tree / "licenses").mkdir()
        for name, data in assets.items():
            (tree / name).write_bytes(data)
        # Concurrent local servers may see the same build.
        try:
            os.replace(tree, root / stamp)
        except OSError:
            if not (root / stamp).is_dir():
                raise
    return stamp


def directory(runs, key):
    if KEY.fullmatch(key) and not (runs / key).is_symlink():
        return runs / key


def viewer(runs, key, name):
    folder = directory(runs, key)
    if not folder or not ASSET.fullmatch(name):
        return None
    try:
        stamp = (folder / "viewer.id").read_text().strip()
        if not STAMP.fullmatch(stamp):
            return None
        path = runs / ".viewers" / stamp / name
        if path.resolve() == path and path.is_file():
            return path
    except (ValueError, OSError):
        return None


def watch(key):
    return f"/viewer/{key}/#replay=/runs/{key}/replay"


def listing(runs, limit=48):
    """Whitelist only the public data needed by the local archive."""
    if not runs.is_dir():
        return []
    rows = []
    for folder in sorted(runs.iterdir(), reverse=True):
        key = folder.name
        if not directory(runs, key) or not viewer(runs, key, "index.html"):
            continue
        try:
            record = folder / "replay"
            if record.is_symlink() or not record.is_file():
                continue
            results = json.loads((folder / "results.json").read_text())
            rows.append(
                {
                    "key": key,
                    "bytes": record.stat().st_size,
                    **{k: int(results[k]) for k in ("ticks", "boss", "seed")},
                    "classes": [int(c) for c in results["classes"]],
                    "outcome": str(results["outcome"]),
                    "stage": str(results["stage"]),
                    "profile": str(results["profile"]),
                    "score": float(results["scores"][0]),
                }
            )
            if len(rows) >= limit:
                break
        except (ValueError, KeyError, IndexError, TypeError, OSError):
            # Interrupted or still being written.
            continue
    return rows


SAMPLE = re.compile(r"sample-[a-z0-9-]{1,24}")


def examples(folder, web):
    """Load only verified, public evidence recordings, never past credentials."""
    listings = []
    recordings = {}
    catalog = folder / "catalogue.json"
    if not catalog.is_file() or catalog.is_symlink():
        return listings, recordings
    try:
        index = json.loads(catalog.read_text())
        rules = hashlib.sha256((web / "rules.wasm").read_bytes()).hexdigest()
        if index["rules"] != rules:
            return listings, recordings
        for row in index["samples"][:24]:
            key = row["key"]
            if not SAMPLE.fullmatch(key) or key in recordings:
                continue
            path = folder / (key + ".replay")
            if not path.is_file() or path.is_symlink() or path.stat().st_size > 32 * 2**20:
                continue
            buf = path.read_bytes()
            if hashlib.sha256(buf).hexdigest() != row["digest"]:
                continue
            classes = [int(c) for c in row["classes"]]
            if len(classes) != 3 or max(classes) >= 6 or min(classes) < 0:
                continue
            listings.append(
                {
                    "key": key,
                    "bytes": len(buf),
                    "classes": classes,
                    "sample": str(row["label"])[:48],
                    **{k: int(row[k]) for k in ("ticks", "boss", "seed")},
                    **{k: str(row[k]) for k in ("outcome", "stage", "profile")},
                    "score": float(row["score"]),
                }
            )
            recordings[key] = buf
    except (OSError, KeyError, ValueError, TypeError):
        pass
    return listings, recordings
