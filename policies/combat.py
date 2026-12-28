"""Tactical methods of Pilot. All state comes from this seat’s latest observation."""

from math import atan2, cos, dist, hypot, pi, sin

from geometry import direction, impact, inside, keep_room, unit

OPS = ("primary", "secondary", "skill", "ultimate", "dodge", "jump", "repair")
STEPS = [
    (1, 0),
    (-1, 0),
    (0, 1),
    (0, -1),
    (0.707, 0.707),
    (-0.707, 0.707),
    (0.707, -0.707),
    (-0.707, -0.707),
]


class Combat:
    def shutter_turn(self, e):
        """Move into the nearest gap between sectors powered by escorts."""
        mask = e.get("vanes")
        if not mask:
            return 0
        x, z = self.pos
        i = round(atan2(z - e["pos"][1], x - e["pos"][0]) * 6 / pi) % 12
        if not mask & (1 << i):
            return 0
        # Choose opposite sides on a tie so two pilots can peel off.
        for delta in range(1, 7):
            for side in (-1, 1) if self.slot == 1 else (1, -1):
                if not mask & (1 << ((i - side * delta) % 12)):
                    return side
        return 0

    def priority(self):
        if self.reactive:
            return self.close

        def rank(e):
            d = dist(e["pos"], self.pos) - e["radius"]
            value = d + e["hp"] / max(e["max_hp"], 1) * 4
            if e["aggro"]:
                value -= 12
            if not e["clear"][self.slot]:
                value += 19
            if e["kind"] in (5, 11):
                value -= 11
            if self.shutter_turn(e):
                value += 12
            if e["kind"] == 51:
                # Finish the return before two live posts can crossfire.
                # A long detour for a melee chassis gives up openings.
                if not e["change"] and d < (12 if self.cls < 2 else 26):
                    value -= 23
                    if self.crew and d < self.kit[0]["reach"] + 2:
                        value -= 12
                if e["change"]:
                    value += 10
            if e["kind"] == 46:
                # A severed line stops the rolling vault before release.
                # Prioritise the post when a nearby pilot is caught.
                value -= 8
                if self.crew and any(q.get("tether") for q in self.live):
                    value -= 20
            if self.crew:
                if 38 <= e["kind"] <= 46:
                    value -= 35
                if e["mark"] or e["break_left"]:
                    value -= 7
                if e["change"]:
                    value += 15
                if 38 <= e["kind"] <= 46 and e["id"] % 3 == self.slot:
                    value -= 9
            return value

        return min(self.w["enemies"], key=rank, default=None)

    def avoid(self, ideal):
        if not self.hazards:
            return ideal
        urgent = [h for h in self.hazards if h["impact"] <= self.tick + 24 and "front" not in h]
        if not urgent:
            return ideal

        def quality(v):
            future = (self.pos[0] + v[0] * 4.6, self.pos[1] + v[1] * 4.6)
            risk = sum(h["damage"] for h in urgent if inside(h, future))
            if self.storm["closing"] and dist(future, self.center) > self.storm["radius"] - 1:
                risk += 36
            if self.stage == "final" and hypot(*future) > 51:
                risk += 9
            return v[0] * ideal[0] + v[1] * ideal[1] - risk

        return max([ideal, *STEPS], key=quality)

    def short_lens(self):
        """Flank to interrupt the exposed sector. This works for all six
        chassis. A late hit cannot cancel a shot already in flight."""
        if self.stage != "final" or self.boss != 2 or self.reactive:
            return
        lens = next((h for h in self.hazards if h["pattern"] == "lens"), None)
        if not lens or not self.focus or lens["source"] != self.focus["id"]:
            return
        x, z = self.focus["pos"]
        dx, dz = self.pos[0] - x, self.pos[1] - z
        angle = lens["port"] * pi / 6
        # Signed offset to the axis of the open 30 degree contact.
        side = dx * sin(angle) - dz * cos(angle)
        offset = atan2(side, dx * cos(angle) + dz * sin(angle))
        distance = hypot(dx, dz)
        reach = self.focus["radius"] + self.kit[0]["reach"] - 0.7
        left = lens["impact"] - self.tick
        wind = self.kit[0]["wind"]
        if left < wind:
            return
        if abs(offset) < 0.24 and distance <= reach:
            if self.tick + wind < lens["start"] + 9:
                return {}
            if self.ready(0) and self.next >= wind:
                return {"op": "primary", "target": self.focus["id"]}
            return None
        # Ignore unreachable opportunities and let the usual defence
        # handle those. Steering across the hub cannot cross its hull.
        travel = max(0.0, distance - reach) + min(distance, reach) * max(0.0, abs(offset) - 0.2)
        sprint = self.p["energy"] > self.p["cost"][4] + 18
        if travel > (left - wind) * (0.42 if sprint else 0.245):
            return
        desire = min(distance, reach)
        goal = (x + cos(angle) * desire, z + sin(angle) * desire)
        step = direction(self.pos, goal)
        if abs(offset) > 0.7 and distance < self.focus["radius"] + 3:
            step = unit(-dz, dx) if offset > 0 else unit(dz, -dx)
        return {"move": self.avoid(step), "sprint": sprint}

    def clear_roll(self):
        """The heavy track and the landing footprint are separate contacts.
        A short escape across the track leaves energy for a fresh attack."""
        if self.reactive or self.stage != "final" or self.boss != 5 or self.p.get("tether"):
            return
        lane = next(
            (
                h
                for h in self.hazards
                if h["shape"] == "line"
                and h["pattern"] == "tension"
                and h["radius"] > 5
                and -15 <= h["impact"] - self.tick <= 48
            ),
            None,
        )
        if lane is None:
            return
        u, v = direction(lane["a"], lane["b"])
        # Seek either side of the shaft, detouring towards the centre if
        # the nearest exit would run through the wall or the chassis.
        vx = self.pos[0] - lane["a"][0]
        vz = self.pos[1] - lane["a"][1]
        if not inside(lane, self.pos, 1) and dist(self.pos, lane["b"]) > 15.3:
            return

        def escape(step):
            x, z = step
            for j in (2, 5, 8, 11, 14, 17):
                future = (self.pos[0] + x * j, self.pos[1] + z * j)
                if hypot(*future) > 50.9 or hypot(vx + x * j, vz + z * j) < 8.9:
                    return -30
                if not inside(lane, future, 1.1) and dist(future, lane["b"]) > 15.1:
                    return -j - 0.17 * dist(future, lane["b"])
            return -27

        candidates = [(-v, u), (v, -u), *STEPS]
        step = max(candidates, key=escape)
        if escape(step) > -27:
            return {"move": step, "sprint": self.p["energy"] > self.p["cost"][4] + 15}

    def counterline(self):
        """Once the winding locks, a blade or shield facing the drum can
        save both pilots at once. Avoid starting a swing into a floor wave."""
        if self.cls > 1 or self.reactive or self.stage != "final" or self.p["busy"]:
            return None
        for h in self.danger:
            if h.get("pattern") != "tripline" or not inside(h, self.pos, -0.32):
                continue
            dt = h["impact"] - self.tick
            if not 1 <= dt <= 19:
                continue
            if any(
                impact(q, self.pos, self.tick) < 10 and q["pattern"] != "tripline"
                for q in self.danger
            ):
                continue
            if self.cls == 0 and self.ready(1) and dt <= 11:
                return {"op": "secondary", "aim": h["a"]}
            if self.ready(0) and self.kit[0]["wind"] <= dt:
                return {"op": "primary", "aim": h["a"]}
        return None

    def cover(self):
        """Step across a direct line before bracing. The protected pilot
        can finish a charge or a restart while our own weapon is committed.
        Do not chase an ally who already has room to leave the ray.
        """
        if self.cls != 0 or not self.crew:
            return
        if self.p["guard"] and any(h.get("screen", [-1])[0] == self.slot for h in self.hazards):
            return {}
        if not self.ready(1) or self.p["hp"] <= 26:
            return
        for h in sorted(self.hazards, key=lambda h: h["impact"]):
            remaining = h["impact"] - self.tick
            if not h.get("beam") or "screen" in h or not 1 <= remaining <= 28:
                continue
            a, b = h["a"], h["b"]
            dx, dz = direction(a, b)
            along = (self.pos[0] - a[0]) * dx + (self.pos[1] - a[1]) * dz
            if along < 2 or along > dist(a, b) - 2:
                continue
            point = a[0] + along * dx, a[1] + along * dz
            gap = dist(point, self.pos)
            if gap > min(6.0, remaining * 0.27 + 0.6):
                continue
            for q in self.live:
                if q is self.p or not inside(h, q["pos"], 0.25) or q["invuln"] > remaining:
                    continue
                if abs(q["height"] - self.p["height"]) > 3.75:
                    continue
                if (q["pos"][0] - point[0]) * dx + (q["pos"][1] - point[1]) * dz < 2:
                    continue
                if gap > 0.74 and remaining >= 4:
                    return self.move(point, False)
                if gap < min(h["radius"], 2.35):
                    if remaining > 12 and self.next > 12:
                        return {}
                    return {"op": "secondary", "aim": a}
        return None

    def defend(self):
        """Use cheap lift against a low front even with a later annulus.

        The jump clears the surface on ticks 2 through 20. Only nearby hits
        in the same short interval force an immediate choice of dash over
        lift. Continue steering in the air to avoid the next pass.
        """
        if self.p["busy"] or not -4 <= self.next <= 7:
            return
        floor_threat = any(
            h["shape"] in ("low", "pool") and impact(h, self.pos, self.tick) <= 8
            for h in self.danger
        )
        if self.cls == 0 and self.ready(1) and self.focus and self.next >= 2 and not floor_threat:
            return {"op": "secondary", "target": self.focus["id"]}
        isolated = all(
            h["shape"] in ("low", "pool")
            or (not self.reactive and impact(h, self.pos, self.tick) > 10)
            for h in self.danger
        )
        preferred = (0, 1)
        if self.stage == "final" and self.focus:
            x, z = direction(self.pos, self.focus["pos"])
            preferred = keep_room(self.pos, (x, z), (-z, x), self.slot)
        if self.ready(5) and self.next >= (3 if self.reactive else 2) and isolated:
            return {"op": "jump", "move": self.avoid(preferred)}
        if self.ready(4):
            # A Duelist can brake into the last five ticks of a strike.
            # Keep the option to evade on the next decision boundary.
            if self.cls == 1 and not self.reactive and self.next > 5:
                return {"move": self.avoid(preferred)}
            return {"op": "dodge", "move": self.avoid(preferred)}

    def backfeed(self):
        """A wreck can absorb a shot for everyone. Even a lone pilot can
        hold position. A cooperating pilot can also run over to intercept.
        Recheck each frame as partners move or take other commitments.
        """
        if self.ground is not None:
            return
        for h in self.hazards:
            if h.get("pattern") != "backfeed":
                continue
            left = h["impact"] - self.tick
            if left <= 0:
                continue

            def approach(q):
                d = dist(q["pos"], h["a"])
                if q["stagger"] > left or q["invuln"] > left or q["lift"] > 0.6 and left < 10:
                    return 1000
                # 0.25 m per tick with energy in reserve. Be conservative
                # under commitment or if a pad is about to be struck.
                if d <= h["inner"] - 0.32:
                    return d
                return d + q["busy"] * 0.23

            reach = approach(self.p)
            if reach <= h["inner"] - 0.32:
                return h
            if not self.crew or reach > h["inner"] - 0.57 + 0.25 * left:
                continue
            if min(self.live, key=approach) is not self.p:
                continue
            if not any(
                other is not h
                and other["impact"] < h["impact"] + 5
                and other["end"] >= h["impact"] - 12
                and inside(other, h["a"])
                for other in self.hazards
            ):
                return h

    def grounding(self):
        for h in self.hazards:
            if h["shape"] != "share" or h.get("bound") is None:
                continue
            slot = h["bound"]
            centre = self.team[slot]
            if not centre["hp"] or self.p["hp"] < 43:
                continue
            left = h["impact"] - self.tick
            if slot == self.slot:
                if any(
                    q is not self.p
                    and q["hp"] > 46
                    and dist(self.pos, q["pos"]) < 8 + max(0, left - q["busy"]) * 0.32
                    for q in self.live
                ):
                    return slot
            elif dist(self.pos, centre["pos"]) <= 8 + max(0, left - self.p["busy"]) * 0.36:
                return slot
        return None

    def link_target(self):
        """Reserve the repair beam for real damage. Occupied healers and
        threatened partners can change the choice on the next observation.
        Do not assume a partner will cancel an attack on our behalf."""
        p = self.p

        def close(a, b):
            return (
                not a["travel"]
                and abs(a["height"] - b["height"]) < 3.98
                and dist(a["pos"], b["pos"]) < 17
            )

        def eligible(j, q):
            if not q["hp"] or q["travel"] or not close(p, q):
                return False
            missing = q["max_hp"] - q["hp"]
            if missing < 22:
                return False
            if not self.crew:
                return True
            urgent = q["hp"] < q["max_hp"] * 0.42
            linking = 0
            others = []
            for seat, r in enumerate(self.team):
                if seat == self.slot or not r["hp"] or r["class"] != 5 or not close(r, q):
                    continue
                other = r["cast"]
                if other and other["elapsed"] < other["wind"]:
                    if other["op"] == "secondary" and other["ally"] == j:
                        linking += 26
                    if other["op"] == "ultimate":
                        linking += 63
                if not r["busy"] and not r["cd"][1] and r["energy"] >= r["cost"][1]:
                    others.append((r["energy"], -seat))
            # A second beam is only worthwhile for a deep deficit. If
            # simultaneous volunteers tie, the lower slot can go first.
            if missing - linking < 22:
                return False
            if others and not urgent:
                if missing < 40 or max(others) > (p["energy"], -self.slot):
                    return False
            if p["zone"] and dist(q["pos"], p["zone"][0]) < 8 and missing < 36:
                return False
            if not self.day and not urgent and q["hp"] > 0.74 * q["max_hp"] and p["energy"] < 47:
                return False
            return True

        return min(
            (j for j, q in enumerate(self.team) if eligible(j, q)),
            key=lambda j: self.team[j]["hp"] / self.team[j]["max_hp"],
            default=None,
        )

    def fight(self, e, d):
        toward = direction(self.pos, e["pos"])
        if self.cargo and d > self.kit[0]["reach"] + 3:
            return self.move(e["pos"])
        if not e["clear"][self.slot]:
            if d < 2:
                return {"move": (-toward[1], toward[0])}
            return self.move(e["pos"])
        wanted = [2.1, 2.1, 18.0, 15.0, 11.0, 10.0][self.cls]
        if d > wanted + 1:
            move = self.steer(e["pos"])
        elif d < wanted - 2:
            move = (-toward[0], -toward[1])
        else:
            turn = 0.6
            # Rotate toward exposed plating when another chassis holds focus.
            if self.crew and self.slot != e["focus"] and e["kind"] >= 12:
                cross = toward[0] * e["face"][1] - toward[1] * e["face"][0]
                turn = -0.83 if cross > 0 else 0.83
            move = (-toward[1] * turn, toward[0] * turn)
        if not self.reactive and d < wanted + 4 and (side := self.shutter_turn(e)):
            move = (-toward[1] * side, toward[0] * side)
        # Place the injector while there is still time for a shot, then
        # stay in its inner winding unless the group needs all six pulses.
        # Firing low-energy bolts every cycle would keep the tool ready
        # but unaffordable for most of a long fight.
        if self.cls == 5 and not self.reactive and d < 13.5:
            bank = self.p["zone"]
            if bank and bank[1] > self.tick + 38 and dist(self.pos, bank[0]) < 8:
                hurting = any(
                    p["hp"] < p["max_hp"] * 0.52 and dist(p["pos"], bank[0]) < 9 for p in self.live
                )
                if hurting:
                    if dist(self.pos, bank[0]) < 5.31:
                        move = (
                            direction(bank[0], self.pos)
                            if self.pos != bank[0]
                            else (-toward[1], toward[0])
                        )
                elif self.next > 15:
                    move = direction(self.pos, bank[0]) if dist(self.pos, bank[0]) > 2.6 else (0, 0)
        if self.stage == "final" and d <= wanted + 1:
            move = keep_room(self.pos, toward, move, self.slot)
        if not self.reactive:
            move = self.avoid(move)
        action = {"move": move}
        if self.p["busy"] or e["change"]:
            return action
        if self.next <= 9 and not self.reactive:
            return action
        if self.crew and self.cls == 4 and not any(e["state"]):
            keys = [0]
        elif self.cls == 0:
            keys = [3, 2, 0]
        elif self.cls == 5:
            keys = [2, 0]
            hurt = any(p["hp"] < p["max_hp"] * 0.68 for p in self.live)
            # If a nearby second repair unit has an ultimate in reserve,
            # one unit can commit its pulse to a break or a pressure race.
            spare = self.crew and any(
                q is not self.p
                and q["class"] == 5
                and q["cd"][3] <= 180
                and dist(self.pos, q["pos"]) < 24
                and (q["cd"][3] or self.team.index(q) > self.slot)
                for q in self.live
            )
            if hurt or spare or e["break_left"] > 26 and not self.reactive:
                keys.insert(0, 3)
        elif self.cls == 1 and e["break_left"] > 14 and not self.reactive:
            keys = [3, 1, 2, 0]
        else:
            keys = [3, 2, 1, 0]
        for key in keys:
            spec = self.kit[key]
            if not self.ready(key) or d > spec["reach"] - 0.45:
                continue
            if key == 3 and (e["max_hp"] < 320 or self.cargo and self.storm["remaining"] < 570):
                continue
            if (
                key == 3
                and self.crew
                and 20 <= e["kind"] < 38
                and 0 < e["stability"] < e["max_stability"] * 0.24
                and not e["vulnerable"]
            ):
                continue
            if not self.reactive:
                # Commands start on three-tick boundaries. Budget enough
                # time for a full commitment plus the next evasive action.
                wind = spec["wind"]
                if key == 1 and 8 in self.p["gear"]:
                    wind = max(1, wind * 2 // 3)
                occupied = wind + spec["active"] + spec["recovery"]
                if self.next < ((occupied + 2) // 3) * 3 + 2:
                    continue
                # Explore more aggressively while a station can help.
                # For a night or final fight, keep one evasive move.
                reserve = (22 if key else 0) if self.day else self.p["cost"][4]
                # When the target cannot respond before recovery, spend
                # some of the reserve. A visible side threat takes priority.
                if e["break_left"] > occupied + 6 and self.next > occupied + 15:
                    reserve = min(reserve, 10)
                if self.cls == 5:
                    if key == 2 and self.next > 34:
                        reserve = min(reserve, 8)
                    if (
                        key == 0
                        and self.p["zone"]
                        and self.p["zone"][1] > self.tick + 38
                        and self.next > 31
                    ):
                        reserve = min(reserve, 8)
                    if key == 0 and d < 13.5 and self.p["cd"][2] <= 24 and not e["break_left"]:
                        return action
                cost = self.p["cost"][key]
                if self.p["energy"] < cost + reserve:
                    continue
            action.update(op=OPS[key], target=e["id"])
            if self.crew and key == 3:
                action.update(self.ping("burst", e["pos"]))
            break
        return action
