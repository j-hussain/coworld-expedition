"""Build the private local expedition review from measurement artifacts.

Run after updating examples, qualification, renderer and film. This is outside
the distributed client. Neither the page nor the recordings go into the OCI.
"""

import gzip
import hashlib
import json
import re
from pathlib import Path

from live_frames import captures
from live_frames import collect as live_frames

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
EVIDENCE = ROOT / "evidence"
PUBLIC = EVIDENCE / "official"
GROUPS = {
    "Fresh defaults": ["agent-1", "agent-2", "agent-3"],
    "Repeated worlds": ["repeat-1", "repeat-2", "repeat-3"],
    "Encounter coverage": ["siege", "relays", "lens", "drydock", "chains", "vault"],
    "Partner comparisons": ["vault-solo", "separate", "long-js"],
    "Browser and two agents": ["compact", "local"],
    "Certification": ["fixture"],
    "Fault injection": ["interrupt", "silent", "delay"],
}
KEYS = [name for group in GROUPS.values() for name in group]
TITLES = {
    "vault-solo": "Vault · Solo team",
    "separate": "Python starter, JS escort and Crew",
    "long-js": "Long JS escort run",
    "compact": "Compact · keyboard",
    "local": "Full · keyboard",
    "fixture": "Certification fixture",
    "interrupt": "Rejection and reconnect",
    "silent": "Silent middle seat",
    "delay": "Delayed orders",
}
TITLES.update({f"agent-{i}": f"New world {i}" for i in range(1, 4)})
TITLES.update({f"repeat-{i}": f"Repeat {i}" for i in range(1, 4)})
SAMPLE = "sample-run-"
FILM = EVIDENCE / "expedition.mp4"
KIT = EVIDENCE / "author" / "pilot.zip"
PAGE = EVIDENCE / "index.html"
APPROVED = EVIDENCE / "review.json"


def read(file):
    return json.loads(file.read_bytes())


def digest(data):
    return hashlib.sha256(data).hexdigest()


def study(data):
    return {
        "rows": data["rows"],
        "blocks": data["blocks"],
        "choices": {
            policy: data["team"][policy]["wins"]
            for policy in ["reactive", "solo", "formation", "assist", "crew"]
        },
        "change": data["mixed"]["crew_minus_solo"],
    }


def frame(row):
    return {
        "fps": row["fps"],
        "p95": row["frame"]["p95"],
        "p99": row["frame"]["p99"],
        "slow": row["over25"],
        "n": row["count"],
        "cpu": row["cpu"]["mean"],
        "gpu": row["gpu"]["mean"],
    }


def rendering(data):
    return {
        key: {
            "total": frame(value),
            "scenes": {name: frame(s) for name, s in data["scenes"][key].items()},
        }
        for key, value in data["totals"].items()
    }


def find_moments(path, results, expected):
    """Select actual changes of equipment, rescues and physical turning points."""
    raw = gzip.decompress(path.read_bytes())
    assert digest(raw) == expected
    highlights = []
    maximum = {}
    hits = {}
    for line in raw.splitlines():
        e = json.loads(line)
        k = e["kind"]
        if k in {"heal", "block", "absorb"}:
            if k == "heal":
                e["to"], e["agent"] = e["agent"], e["from"]
            if e["to"] != e["agent"] and e["amount"] > maximum.get(k, {}).get("amount", 0):
                maximum[k] = e
        elif k == "hit":
            hits[e["id"]] = e
        elif k == "sever":
            hit = hits.get(e["feed"])
            if hit and hit["tick"] == e["tick"]:
                e["agent"] = hit["agent"]
            highlights.append(e)
        elif k in {"exchange", "transfer", "down", "revive", "supply", "tether"}:
            highlights.append(e)
        elif k == "phase" and 20 <= e["enemy"] < 38:
            highlights.append(e)
    highlights += maximum.values()
    fields = ["tick", "agent", "to", "kind", "enemy", "amount", "item", "received"]
    data = [
        {k: e[k] for k in fields if k in e} for e in sorted(highlights, key=lambda row: row["tick"])
    ]
    assert all(0 <= e["tick"] <= results["ticks"] for e in data)
    for k, field, mult in [
        ("transfer", "gifts", 1),
        ("exchange", "swaps", 2),
        ("revive", "revives", 1),
        ("supply", "supplied", 1),
        ("down", "downed", 1),
    ]:
        assert mult * sum(e["kind"] == k for e in data) == sum(
            p["stats"][field] for p in results["players"]
        )
    return data


