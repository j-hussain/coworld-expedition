"""Build the offline comparison and optionally serve the verified local recordings.

Nothing in this file participates in a Coworld job. No external resources.
The browser receives only study results or an exact verified recording.
"""

import argparse
import gzip
import hashlib
import json
import re
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "evidence" / "studies" / "agent"
PAGE = SOURCE.parent / "compare.html"
KEY = re.compile(r"([0-9]{4})/(team|seat[012])/(reactive|solo|formation|assist|crew)")
POLICIES = {"solo", "reactive", "crew", "formation", "assist", "escort"}


def read(path):
    return json.loads(path.read_bytes())


def manifest():
    return json.loads(gzip.decompress((SOURCE / "verification.json.gz").read_bytes()))


def slug(key):
    block, group, policy = KEY.fullmatch(key).groups()
    group = "t" if group == "team" else group[-1]
    return f"sample-p{block}-{group}-{policy}"


class Recordings:
    """Resolve opaque IDs in an explicit recording index. Never pass a request path to open()."""

    def __init__(self, root=None, web=None):
        self.items = {}
        if root is None:
            return
        root = root.resolve(strict=True)
        if not root.is_dir():
            raise ValueError("Expected a study output directory")
        verification = manifest()
        if hashlib.sha256((web / "rules.wasm").read_bytes()).hexdigest() != verification["rules"]:
            raise ValueError("Study recordings need the matching replay engine")
        for row in verification["verified"]:
            key = slug(row["key"])
            size = row["bytes"]
            if key in self.items or not 0 < size <= 32 * 2**20:
                raise ValueError("Invalid study index")
            self.items[key] = (root / row["key"] / "replay", size, row["sha256"])

    def get(self, key):
        item = self.items.get(key)
        if not item:
            return None
        path, size, digest = item
        try:
            if path.resolve() != path or not path.is_file() or path.stat().st_size != size:
                return None
            with path.open("rb") as f:
                payload = f.read(size + 1)
        except (OSError, RuntimeError):
            return None
        if len(payload) != size or hashlib.sha256(payload).hexdigest() != digest:
            return None
        return payload


def dataset():
    data = read(ROOT / "data" / "names.json")
    report = read(SOURCE / "report.json")
    checks = manifest()
    rows = []
    seen = set()
    worlds = set()
    with gzip.open(SOURCE / "episodes.jsonl.gz") as f:
        records = map(json.loads, f)
        for r, v in zip(records, checks["verified"], strict=True):
            group = "team" if r["slot"] is None else f"seat{r['slot']}"
            key = f"{r['block']:04d}/{group}/{r['policy']}"
            assert v["key"] == key and key not in seen
            seen.add(key)
            worlds.add((r["block"], r["seed"], r["boss"], r["lineup"]))
            assert all(r[k] == v[k] for k in ("seed", "ticks", "outcome"))
            # The verifier reads the Rust f32, the study stores its four-decimal JSON form.
            assert struct.unpack("<f", struct.pack("<f", r["score"]))[0] == v["score"]
            assert r["evidence"]["checksum"] == v["checksum"]
            assert sum(r["periods"]) == r["ticks"]
            assert set(r["policies"]) <= POLICIES
            assert re.fullmatch(r"[0-5]{3}", r["lineup"])
            assert len(r["policies"]) == 3 and 0 <= r["boss"] < 6
            stats = r["stats"]
            rows.append(
                dict(
                    sample=slug(key),
                    world=r["block"],
                    seed=r["seed"],
                    boss=r["boss"],
                    slot=r["slot"],
                    style=r["policy"],
                    pilots=r["policies"],
                    partners=r["partners"],
                    lineup=r["lineup"],
                    classes=r["classes"],
                    outcome=r["outcome"],
                    stage=r["stage"],
                    score=round(r["score"] * 10000),
                    ticks=r["ticks"],
                    lengths=r["periods"],
                    nights=r["nights"],
                    level=r["level"],
                    down=stats["downed"],
                    restarts=stats["revives"],
                    gifts=stats["gifts"],
                    repaired=stats["ally_repairs"],
                    misses=r["network"]["timeouts"] + r["network"]["absent"],
                    checksum=v["checksum"],
                )
            )
    assert len(rows) == report["rows"] == 2376
    assert len(worlds) == report["blocks"] == 216
    intervals = {p: report[p]["crew_minus_solo"] for p in ["mixed", "team"]}
    return {
        "title": data["title"],
        "classes": data["classes"],
        "stages": data["stages"],
        "enemies": data["enemies"],
        "intervals": intervals,
        "rows": rows,
    }


def build():
    template = (ROOT / "tools" / "pairs.html").read_text()
    client = (ROOT / "tools" / "pairs-view.mjs").read_text()
    content = json.dumps(dataset(), ensure_ascii=True, separators=(",", ":")).replace(
        "<", "\\u003c"
    )
    return template.replace("/*CLIENT*/", client).replace("/*DATA*/", content).encode()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--verify-recordings", type=Path, help="Optional original study directory")
    options = parser.parse_args()
    result = build()
    if options.check:
        if result != PAGE.read_bytes():
            parser.error("Regenerate the comparison with python tools/pairs.py")
    else:
        PAGE.write_bytes(result)
    print("Matched study", len(result), "bytes")
    if options.verify_recordings:
        recordings = Recordings(options.verify_recordings, ROOT / "build" / "client")
        for name in recordings.items:
            if not recordings.get(name):
                parser.error("Missing or changed replay " + name)
        print("Verified", len(recordings.items), "recording digests")
