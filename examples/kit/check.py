"""Check the supplied transcripts or the shape of one pilot's proposed orders."""

import argparse
import json
from pathlib import Path

from jsonschema import Draft202012Validator

HERE = Path(__file__).resolve().parent


def read(file):
    return json.loads(file.read_bytes())


def check(name, clip, response):
    messages = Draft202012Validator(read(HERE / "guide/messages.schema.json"))
    actions = Draft202012Validator(read(HERE / "guide/actions.schema.json"))
    inputs = (HERE / "cases" / f"{name}.jsonl").read_text().splitlines()
    outputs = response.read_text().splitlines()
    if len(inputs) != len(outputs) or len(outputs) != clip["count"]:
        raise ValueError(f"{name} expects {clip['count']} answers, got {len(outputs)}")
    for i, (frame, reply) in enumerate(zip(inputs, outputs, strict=True)):
        obs, action = json.loads(frame), json.loads(reply)
        for value, validator in [(obs, messages), (action, actions)]:
            issue = next(validator.iter_errors(value), None)
            if issue:
                raise ValueError(
                    f"{name} line {i + 1} at {issue.json_path} • {issue.message[:175]}"
                )
        if obs.get("type") != "observation" or obs.get("slot") != clip["slot"]:
            raise ValueError("Unexpected message kind or slot")
        tick = clip["start"] + i * 3
        if obs["world"]["tick"] != tick or action.get("tick") != tick or "action" not in action:
            raise ValueError(f"Expected a decision for tick {tick} on line {i + 1}")
        if action.get("lead", 0):
            raise ValueError("Use immediate actions in these accelerated examples")
    print(
        f"{name:<10} seat {clip['slot']}   {clip['class']:<11} {clip['stage']:<8} {len(outputs)} replies"
    )


def main():
    index = read(HERE / "index.json")["clips"]
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("name", nargs="?", choices=index)
    cli.add_argument("replies", type=Path, nargs="?")
    args = cli.parse_args()
    if args.replies and not args.name:
        cli.error("Name the case first")
    try:
        for name in [args.name] if args.name else index:
            check(name, index[name], args.replies or HERE / "orders" / f"{name}.jsonl")
    except (ValueError, OSError) as error:
        cli.exit(1, f"{error}\n")


if __name__ == "__main__":
    main()
