"""Prepare a reproducible local episode request with the installed Coworld SDK.

python tools/request.py .work/case.json --seed 41 --classes 025 --boss 3
coworld run-episode dist/coworld_manifest.json .work/case.json -o runs/case
"""

from argparse import ArgumentParser
from pathlib import Path

from coworld.certifier import (
    build_manifest_episode_job_spec,
    load_coworld_package,
    load_manifest_episode_job_spec,
)


def main():
    ap = ArgumentParser(description=__doc__)
    ap.add_argument("destination", type=Path)
    ap.add_argument("--manifest", type=Path, default=Path("dist/coworld_manifest.json"))
    ap.add_argument(
        "--variant", choices=["default", "compact", "local", "fixture"], default="default"
    )
    ap.add_argument("--seed", type=int)
    ap.add_argument("--boss", type=int, choices=range(6))
    ap.add_argument("--classes", help="Three digits, each 0 to 5")
    ap.add_argument("--styles", nargs=3, choices=["crew", "solo", "reactive"])
    ap.add_argument(
        "--replace",
        action="append",
        metavar="SLOT=IMAGE",
        default=[],
        help="Replace one seat with a local image",
    )
    args = ap.parse_args()
    if args.seed is not None and not 0 <= args.seed <= 4294967295:
        ap.error("Seed must fit a u32")
    if args.classes is not None and (
        len(args.classes) != 3 or any(v not in "012345" for v in args.classes)
    ):
        ap.error("Supply three class digits")
    package = load_coworld_package(args.manifest)
    spec = build_manifest_episode_job_spec(package, variant_id=args.variant)
    # Local CLI 0.1.69 checks a supplied request against the entire manifest.
    # The selected game's runnable is identical in these four variants.
    assert package.manifest.game.runnable == spec.manifest.game.runnable
    spec.manifest = package.manifest
    if args.classes:
        spec.game_config["classes"] = list(map(int, args.classes))
    if args.seed is not None:
        spec.game_config["seed"] = args.seed
    if args.boss is not None:
        spec.game_config["boss"] = args.boss
    if args.styles:
        for player, style in zip(spec.players, args.styles, strict=True):
            player.run = ["python", "client.py", style]
    for replacement in args.replace:
        slot, _, image = replacement.partition("=")
        if slot not in {"0", "1", "2"} or not image:
            ap.error("Use SLOT=IMAGE")
        player = spec.players[int(slot)]
        player.image = image
        player.run = []
    from jsonschema import Draft202012Validator

    Draft202012Validator(package.config_schema).validate(
        {**spec.game_config, "tokens": ["local0", "local1", "local2"]}
    )
    args.destination.parent.mkdir(parents=True, exist_ok=True)
    args.destination.write_text(
        spec.model_dump_json(by_alias=True, exclude_none=True, indent=2) + "\n"
    )
    checked = load_manifest_episode_job_spec(package, args.destination)
    assert checked.game_config == spec.game_config
    print(
        "Local SDK request",
        args.destination,
        checked.game_config["profile"],
        checked.game_config.get("seed", "random"),
    )


if __name__ == "__main__":
    main()
