"""Public hazard geometry and timing. All distances are metres, all dates are ticks."""

from math import ceil, dist, floor, hypot


def unit(x, z):
    length = max(hypot(x, z), 0.001)
    return x / length, z / length


def direction(a, b):
    return unit(b[0] - a[0], b[1] - a[1])


def draw_chain(h, centre, seat):
    """Run in opposed arcs until the segment crosses the spindle.

    With a little slack the exact distances can differ. If a partner
    holds still or is disabled, continue circling to compensate.
    """
    a, b = h["a"], h["b"]
    own, far = (a, b) if h["haul"][0] == seat else (b, a)
    x, z = direction(centre, own)
    u, v = direction(centre, far)
    if inside(h, centre, h["inner"] * 0.77 - h["radius"]):
        return (0, 0)
    # Opposite tangent on each end. Use endpoint order to break a tie
    # when both pilots are exactly on the same ray from the spindle.
    cross = x * v - z * u
    turn = (1 if cross < 0 else -1) if abs(cross) > 0.035 else (1 if h["haul"][0] == seat else -1)
    close = max(0, min(1.2, (dist(centre, own) - 11.0) * 0.105))
    return unit(-z * turn - x * close, x * turn - z * close)


def keep_room(pos, target, move, seat):
    """Trade some range for a flank before backing into the final wall."""
    radius = hypot(*pos)
    if radius < 34:
        return move
    x, z = pos[0] / radius, pos[1] / radius
    outward = x * move[0] + z * move[1]
    if outward < -0.45:
        return move
    # Cross behind the threat on the short way back to centre.
    left = target[0] * z - target[1] * x
    if abs(left) < 0.08:
        left = move[0] * z - move[1] * x
        if abs(left) < 0.08:
            left = 1 if seat == 1 else -1
        left = -left
    sign = 1 if left > 0 else -1
    bend = min(1.0, (radius - 34) / 10)
    flank = (-z * sign - 0.59 * x, x * sign - 0.59 * z)
    return unit(move[0] * (1 - bend) + bend * flank[0], move[1] * (1 - bend) + bend * flank[1])


def pulse_dates(h, point):
    """First and last contact at a stationary point, in absolute ticks.

    A front's 'inner' is its half width. The two radii are positions of
    the centre line, so this works for the incoming pass as well.
    """
    start, end = h["front"]
    span = h["end"] - h["impact"]
    sign = 1 if end > start else -1
    offset = (dist(h["a"], point) - start) * sign
    rate = span / max(0.001, abs(end - start))
    lower = ceil((offset - h["inner"]) * rate - 0.00001)
    upper = floor((offset + h["inner"]) * rate + 0.00001)
    return h["impact"] + max(0, lower), h["impact"] + min(span, upper)


def inside(h, point, margin=0.5):
    """Test the whole announced footprint, including a rush's path."""
    x, z = point[0] - h["a"][0], point[1] - h["a"][1]
    length = hypot(x, z)
    r = h["radius"] + margin
    if h["shape"] == "line":
        u = h["b"][0] - h["a"][0]
        v = h["b"][1] - h["a"][1]
        t = max(0, min(1, (x * u + z * v) / max(u * u + v * v, 0.001)))
        return hypot(x - t * u, z - t * v) <= r
    if h["shape"] == "ring":
        return h["inner"] - margin <= length <= r
    if h["shape"] == "fan":
        return length <= r and x * h["b"][0] + z * h["b"][1] >= h["inner"] * length - margin
    return length <= r


def impact(h, pos, tick):
    """Estimate time to contact, accounting for moving and repeating threats."""
    if "front" in h:
        return pulse_dates(h, pos)[0] - tick
    t = h["impact"] - tick
    if h["shape"] == "pool":
        return t if t >= 0 else t % 18
    if h["shape"] == "line" and h["pattern"] in ("rush", "tension", "crossing"):
        length = dist(h["a"], h["b"])
        dx, dz = direction(h["a"], h["b"])
        x, z = pos[0] - h["a"][0], pos[1] - h["a"][1]
        projected = x * dx + z * dz
        chord = max(0, h["radius"] ** 2 - (x * dz - z * dx) ** 2) ** 0.5
        t += max(0, projected - chord) / max(length, 0.01) * (h["end"] - h["impact"])
    return t


def rotating_lanes(h, tick):
    """Sample the announced arc at decision cadence. Local copies only.

    The drive moves along a straight chord but the chain never shortens.
    Keeping the date of each sample lets the same footwork handle a stationary
    beam or a weight that will only cross this bearing later in the swing.
    """
    start, finish = h["sweep"]
    x, z = h["a"]
    length = dist(start, h["a"])
    span = h["end"] - h["impact"]
    dx, dz = finish[0] - start[0], finish[1] - start[1]
    for date in range(max(tick, h["impact"]), h["end"] + 3, 3):
        date = min(date, h["end"])
        f = (date - h["impact"]) / max(1, span)
        u, v = unit(start[0] + dx * f - x, start[1] + dz * f - z)
        yield {**h, "b": (x + length * u, z + length * v), "impact": date}


def sheltered(h, seat, team, tick):
    if "screen" not in h:
        return False
    guard, cross = h["screen"]
    if guard == seat or team[guard]["guard"] <= max(0, h["end"] - tick):
        return False
    p = team[seat]
    if abs(team[guard]["height"] - p["height"]) > 3.75:
        return False
    dx, dz = direction(h["a"], h["b"])
    x, z = p["pos"]
    return (x - cross[0]) * dx + (z - cross[1]) * dz > 2.0
