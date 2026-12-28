"""Prepare one private Experience Request locally. No network or credentials.

The owner can use the bundled crew in all seats. Supply three policy refs
to test uploaded pilots, with 'crew' allowed for a remaining bundled seat.
"""

import argparse
import hashlib
import json
import re
from pathlib import Path

from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parents[1]
IDENTIFIER = r"[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}"


def request(args):
    if not re.fullmatch("cow_" + IDENTIFIER, args.edition):
        raise ValueError("Use the exact cow_ UUID from the private upload")
    overrides = {k: getattr(args, k) for k in ("seed", "boss") if getattr(args, k) is not None}
    if args.classes is not None:
        if not re.fullmatch("[0-5]{3}", args.classes):
            raise ValueError("Expected three chassis digits 0–5")
        overrides["classes"] = [int(c) for c in args.classes]
    schema = json.loads((ROOT / "docs/config.schema.json").read_text())
    for key, value in overrides.items():
        Draft202012Validator(schema["properties"][key]).validate(value)
    if args.num < 1:
        raise ValueError("Use at least one episode")
    roster = []
    for i, ref in enumerate(args.pilots):
        if ref == "crew":
            player = {"bundled_player_id": "crew"}
        elif re.fullmatch(IDENTIFIER, ref) or re.fullmatch(r"[^\s:]+:v[0-9]+", ref):
            player = {"policy_ref": ref}
        else:
            raise ValueError("Use crew, a versioned name:vN or a policy-version UUID")
        roster.append({"player": player, "slot": -1 if args.rotate else i})
    body = {
        "private": True,
        "coworld_id": args.edition,
        "variant_id": "default",
        "roster": roster,
        "num_episodes": args.num,
        "notes": f"Verify the full three-seat expedition and its replay. Trial {args.trial}.",
    }
    if overrides:
        body["game_config_overrides"] = overrides
    key = hashlib.sha256(json.dumps(body, sort_keys=True).encode()).hexdigest()
    body["idempotency_key"] = "expedition-" + key
    return body


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("edition")
    p.add_argument("file", type=Path)
    p.add_argument("--boss", type=int)
    p.add_argument("--classes")
    p.add_argument("--seed", type=int)
    p.add_argument("--pilots", nargs=3, default=("crew",) * 3)
    p.add_argument("--num", type=int, default=1)
    p.add_argument("--trial", type=int, default=1, help="Change only to request another batch")
    p.add_argument("--rotate", action="store_true", help="Allow the platform to assign free seats")
    p.add_argument(
        "--openapi", type=Path, help="Also validate with a saved Observatory OpenAPI JSON file"
    )
    args = p.parse_args()
    body = request(args)
    if args.openapi:
        spec = json.loads(args.openapi.read_bytes())
        ref = spec["paths"]["/v2/experience-requests"]["post"]["requestBody"]["content"][
            "application/json"
        ]["schema"]
        Draft202012Validator({"components": spec["components"], **ref}).validate(body)
    args.file.parent.mkdir(exist_ok=True, parents=True)
    with args.file.open("x") as stream:
        json.dump(body, stream, indent=2)
        stream.write("\n")
    print(f"Saved {args.file} locally. No hosted jobs requested.")


if __name__ == "__main__":
    main()
