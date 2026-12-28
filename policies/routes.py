"""A small escape manoeuvre using only the circles on the public survey.

Straight steering is normally enough. At a pinch point two nearby obstacles
can keep suggesting opposite tangents. Try a bounded local search if we have
walked towards the same destination for three seconds without progress.
"""

from heapq import heappop, heappush
from math import dist, hypot

STEP = 3.2
MOVES = (
    (1, 0, STEP),
    (0, 1, STEP),
    (-1, 0, STEP),
    (0, -1, STEP),
    (1, 1, STEP * 2**0.5),
    (-1, 1, STEP * 2**0.5),
    (1, -1, STEP * 2**0.5),
    (-1, -1, STEP * 2**0.5),
)


def detour(position, goal, obstacles, extent=480):
    """Look for a short path with a clear exit lane, starting at the pilot."""
    origin = dist(position, goal)
    if origin < 4:
        return []
    circles = [
        (x, z, r + 1.75)
        for x, z, r in obstacles
        if hypot(x - position[0], z - position[1]) < r + 74
    ]
    if not circles:
        return []

    def point(key):
        return position[0] + key[0] * STEP, position[1] + key[1] * STEP

    def open_step(here, there):
        if max(abs(there[0]), abs(there[1])) > extent - 1:
            return False
        # A pilot already touching a wall may move out of its margin.
        for x, z, r in circles:
            d = hypot(x - there[0], z - there[1])
            if d < r and d <= hypot(x - here[0], z - here[1]) + 0.04:
                return False
        return True

    def lane(p, d):
        if d < 2.25:
            return True
        u, v = (goal[0] - p[0]) / d, (goal[1] - p[1]) / d
        for x, z, r in circles:
            dx, dz = x - p[0], z - p[1]
            if 0 < dx * u + dz * v < min(23, d) and abs(dx * v - dz * u) < r + 0.6:
                return False
        return True

    # Search only the obstacle cluster, not the whole map. Heap ties use
    # the fixed lattice coordinates, independent of container hash seeds.
    start = (0, 0)
    frontier = [(origin, 0.0, start)]
    cost = {start: 0.0}
    parent = {}
    for _ in range(240):
        if not frontier:
            break
        _, g, current = heappop(frontier)
        if g > cost[current]:
            continue
        pos = point(current)
        d = dist(pos, goal)
        if current != start and (d < 2.25 or g >= 8 and lane(pos, d)):
            path = []
            while current != start:
                path.append(point(current))
                current = parent[current]
            return path[::-1]
        for dx, dz, step in MOVES:
            key = (current[0] + dx, current[1] + dz)
            trial = g + step
            if trial >= cost.get(key, 55):
                continue
            following = point(key)
            if not open_step(pos, following):
                continue
            parent[key] = current
            cost[key] = trial
            heappush(frontier, (trial + 1.15 * dist(following, goal), trial, key))
    return []


class Recovery:
    def __init__(self, survey):
        self.obstacles = survey["obstacles"]
        self.extent = survey.get("extent", 480)
        self.goal = None
        self.last = -100
        self.waypoints = []

    def waypoint(self, pos, goal, tick):
        gap = tick - self.last
        self.last = tick
        if gap > 18 or gap < 0 or self.goal is None or dist(self.goal, goal) > 3:
            self.goal = tuple(goal)
            self.waypoints = []
            self.origin = tuple(pos)
            self.began = tick
        if tick - self.began >= 90:
            if dist(self.origin, pos) < 5.5 and dist(pos, goal) >= 4:
                self.waypoints = detour(pos, goal, self.obstacles, self.extent)
            self.origin = tuple(pos)
            self.began = tick
        while self.waypoints and dist(pos, self.waypoints[0]) < 1.12:
            self.waypoints.pop(0)
        return self.waypoints[0] if self.waypoints else None