def expedition(name, package):
    folder = PUBLIC / name
    data = read(folder / "summary.json")
    results = read(folder / "results.json")
    assert data["manifest_sha256"] == package["manifest_sha256"]
    assert digest((folder / "replay").read_bytes()) == data["replay_sha256"]
    assert results["checksum"] == data["checksum"] and data["scores"] == results["scores"]
    assert len(results["scores"]) == 3 and len(set(results["scores"])) == 1
    assert (folder / "verification.json").is_file()
    assert len(results["periods"]) == 6 and sum(results["periods"]) == data["ticks"]
    jobs = []
    for i, pilot in enumerate(results["players"]):
        s = pilot["stats"]
        net = data["network"][i]
        jobs.append(
            dict(
                kind=results["classes"][i],
                saves=s["revives"],
                damage=s["damage"],
                repair=s["ally_repairs"],
                covered=s["ally_prevented"],
                down=s["downed"],
                activations=s["couplings"],
                sent=net["actions"],
                faults=sum(net[k] for k in ["invalid", "illegal", "timeouts", "absent"]),
            )
        )
    clock = (read(folder / "clock.json") if name == "fixture" else data)["cli_seconds"]
    return dict(
        name=name,
        title=TITLES.get(name),
        seed=results["seed"],
        boss=results["boss"],
        outcome=results["outcome"],
        profile=results["profile"],
        level=results["level"],
        score=results["scores"][0],
        team=jobs,
        periods=results["periods"],
        ticks=results["ticks"],
        clock=clock,
        fights={e["stage"]: e["enemy"] for e in results["timeline"] if e["kind"] == "boss"},
        moments=find_moments(folder / "events.jsonl.gz", results, data["events_sha256"]),
        replay=data["replay_sha256"],
    )


def build_data():
    package = read(EVIDENCE / "package.json")
    games = [expedition(name, package) for name in KEYS]
    manifest = package["manifest_sha256"]
    catalog = read(EVIDENCE / "replays" / "catalogue.json")
    film = read(EVIDENCE / "expedition.json")
    assert digest(FILM.read_bytes()) == film["sha256"]
    examples = {r["key"]: r["digest"] for r in catalog["samples"]}
    assert all(examples["sample-" + c["take"]] == c["replay_sha256"] for c in film["clips"])
    cert = read(PUBLIC / "fixture" / "summary.json")["certification"]["checks"]
    assert all(v == "pass" for v in cert.values())
    source = read(ROOT / "data" / "names.json")
    return dict(
        sdk=package["sdk"],
        verified=len(cert),
        manifest=manifest,
        rules=catalog["rules"],
        film=film["sha256"],
        pilot=digest(KIT.read_bytes()),
        rate=film["settings"]["fps"],
        cuts=[
            {
                k: c[k]
                for k in ["title", "take", "start_frame", "seat", "at", "yaw", "pitch", "zoom"]
                if k in c
            }
            for c in film["clips"]
        ],
        names={k: source[k] for k in ["title", "classes", "enemies", "stages", "gear"]},
        study=study(read(EVIDENCE / "studies" / "agent" / "report.json")),
        rendering=rendering(read(EVIDENCE / "performance" / "report.json")),
        live={
            key: dict(**live_frames(PUBLIC / key), captures=captures(PUBLIC / key))
            for key in ("compact", "local")
        },
        runs=games,
        groups=GROUPS,
    )


def recordings(web):
    """Expose only explicit, hash-matched archives to the loopback launcher."""
    result = {}
    try:
        index = read(APPROVED)
        if digest((web / "rules.wasm").read_bytes()) != index["rules"]:
            return {}
        for key in KEYS:
            file = PUBLIC / key / "replay"
            if (
                file.resolve() == file
                and file.is_file()
                and file.stat().st_size <= 32 * 1024 * 1024
            ):
                blob = file.read_bytes()
                if digest(blob) == index["recordings"].get(key):
                    result[SAMPLE + key] = blob
    except (OSError, KeyError, TypeError, ValueError):
        return {}
    return result


