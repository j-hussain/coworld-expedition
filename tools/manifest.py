"""Generate inline package docs and strict schemas from reviewed local files."""

import json
from pathlib import Path

from protocol import write_schemas

ROOT = Path(__file__).resolve().parents[1]


def text(path):
    return {"type": "text", "value": (ROOT / path).read_text().strip()}


def obj(properties, optional=(), extra=False):
    return dict(
        type="object",
        properties=properties,
        required=[k for k in properties if k not in optional],
        additionalProperties=extra,
    )


def array(item, n=None):
    return dict(type="array", items=item, **(dict(minItems=n, maxItems=n) if n else {}))


def integer(limit=None):
    return dict(type="integer", minimum=0, **({"maximum": limit} if limit is not None else {}))


def enum(*values):
    return dict(type="string", enum=list(values))


def schema(fields, *optional):
    return {"$schema": "https://json-schema.org/draft/2020-12/schema", **obj(fields, optional)}


def save(path, doc):
    (ROOT / path).write_text(json.dumps(doc, indent=2, ensure_ascii=False) + "\n")


name = dict(type="string", minLength=1)
seat = obj(dict(name=dict(type="string", minLength=1, maxLength=1024)))
profiles = enum("agent", "compact", "local", "fixture")
conf = schema(
    dict(
        players=array(seat, 3),
        tokens=array(name, 3),
        classes=array(integer(5), 3),
        boss=integer(5),
        profile=profiles,
        seed=integer(4294967295),
        selection_seconds=dict(type="integer", minimum=1, maximum=90),
        player_connect_timeout_seconds={
            "type": "number",
            "minimum": 0,
            "maximum": 180,
            "default": 180,
        },
    ),
    "boss",
    "seed",
    "player_connect_timeout_seconds",
    "selection_seconds",
)
num = integer()
unit = dict(type="number", minimum=0, maximum=1)
metrics = obj(
    {
        key: num
        for key in "damage taken repairs prevented ally_prevented activations revives recalls reboots downed staggers punish combos couplings taps supplied gifts evades kits movement acted pings rewards ally_repairs swaps openings shared interrupts".split()
    }
)
net = obj(
    {
        key: num
        for key in "connections disconnects actions timeouts absent invalid late illegal sent_bytes received_bytes elapsed_us max_us p50_us p95_us p99_us".split()
    }
)
player = obj(dict(stats=metrics, hp=num, kits=num, gear=array(integer(15))))
results = schema(
    dict(
        scores=array(unit, 3),
        outcome=enum("victory", "collapse", "wipe"),
        stage=enum("day1", "night1", "day2", "night2", "prepare", "final"),
        ticks=num,
        seed=integer(4294967295),
        profile=profiles,
        boss=integer(5),
        classes=array(integer(5), 3),
        xp=num,
        level=num,
        defeated=array(num),
        progress=unit,
        alive=integer(3),
        cleared=array(num),
        timeline=array(obj(dict(tick=num, kind=name), extra=True)),
        periods=array(num, 6),
        encounters=array(num, 4),
        players=array(player, 3),
        checksum=num,
        network=array(net, 3),
        timing=obj(dict(paced={"type": "boolean"}, simulation_us=num, play_ms=num, startup_ms=num)),
    )
)
# Optional Log Contract v1. These are display annotations on the actual
# result and NDJSON fields. A pilot never receives a private ranking.
labels = {
    "scores": dict(label="Shared expedition score", per_seat=True, higher_is_better=True),
    "stage": dict(label="Stage reached"),
    "outcome": dict(label="Outcome"),
    "profile": dict(label="Pacing profile"),
    "ticks": dict(label="Simulated duration", unit="ticks at 30 Hz"),
    "classes": dict(label="Chassis ID", per_seat=True),
    "boss": dict(label="Selected encounter ID"),
    "level": dict(label="Crew level"),
    "xp": dict(label="Shared experience"),
    "alive": dict(label="Active at end", unit="pilots"),
    "defeated": dict(label="Night and final machines defeated"),
    "progress": dict(label="Peak damage fraction on current main machine"),
}
for field, annotation in labels.items():
    # Some fields share a schema. Copy before adding field-specific metadata.
    results["properties"][field] = {**results["properties"][field], "x-display": annotation}

