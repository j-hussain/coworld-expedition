"""Draft 2020-12 schemas for the game's own messages inside Coworld sockets.

Run via tools/manifest.py. No part of the SDK is reimplemented here.
"""

from __future__ import annotations

import json
from pathlib import Path


def record(fields, optional=(), *, extra=False):
    return {
        "type": "object",
        "properties": fields,
        "required": [key for key in fields if key not in optional],
        "additionalProperties": extra,
    }


def enum(*values):
    return {"enum": list(values)}


def integer(upper=None):
    return {"type": "integer", "minimum": 0, **({"maximum": upper} if upper is not None else {})}


def nullable(spec):
    return {"anyOf": [spec, {"type": "null"}]}


def array(item, size=None):
    spec = {"type": "array", "items": item}
    if size is not None:
        spec.update(minItems=size, maxItems=size)
    return spec


def tuple_of(*items):
    return {"type": "array", "prefixItems": list(items), "items": False, "minItems": len(items)}


def ref(key):
    return {"$ref": "#/$defs/" + key}


def bounded(bound):
    return {"type": "number", "minimum": -bound, "maximum": bound}


DRAFT = "https://json-schema.org/draft/2020-12/schema"
COUNT = integer()
PILOT = integer(2)
CLASS = integer(5)
ENEMY = integer(65535)
MODULE = integer(15)
FLAG = {"type": "boolean"}
NUMBER = {"type": "number"}
TEXT = {"type": "string"}
POINT = array(NUMBER, 2)
ATTACKS = ["primary", "secondary", "skill", "ultimate"]
OPS = enum("idle", *ATTACKS, "dodge", "jump", "repair", "revive", "use", "supply", "recall")
PING = record(
    {
        "kind": enum("route", "regroup", "help", "burst", "supply", "danger"),
        "pos": array(bounded(500), 2),
    }
)
PROFILES = enum("agent", "compact", "fixture", "local")
STAGES = enum("day1", "night1", "day2", "night2", "prepare", "final")


def action_schema():
    selection = record({"class": CLASS, "ready": FLAG, "boss": nullable(CLASS)}, ("ready", "boss"))
    properties = {
        "move": array(bounded(1.001), 2),
        "sprint": FLAG,
        "op": OPS,
        "target": nullable(ENEMY),
        "ally": nullable(PILOT),
        "aim": nullable(array(bounded(540), 2)),
        "choose": nullable(integer(2)),
        "socket": nullable(integer(2)),
        "give": nullable(integer(2)),
        "ping": nullable(PING),
    }
    action = record(properties, properties)

    def when(key, test, condition, *required):
        return {
            "if": {"required": [key], "properties": {key: test}},
            "then": {"properties": condition, "required": list(required)},
        }

    nonnull = {"not": {"type": "null"}}
    nil = {"type": "null"}
    action["allOf"] = [
        when("op", enum("supply", "recall"), {"ally": PILOT, "give": nil}, "ally"),
        when("op", enum("revive"), {"ally": PILOT}, "ally"),
        when("aim", nonnull, {"target": nil, "op": enum(*ATTACKS)}, "op"),
        when("socket", nonnull, {"choose": integer(1)}, "choose"),
        when("give", nonnull, {"ally": PILOT, "choose": nil}, "ally"),
    ]
    return {
        "$schema": DRAFT,
        "title": "Expedition v1 · pilot to server",
        "$defs": {
            "echo": record({"echo": enum(1, 2, 3)}),
            "selection": selection,
            "action": action,
            "decision": record(
                {"tick": COUNT, "lead": integer(2), "action": ref("action")}, ("lead",)
            ),
        },
        "oneOf": [ref("selection"), ref("decision"), ref("echo")],
    }