def resource(path):
    """Select displayed reports by explicit path, never a directory listing."""
    if path == "/review/":
        file, mime = PAGE, "text/html; charset=utf-8"
    elif path == "/review/author/pilot.zip":
        file, mime = KIT, "application/zip"
        try:
            if KIT.resolve() != KIT or digest(KIT.read_bytes()) != read(APPROVED)["pilot"]:
                return None
        except (OSError, KeyError, ValueError, TypeError):
            return None
    elif path == "/review/expedition.mp4":
        file, mime = FILM, "video/mp4"
    elif path == "/review/screenshots/dock-arrival.jpg":
        file, mime = EVIDENCE / "screenshots" / "dock-arrival.jpg", "image/jpeg"
    elif view := re.fullmatch(
        r"(/review/official/(compact|local)/screens/)([a-z0-9-]+\.jpg)", path
    ):
        file, mime = PUBLIC / view[2] / "screens" / view[3], "image/jpeg"
        try:
            expected = read(APPROVED)["screens"][path]
            if file.resolve() != file or digest(file.read_bytes()) != expected:
                return None
        except (KeyError, TypeError, ValueError, OSError):
            return None
    elif path == "/review/official/fixture/certification_report.html":
        file, mime = PUBLIC / "fixture" / "certification_report.html", "text/html; charset=utf-8"
    else:
        match = re.fullmatch(r"/review/official/([a-z0-9-]+)/(results|verification)\.json", path)
        if not match or match[1] not in KEYS:
            return None
        file, mime = PUBLIC / match[1] / (match[2] + ".json"), "application/json"
    if file.is_file() and file.resolve() == file:
        return file, mime
    return None


def interval(value, length):
    """Single HTTP byte ranges, including open and suffix ranges."""
    if value is None:
        return 0, length - 1
    match = re.fullmatch(r"bytes=([0-9]{0,18})-([0-9]{0,18})", value.strip())
    if not match or not any(match.groups()):
        raise ValueError("Invalid range")
    if not match[1]:
        start, end = max(0, length - int(match[2])), length - 1
    else:
        start = int(match[1])
        end = min(length - 1, int(match[2])) if match[2] else length - 1
    if not 0 <= start <= end < length:
        raise ValueError("Unavailable range")
    return start, end


def serve(handler, path):
    loc = resource(path)
    if not loc:
        handler.send_error(404)
        return
    file, mime = loc
    size = file.stat().st_size
    value = handler.headers.get("Range") if file == FILM else None
    try:
        start, end = interval(value, size)
    except ValueError:
        handler.send_response(416)
        handler.send_header("Content-Range", f"bytes */{size}")
        handler.send_header("Content-Length", "0")
        handler.end_headers()
        return
    handler.send_response(206 if value else 200)
    handler.send_header("Content-Type", mime)
    handler.send_header("Content-Length", str(end - start + 1))
    if file == FILM:
        handler.send_header("Accept-Ranges", "bytes")
    if value:
        handler.send_header("Content-Range", f"bytes {start}-{end}/{size}")
    handler.send_header("Cache-Control", "private, no-cache")
    handler.end_headers()
    if handler.command == "HEAD":
        return
    with file.open("rb") as stream:
        stream.seek(start)
        left = end - start + 1
        try:
            while left:
                block = stream.read(min(65536, left))
                if not block:
                    return
                handler.wfile.write(block)
                left -= len(block)
        except (BrokenPipeError, ConnectionResetError):
            pass


def main():
    import argparse

    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--check", action="store_true")
    args = p.parse_args()
    data = build_data()
    allow = {
        "rules": data["rules"],
        "film": data["film"],
        "pilot": data["pilot"],
        "recordings": {row["name"]: row["replay"] for row in data["runs"]},
        "screens": {
            f"/review/official/{key}/screens/{row['name']}": row["sha256"]
            for key, g in data["live"].items()
            for row in g["captures"].values()
        },
    }
    text = json.dumps(data, separators=(",", ":")).replace("<", "\\u003c")
    page = (
        (HERE / "review.html")
        .read_text()
        .replace("/*ASSEMBLY*/", (HERE / "review-view.mjs").read_text())
    )
    page = page.replace("/*DATA*/", text)
    assert all(
        term not in page for term in ["token=", "COWORLD_PLAYER_WS_URL", "/Users/", "/private/tmp/"]
    )
    if args.check:
        assert PAGE.read_text() == page and read(APPROVED) == allow
    else:
        PAGE.write_text(page)
        APPROVED.write_text(json.dumps(allow, indent=2) + "\n")
    print(len(data["runs"]), "recordings,", len(data["cuts"]), "clips,", len(page), "characters")


if __name__ == "__main__":
    main()
