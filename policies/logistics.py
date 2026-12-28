"""Estimate rescue options using only the shared party and station readouts.

A restart at the wreck costs a kit. A recall gives up a station that might
otherwise refill the whole party. An automatic reboot is sometimes cheaper.
No request reserves a station, so check for other work in progress each turn.
"""

from math import dist


def assisting(team, j):
    return any(
        p["hp"]
        and p["cast"]
        and p["cast"].get("ally") == j
        and p["cast"]["op"] in ("recall", "revive")
        for p in team
    )


def at_station(p, s, heights):
    return dist(p["pos"], s["pos"]) < 4.7 and abs(p["height"] - heights[s["id"]]) < 3.95


def call_station(pilot):
    """Find an urgent rescue, preferring a local restart when safe.

    Any pilot can help at a station in reach. A support policy also
    estimates a short detour, using seat order to resolve a tied ETA.
    """
    if not pilot.day or len(pilot.live) == 3 or pilot.p["travel"]:
        return
    present = pilot.p
    w = pilot.w
    stations = [
        s
        for s in pilot.stations
        if s["id"] not in w["cleared"]
        and not any(
            p["cast"]
            and p["cast"]["op"] in ("use", "recall")
            and p["cast"].get("target") == s["id"]
            for p in pilot.live
        )
    ]
    if not stations:
        return
    best = None
    for j, q in enumerate(pilot.team):
        if q["hp"] or q["travel"] or assisting(pilot.team, j):
            continue
        stuck = q["reboots"] >= 2
        left = (w["limit"] - pilot.tick) / 30
        until_auto = (661 - q["down"]) / 30 if not stuck else left
        urgent = stuck or left < until_auto + 8 or pilot.clearance(q["pos"], 9) < 12
        local = min(
            (dist(p["pos"], q["pos"]) for p in pilot.live if p["kits"] and not p["travel"]),
            default=1e4,
        )
        if local < 13 or not urgent and (local < 44 or not q["gear"] and q["kits"] <= 1):
            continue
        for s in stations:
            target = s["pos"]
            near = at_station(present, s, pilot.heights)
            walk = dist(pilot.pos, target)
            if not near and (not pilot.crew or pilot.flee or walk > (240 if urgent else 93)):
                continue
            eta = max(0.0, walk - 4) / 8.25 + present["busy"] / 30
            if min(left - 2.5, until_auto) <= eta or pilot.clearance(target, eta + 5) < 16:
                continue
            # Spend a kit in preference when someone can get there soon.
            if not urgent and local < walk + 24:
                continue
            if not near:
                if pilot.focus and dist(pilot.focus["pos"], pilot.pos) - pilot.focus["radius"] < 20:
                    continue
                if present["hp"] < 0.34 * present["max_hp"]:
                    continue
            helpers = (p for p in pilot.live if not p["travel"])
            if min(helpers, key=lambda p: dist(p["pos"], target) + p["busy"] * 0.27) is not present:
                continue
            rank = (not urgent, eta, -q["down"], j, s["id"])
            if best is None or rank < best[0]:
                best = (rank, j, s, near)
    if not best:
        return
    _, j, s, near = best
    if not near:
        return pilot.navigate(s["pos"])
    if not present["busy"] and pilot.next > 69:
        return {"op": "recall", "ally": j}


def refit(pilot):
    """Break the feedback loop of returning to a lost fight under-equipped."""
    p = pilot.p
    if (
        pilot.reactive
        or not pilot.day
        or pilot.flee
        or p["travel"]
        or pilot.cargo
        or p["kits"]
        or p["hp"] > 0.56 * p["max_hp"]
    ):
        return
    # Resume the fight if we made it back to company. Otherwise walk a
    # little further for a refill than to repeat an unsupported assault.
    ally = min(
        (q for q in pilot.live if q is not p and not q["travel"]),
        key=lambda q: dist(pilot.pos, q["pos"]),
        default=None,
    )
    distance = dist(pilot.pos, ally["pos"]) if ally else 1e4
    if distance < 26 or p["class"] == 5:
        return
    if p["hp"] > 0.37 * p["max_hp"] and not pilot.setbacks:
        return
    candidates = []
    for s in pilot.stations:
        if s["id"] in pilot.w["cleared"]:
            continue
        walk = dist(pilot.pos, s["pos"])
        if walk > 275 or pilot.clearance(s["pos"], walk / 8.5 + 7) < 16:
            continue
        candidates.append((walk, s["id"], s))
    if candidates:
        walk, _, s = min(candidates)
        if walk <= distance + 114:
            if at_station(p, s, pilot.heights):
                return {} if p["busy"] else {"op": "use"}
            return pilot.navigate(s["pos"])
    if ally and pilot.clearance(ally["pos"], distance / 8.5 + 6) > 15:
        return pilot.navigate(ally["pos"])
