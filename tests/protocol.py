"""Validate game messages and authoring examples with Draft 2020-12."""

import json
import sys
from collections import Counter
from pathlib import Path

from jsonschema import Draft202012Validator as Validator

root = Path(__file__).resolve().parents[1] / "docs"


def load(name):
    body = json.loads((root / f"{name}.schema.json").read_text())
    Validator.check_schema(body)
    return Validator(body)


orders = load("actions")
messages = load("messages")
results = load("results")
counts = Counter()
kinds = set()
for raw in sys.stdin:
    m = json.loads(raw)
    if "action" in m or ("echo" in m and "type" not in m) or "class" in m:
        orders.validate(m)
        counts["order"] += 1
    else:
        problem = next(messages.iter_errors(m), None)
        if problem:
            for error in problem.context:
                print(error.json_path, error.validator, error.message[:120], file=sys.stderr)
            raise ValueError("Server packet failed validation")
        counts[m["type"]] += 1
        if "results" in m:
            results.validate(m["results"])
        for e in m.get("world", {}).get("enemies", []):
            kinds.add(e["kind"])

for payload in [
    {"class": 3, "ready": True, "boss": 5},
    {"tick": 6, "action": {}},
    {"tick": 9, "lead": 2, "action": {"op": "dodge", "move": [1, 0]}},
    {"echo": 2},
    {"tick": 12, "action": {"op": "supply", "ally": 2}},
    {"tick": 15, "action": {"op": "recall", "ally": 1}},
    {"tick": 9, "action": {"op": "primary", "aim": [5, 0]}},
    {"tick": 12, "action": {"choose": 1, "socket": 1}},
]:
    orders.validate(payload)

for payload in [
    {"class": -1},
    {"tick": 9, "lead": 3, "action": {}},
    {"echo": 4},
    {"echo": 2, "tick": 0},
    {"slot": 2, "class": 1},
    {"tick": 3, "action": {"move": [2, -1]}},
    {"tick": 3, "action": {"op": "revive"}},
    {"tick": 3, "action": {"op": "supply"}},
    {"tick": 3, "action": {"op": "recall"}},
    {"tick": 3, "action": {"op": "recall", "ally": 1, "give": 2}},
    {"tick": 3, "action": {"op": "supply", "ally": 0, "give": 2}},
    {"tick": 3, "action": {"op": "use", "aim": [2, -1]}},
    {"tick": 3, "action": {"op": "primary", "aim": [2, -1], "target": 1}},
    {"tick": 3, "action": {"give": 0, "ally": 1, "choose": 0}},
    {"tick": 3, "action": {"socket": 0}},
    {"tick": 3, "action": {"choose": 2, "socket": 1}},
]:
    assert not orders.is_valid(payload), payload
assert counts["order"] and counts["observation"] and counts["final"]
print(dict(counts), len(kinds), "different machines", sorted(set(range(52)) - kinds), "not sampled")