def decide_site(sites, cleared, travellers, center, weakness, value, *, closing, clearance):
    """Estimate travel and preparation value in metres of detour.

    Travellers are public readouts. A solo player supplies only its own.
    Regrouping, tactical movement and use of the launch rails happen later.
    """
    available = [s for s in sites if s["kind"] != "rail" and s["id"] not in cleared]
    if not available:
        return None
    missing = sum(weakness not in p["gear"] for p in travellers)
    low = min(p["kits"] for p in travellers)
    wounded = min(p["hp"] / p["max_hp"] for p in travellers)
    # Minimise distance for a group travelling together. A far away
    # player should not drag a pair off course.
    anchor = min(travellers, key=lambda p: sum(dist(p["pos"], q["pos"]) for q in travellers))
    here = anchor["pos"]

    def benefit(item):
        gain = 0
        for p in travellers:
            if item in p["gear"]:
                continue
            old = min(value(g, p) for g in p["gear"]) if len(p["gear"]) == 3 else 0
            gain = max(gain, value(item, p) - old)
        return gain

    def cost(s):
        d = dist(here, s["pos"])
        fee = 0.0
        kind = s["kind"]
        if kind == "station":
            fee = (
                -155
                if low == 0 or wounded < 0.32
                else -104
                if low == 1
                else -15
                if low == 2
                else 350
            )
        elif kind == "field":
            links = sum(c.get("grid") == s["id"] for c in available)
            # A live grid costs time and resources. A useful regional
            # mechanism, or a supply of kits, can still justify that fight.
            fee = 43.0 + 21 * links - (20 if low <= 1 else 0)
            if s.get("salvage") is not None:
                fee -= 3.7 * benefit(s["salvage"])
        elif kind == "camp":
            fee = -25.0 + (13 if s.get("grid") is not None and s["grid"] not in cleared else 0)
        elif kind == "cache" and s.get("stock") is not None:
            fee = -3.1 * benefit(s["stock"])
        if kind in ("camp", "field") and s["affinity"] == weakness and missing:
            fee -= 46 + 41 * missing / len(travellers)

        # Prefer a final stop on the way in. The radius is the survey's
        # public forecast. A nearby camp may soon be beyond the front.
        if closing:
            fee += 0.41 * dist(s["pos"], center)
            duration = {"station": 2, "cache": 2, "patrol": 8, "camp": 16, "field": 38}[kind]
            if clearance(s["pos"], d / 8.7 + duration) < 14:
                fee += 1200
        return d + fee

    return min(available, key=cost)


def round_hull(origin, target, hull):
    """Find a rescue route around the debris using only its public outline.

    A straight segment outside the wreck needs no waypoint. Otherwise
    walk in both directions around the rim and keep the cheaper tangent.
    """
    edges = []
    for i, (x, z) in enumerate(hull):
        u, v = hull[(i + 1) % len(hull)]
        length = max(0.01, hypot(u - x, v - z))
        edges.append((x, z, (v - z) / length, (x - u) / length))

    def visible(p, q):
        # Clip a segment against each half plane of the expanded obstacle.
        lo, hi = 0, 1
        for x, z, u, v in edges:
            a = (p[0] - x) * u + (p[1] - z) * v - 0.52
            b = (q[0] - x) * u + (q[1] - z) * v - 0.52
            if min(a, b) >= 0:
                return True
            if a > 0:
                lo = max(lo, a / (a - b))
            if b > 0:
                hi = min(hi, a / (a - b))
            if lo >= hi:
                return True
        return False

    if visible(origin, target):
        return target
    rim = []
    for j, (x, z, u, v) in enumerate(edges):
        a, b = edges[j - 1][2:]
        scale = 1.41 / max(0.54, 1 + a * u + b * v)
        rim.append((x + (u + a) * scale, z + (v + b) * scale))
    best, waypoint = float("inf"), target
    for j, p in enumerate(rim):
        if dist(origin, p) < 0.69 or not visible(origin, p):
            continue
        for sign in (-1, 1):
            total, prev = dist(origin, p), p
            for k in range(len(rim)):
                q = rim[(j + k * sign) % len(rim)]
                total += dist(prev, q)
                if total >= best:
                    break
                if visible(q, target):
                    if total + dist(q, target) < best:
                        best, waypoint = total + dist(q, target), p
                    break
                prev = q
    return waypoint
