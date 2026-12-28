"""Read a seat's observations from stdin. Propose one change per low-integrity spell.

This is a replay exercise, not a standalone player. In a live policy, return the
repair action when appropriate and let your usual planner decide all other turns.
"""

import json
import sys


def can_repair(me):
    if not me["hp"] or me["busy"] or me["stagger"] or me["travel"] is not None:
        return False
    return me["kits"] > 0 and not me["cd"][6] and me["energy"] >= me["cost"][6]


def propose(messages, threshold=0.3):
    considered = False
    for message in messages:
        world = message["world"]
        me = world["team"][message["slot"]]
        if not me["hp"] or me["hp"] > threshold * me["max_hp"]:
            considered = False
        elif not considered and can_repair(me):
            yield {"tick": world["tick"], "action": {"op": "repair"}}
            considered = True


if __name__ == "__main__":
    for order in propose(map(json.loads, sys.stdin)):
        print(json.dumps(order))