panels = {
    "Expedition": "stage launch storm clear level boss phase victory wipe collapse",
    "Storm cargo": "dispatch recover dock",
    "Rescue and repair": "damage down revive recall missed_recall reboot heal refill",
    "Equipment and supplies": (
        "offer equip module pass salvage propose exchange transfer supply missed_supply retained"
    ),
    "Team responses": "signal shield block absorb couple induction grounded overload",
    "Machine reactions": (
        "echo shunt snag taut short spool unwind tether reel detach sever shear overrun wreck"
    ),
    "Contact": "strike windup auxiliary impact hit evade airborne stagger destroy link",
}
game_log = {
    "objective": (
        "Disable both night machines and the selected final installation. "
        "All three pilots share one score. A wipe ends the expedition."
    ),
    "agent_label_field": "agent",
    "panels": [dict(title=title, kinds=words.split()) for title, words in panels.items()],
}
write_schemas(ROOT / "docs")
save("docs/config.schema.json", conf)
save("docs/results.schema.json", results)


def variant(identifier, profile, title, description):
    config = dict(
        profile=profile,
        classes=[0, 2, 5],
        players=[dict(name=f"Pilot {i + 1}") for i in range(3)],
        player_connect_timeout_seconds=90,
    )
    if profile == "fixture":
        config.update(seed=18, player_connect_timeout_seconds=30)
    return dict(id=identifier, name=title, description=description, game_config=config)


variants = [
    variant(
        "default",
        "agent",
        "Expedition",
        "Complete two-day agent expedition with accelerated decisions.",
    ),
    variant(
        "compact",
        "compact",
        "Compact expedition",
        "Real-time mixed expedition with shorter travel and combat budgets.",
    ),
    variant(
        "local",
        "local",
        "Local expedition",
        "Local real-time expedition only. Exceeds the hosted deadline.",
    ),
    variant(
        "fixture",
        "fixture",
        "Certification",
        "Fixed short run using the same decisions and lifecycle.",
    ),
]
# The local Docker runner uses explicit requests as cgroup limits when the
# manifest leaves ceilings unset. On the hosted scheduler they reserve capacity.
game_capacity = dict(requests=dict(cpu="1", memory="512Mi"))
player_capacity = dict(requests=dict(cpu="250m", memory="256Mi"))
baseline = dict(
    id="crew",
    type="player",
    name="Cooperative pilot",
    image="{{POLICY_IMAGE}}",
    resources=player_capacity,
    description="A deterministic single-seat policy that signals routes and responds to allies in distress.",
)
pages = [
    dict(
        id="starter",
        title="Python starter",
        content=dict(
            type="text",
            value="\x60\x60\x60python\n" + text("policies/minimal.py")["value"] + "\n\x60\x60\x60",
        ),
    )
]
for key, title in [
    ("PARTICIPATE", "Build a pilot"),
    ("CONTROLS", "Browser controls"),
    ("RULES", "Field manual"),
    ("STRATEGY", "Planning guide"),
    ("ACTIONS", "Action schema"),
    ("COOPERATION", "Cooperation study"),
]:
    page = ROOT / f"docs/{key}.md"
    pages.append(dict(id=key.lower(), title=title, content=text(page)))
incoming = json.loads((ROOT / "docs/messages.schema.json").read_text())
pages.append(
    dict(
        id="messages",
        title="Observation schema",
        content=dict(
            type="text",
            value=(
                "# Server message schema\n\n"
                "Validate one incoming JSON object with Draft 2020-12. The schema includes "
                "all pilot and spectator message types. Cache the first info block and "
                "replace it whenever the server sends a new one. The full result object "
                "follows the manifest results schema.\n\n"
                "```json\n" + json.dumps(incoming, indent=1) + "\n```"
            ),
        ),
    )
)
manifest = dict(
    tags=["real-time", "cooperative", "action-rpg", "three-player"],
    game=dict(
        name="expedition",
        owner="Expedition",
        description=(
            "Three independent pilots share one score in a cooperative action RPG. "
            "Salvage equipment, survive two nights and bring down a failing installation. "
            "When a partner falls, who turns back?"
        ),
        player_runtime="platform-hosted",
        runnable=dict(
            type="game",
            image="{{GAME_IMAGE}}",
            resources=game_capacity,
            run=["/opt/game/expedition"],
        ),
        protocols=dict(player=text("docs/PLAYER.md"), global_=text("docs/GLOBAL.md")),
        config_schema=conf,
        results_schema=results,
        log=game_log,
        docs=dict(readme=text("docs/DISCOVER.md"), pages=pages),
        replay_viewer=dict(bundle="viewer"),
    ),
    player=[baseline],
    variants=variants,
    certification=dict(
        game_config=variants[-1]["game_config"], players=[{"player_id": "crew"} for _ in range(3)]
    ),
)
proto = manifest["game"]["protocols"]
proto["global"] = proto.pop("global_")
save("coworld_manifest_template.json", manifest)