def messages_schema():
    """Validate both streams. Preserve forward compatibility on incoming frames."""

    def packet(kind, fields, optional=()):
        return record({"type": enum(kind), **fields}, optional, extra=True)

    shared = {"v": enum(1), "slot": PILOT}
    selection = packet(
        "selection",
        {
            **shared,
            "profile": PROFILES,
            "names": array(TEXT, 3),
            "seconds": COUNT,
            "locked": nullable(CLASS),
            "classes": array(CLASS, 3),
            "roster": array(
                record({"connected": FLAG, "class": nullable(CLASS), "ready": FLAG}), 3
            ),
        },
        ("slot",),
    )
    detail = {"world": ref("world"), "info": ref("info")}
    observation = packet(
        "observation",
        {**shared, "last": nullable(TEXT), "link_ms": COUNT, **detail},
        ("info", "link_ms"),
    )
    broadcast = packet("observation", detail, ("info",))
    broadcast["not"] = {"required": ["slot"]}
    site = record(
        {
            "id": COUNT,
            "pos": POINT,
            "kind": enum("patrol", "camp", "field", "cache", "station", "rail"),
            "affinity": integer(2),
            "cleared": FLAG,
            "to": nullable(POINT),
            "salvage": MODULE,
            "installation": integer(50),
            "grid": COUNT,
            "stock": integer(11),
            "launch_ticks": COUNT,
        },
        ("salvage", "installation", "grid", "stock", "launch_ticks"),
    )
    kit = record(
        {
            **dict.fromkeys(["wind", "active", "recovery", "cost", "cd", "power", "force"], COUNT),
            "area": NUMBER,
            "reach": NUMBER,
        }
    )
    info = record(
        {
            "profile": PROFILES,
            "names": array(TEXT, 3),
            "classes": array(CLASS, 3),
            "boss": CLASS,
            "weakness": integer(2),
            "hz": enum(30),
            "step": enum(3),
            "closing_ticks": COUNT,
            "extent": NUMBER,
            "obstacles": array(array(NUMBER, 3)),
            "bridges": array(NUMBER),
            "causeways": array(array(NUMBER, 5)),
            "sites": array(ref("site")),
            "site_heights": array(NUMBER),
            "native": array(integer(2), 6),
            "coupling": record({"residue": COUNT, "window": COUNT, "force": COUNT}),
            "kits": array(array(ref("ability"), 7), 3),
        },
        extra=True,
    )
    cast = record(
        {
            "op": OPS,
            "elapsed": COUNT,
            "wind": COUNT,
            "active": COUNT,
            "total": COUNT,
            "target": nullable(ENEMY),
            "ally": nullable(PILOT),
            "aim": POINT,
            "pos": POINT,
        }
    )
    player = record(
        {
            "class": CLASS,
            "pos": POINT,
            "face": POINT,
            "velocity": POINT,
            "lift": NUMBER,
            "height": NUMBER,
            "drop": NUMBER,
            "hp": COUNT,
            "max_hp": COUNT,
            "energy": integer(100),
            "stability": integer(100),
            "shield": integer(68),
            "cost": array(COUNT, 7),
            "fatigue": COUNT,
            "cd": array(COUNT, 7),
            "busy": COUNT,
            "cast": nullable(ref("cast")),
            **dict.fromkeys("invuln stagger guard counter down hit evaded gift_cd".split(), COUNT),
            "revives": COUNT,
            "reboots": integer(2),
            "kits": integer(4),
            "gear": {**array(MODULE), "maxItems": 3, "uniqueItems": True},
            "replace": integer(2),
            "offer": nullable(array(MODULE, 2)),
            "signal": nullable(tuple_of(PING, COUNT)),
            "travel": nullable(tuple_of(POINT, POINT, COUNT)),
            "zone": nullable(tuple_of(POINT, COUNT, NUMBER, COUNT)),
            "tether": tuple_of(ENEMY, POINT, NUMBER, COUNT),
            "impulse": POINT,
            "trade": nullable(
                record({"from": PILOT, "slot": integer(2), "item": MODULE, "until": COUNT})
            ),
        },
        ("tether", "impulse"),
        extra=True,
    )
    enemy = record(
        {
            "id": ENEMY,
            "kind": integer(51),
            "site": nullable(COUNT),
            "pos": POINT,
            "height": NUMBER,
            "face": POINT,
            "aim": POINT,
            "radius": NUMBER,
            "aggro": FLAG,
            "phase": enum(1, 2),
            "affinity": integer(2),
            "focus": PILOT,
            "timing": nullable(array(COUNT, 2)),
            "pattern": nullable(TEXT),
            **dict.fromkeys(
                "hp max_hp stability max_stability break_left charge locked cooldown change mark hit vulnerable support".split(),
                COUNT,
            ),
            "vanes": integer(4095),
            "vent": tuple_of(POINT, NUMBER, COUNT),
            "grid": tuple_of(integer(2), COUNT),
            "rolled": NUMBER,
            "orbit": array(POINT, 3),
            "relays": array(nullable(POINT), 3),
            "hull": array(POINT, 9),
            "contact": array(POINT, 3),
            "tow": array(COUNT, 2),
            "state": array(COUNT, 3),
            "state_by": array(integer(3), 3),
            "clear": array(FLAG, 3),
        },
        ("tow", "orbit", "relays", "hull", "contact", "rolled", "grid", "vanes", "vent"),
        extra=True,
    )
    footprint = enum("line", "disk", "ring", "share", "low", "pool", "fan")
    hazard = record(
        {
            "source": ENEMY,
            "pattern": TEXT,
            "shape": footprint,
            "a": POINT,
            "b": POINT,
            "radius": NUMBER,
            "inner": NUMBER,
            "pull": NUMBER,
            **dict.fromkeys("id start impact end damage".split(), COUNT),
            "affinity": integer(2),
            "bound": PILOT,
            "beam": enum(True),
            "screen": tuple_of(PILOT, POINT),
            "haul": tuple_of(PILOT, nullable(PILOT), COUNT),
            "guide": tuple_of(PILOT, COUNT),
            "sweep": array(POINT, 2),
            "port": integer(11),
            "feed": ENEMY,
            "front": array(NUMBER, 2),
            "echo": COUNT,
        },
        ("bound", "beam", "screen", "haul", "guide", "sweep", "port", "feed", "front", "echo"),
        extra=True,
    )
    # All contact results can be joined to the exact warning, even when
    # several sources hit a pilot within a single three-tick decision.
    event = record({"kind": TEXT, "tick": COUNT}, extra=True)
    event["allOf"] = [
        {
            "if": {
                "properties": {
                    "kind": enum(
                        "evade", "airborne", "absorb", "block", "damage", "down", "shear", "short"
                    )
                },
                "not": {"required": ["storm"], "properties": {"storm": {"const": True}}},
            },
            "then": record(
                {
                    "source": ENEMY,
                    "agent": PILOT,
                    "hazard": COUNT,
                    "pattern": TEXT,
                    "shape": footprint,
                    "start": COUNT,
                    "impact": COUNT,
                },
                extra=True,
            ),
        },
        {
            "if": {"properties": {"kind": enum("salvage", "refill")}},
            "then": record({"site": COUNT, "to": PILOT, "x": NUMBER, "y": NUMBER}, extra=True),
        },
        {
            "if": {"properties": {"kind": enum("refill")}},
            "then": record({"amount": integer(2)}, extra=True),
        },
        {
            "if": {"properties": {"kind": enum("hit")}},
            "then": record(
                {
                    "agent": PILOT,
                    "id": ENEMY,
                    "amount": COUNT,
                    "punish": FLAG,
                    "x": NUMBER,
                    "y": NUMBER,
                    "guarded": enum(True),
                    "glancing": enum(True),
                    "vent": enum(True),
                },
                ("guarded", "glancing", "vent"),
                extra=True,
            ),
        },
        {
            "if": {"properties": {"kind": enum("supply", "missed_supply")}},
            "then": record({"agent": PILOT, "to": PILOT}, extra=True),
        },
        {
            "if": {"properties": {"kind": enum("recall", "missed_recall")}},
            "then": record({"agent": PILOT, "to": PILOT, "site": COUNT}, extra=True),
        },
        {
            "if": {"properties": {"kind": enum("reboot")}},
            "then": record(
                {
                    "agent": PILOT,
                    "kit": FLAG,
                    "lost": nullable(MODULE),
                    "remaining": integer(2),
                    "x": NUMBER,
                    "y": NUMBER,
                },
                extra=True,
            ),
        },
        {
            "if": {"properties": {"kind": enum("induction")}},
            "then": record(
                {
                    "agent": PILOT,
                    "id": ENEMY,
                    "sources": array(nullable(PILOT), 3),
                    "consumed": FLAG,
                },
                extra=True,
            ),
        },
        {
            "if": {"properties": {"kind": enum("strike")}},
            "then": record(
                {
                    "agent": PILOT,
                    "contact": nullable(ENEMY),
                    "from": POINT,
                    "to": POINT,
                    "ability": integer(3),
                    "affinity": integer(2),
                    "radius": NUMBER,
                    "direction": POINT,
                },
                extra=True,
            ),
        },
        {
            "if": {"properties": {"kind": enum("couple")}},
            "then": record(
                {
                    "agent": PILOT,
                    "partner": PILOT,
                    "id": ENEMY,
                    "affinity": integer(2),
                    "previous": integer(2),
                    "force": COUNT,
                    "x": NUMBER,
                    "y": NUMBER,
                },
                extra=True,
            ),
        },
        {
            "if": {"properties": {"kind": enum("damage", "down")}},
            "then": record({"agent": PILOT, "source": ENEMY, "storm": FLAG}, extra=True),
        },
    ]
    world = record(
        {
            "stage": STAGES,
            **dict.fromkeys("tick since limit xp level".split(), COUNT),
            "storm": record(
                {
                    "center": POINT,
                    "radius": NUMBER,
                    "remaining": COUNT,
                    "closing": FLAG,
                    "docked": integer(2),
                }
            ),
            "cleared": array(COUNT),
            "bosses": array(integer(37)),
            "team": array(ref("pilot"), 3),
            "enemies": array(ref("machine")),
            "hazards": array(ref("hazard")),
            "events": array(ref("event")),
            "supplies": array(tuple_of(POINT, COUNT)),
            "result": nullable(enum("wipe", "collapse", "victory")),
        },
        extra=True,
    )
    return {
        "$schema": DRAFT,
        "title": "Expedition v1 · server messages",
        "$defs": {
            "event": event,
            "cast": cast,
            "pilot": player,
            "machine": enemy,
            "hazard": hazard,
            "ability": kit,
            "site": site,
            "world": world,
            "info": info,
            "waiting": packet("waiting", {}),
            "selection": selection,
            "player": observation,
            "global": broadcast,
            "echo": packet("echo", {"echo": enum(1, 2, 3)}),
            "deployment": packet("deployment", detail),
            "arrival": packet("arrival", detail),
            "final": packet(
                "final",
                {
                    **detail,
                    "results": record({"scores": array(NUMBER, 3), "ticks": COUNT}, extra=True),
                },
            ),
        },
        "oneOf": [
            ref(k)
            for k in (
                "selection",
                "waiting",
                "player",
                "global",
                "echo",
                "deployment",
                "arrival",
                "final",
            )
        ],
    }


def write_schemas(docs: Path):
    for name, data in (("actions", action_schema()), ("messages", messages_schema())):
        (docs / f"{name}.schema.json").write_text(json.dumps(data, indent=2) + "\n")
    action = json.dumps(action_schema(), indent=2)
    (docs / "ACTIONS.md").write_text(
        "# Pilot message schema\n\n"
        "Validate one outgoing JSON object with Draft 2020-12. Use integer notation for identifiers and ticks. "
        "Check the current observation for legality, including cooldowns, offers and transfers. "
        "The frame limit is 2,048 UTF-8 bytes.\n\n```json\n" + action + "\n```\n"
    )


if __name__ == "__main__":
    write_schemas(Path(__file__).resolve().parents[1] / "docs")
