"""Deterministic single-seat pilots for the public JSON protocol.

Reactive tracks the nearest threat. Solo plans routes, movement and commitments.
Crew also negotiates exchanges, watches partners and uses signals. The three
share the mechanics below. No session, random seed or other seat's commands are
available here.
"""

from math import dist, hypot

from combat import Combat
from geometry import (
    direction,
    draw_chain,
    impact,
    inside,
    pulse_dates,
    rotating_lanes,
    sheltered,
    unit,
)
from loadout import Provisioning
from logistics import assisting, call_station, refit
from routes import Recovery, decide_site, round_hull

WEAK = (1, 2, 0, 1, 2, 0)


class Pilot(Combat, Provisioning):
    """One independent controller. Start at decide(), then follow act()."""

    def __init__(self, slot, info, style="crew"):
        self.slot = slot
        self.style = style
        # The two intermediate policies cross travel coordination with
        # combat support. All four use the same individual defence model.
        self.formation = style in ("crew", "formation")
        self.crew = style in ("crew", "assist")
        self.reactive = style == "reactive"
        self.profile = info["profile"]
        self.window = info["closing_ticks"] / 30
        self.exiting = False
        self.boss = info["boss"]
        self.weakness = info.get("weakness", WEAK[self.boss])
        self.kit = info["kits"][slot]
        self.sites = info["sites"]
        self.stations = [s for s in self.sites if s["kind"] == "station"]
        self.heights = info["site_heights"]
        self.rails = [s for s in self.sites if s["kind"] == "rail"]
        self.recovery = Recovery(info)
        self.obstacles = info["obstacles"]
        # A service point can sit on a bridge above the valley floor.
        # Project only once, using the same survey available to every pilot.
        self.decks = {}
        self.path = None
        for ax, az, bx, bz, _ in info.get("causeways", []):
            ux, uz = bx - ax, bz - az
            for s in self.sites:
                if s["kind"] not in ("station", "cache", "rail"):
                    continue
                x, z = s["pos"]
                t = ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz)
                if 0 < t < 1 and hypot(x - ax - t * ux, z - az - t * uz) < 5.2:
                    self.decks[tuple(s["pos"])] = ((ax, az), (bx, bz), self.heights[s["id"]])
        self.goal = self.stage = None
        self.last_ping = self.last_gift = self.last_supply = -300
        self.delivery = None
        self.station_wait = (-1, -90)

    def decide(self, w):
        self.w = w
        self.team = w["team"]
        self.p = p = self.team[self.slot]
        self.pos = p["pos"]
        self.cls = p["class"]
        self.tick = w["tick"]
        self.day = w["stage"].startswith("day")
        self.live = [q for q in self.team if q["hp"]]
        if w["stage"] != self.stage:
            self.stage = w["stage"]
            self.path = None
            self.exiting = False
            self.goal = None
            self.setbacks = []
            self.disabled = False
        if not p["hp"]:
            if self.day and not self.disabled and not self.reactive:
                self.setbacks.append((self.tick + 3600, tuple(self.pos)))
                self.goal = self.path = None
                self.disabled = True
            answer = self.ping("help", self.pos)
            if (
                self.day
                and p["down"] > 30
                and not p["travel"]
                and self.live
                and not assisting(self.team, self.slot)
            ):
                others = [q for q in self.live if q["kits"] and not q["travel"]]
                nearest = min(others or self.live, key=lambda q: dist(self.pos, q["pos"]))
                stop = w["storm"]["center"]
                # Meet a donor. When the time to reach them exceeds the
                # light left, cut straight to the night site instead.
                aim = nearest["pos"]
                if (
                    w["storm"]["closing"]
                    and dist(self.pos, aim) > 30
                    and dist(self.pos, stop) + 15 < dist(self.pos, aim)
                ):
                    aim = stop
                if dist(self.pos, aim) > 3.35:
                    answer["move"] = self.steer(aim)
            return answer
        self.disabled = False
        if self.setbacks and self.setbacks[0][0] <= self.tick:
            self.setbacks.pop(0)
        self.storm = w["storm"]
        self.center = self.storm["center"]
        self.flee = self.retreat()
        self.hazards = []
        for h in w["hazards"]:
            if h["end"] < self.tick:
                continue
            if "front" in h and pulse_dates(h, self.pos)[1] <= self.tick:
                continue
            if "sweep" in h and not self.reactive:
                self.hazards.extend(rotating_lanes(h, self.tick))
            else:
                self.hazards.append(h)
        if self.crew:
            self.hazards = [
                h for h in self.hazards if not sheltered(h, self.slot, self.team, self.tick)
            ]
        self.ground = self.grounding() if self.crew else None
        if self.ground is not None:
            self.hazards = [h for h in self.hazards if h.get("bound") != self.ground]
        self.chain = (
            next(
                (
                    h
                    for h in self.hazards
                    if "haul" in h and self.tick < h["haul"][2] and self.slot in h["haul"][:2]
                ),
                None,
            )
            if self.crew
            else None
        )
        if self.chain is not None:
            self.hazards.remove(self.chain)
        self.relay = self.backfeed() if self.stage == "final" and not self.reactive else None
        if self.relay is not None:
            self.hazards.remove(self.relay)
        self.danger = [h for h in self.hazards if inside(h, self.pos)]
        self.next = min((impact(h, self.pos, self.tick) for h in self.danger), default=10000)
        self.close = min(
            w["enemies"], key=lambda e: dist(self.pos, e["pos"]) - e["radius"], default=None
        )
        self.cargo = self.intercept()
        self.focus = self.cargo or self.priority()
        if self.focus and "contact" in self.focus:
            # The fallen airship has a long asymmetric hull. Measure
            # weapon reach from the nearest piece of armour for this seat.
            self.focus = {**self.focus, "pos": self.focus["contact"][self.slot], "radius": 0}
        action = self.act()
        if self.cargo and not action.get("ping"):
            action.update(self.ping("route", self.cargo["pos"]))
        if p["offer"] is not None:
            self.shopping(action)
        elif self.crew and not p["gift_cd"] and "ally" not in action:
            self.share(action)
        return action

    def ping(self, kind, pos):
        if (self.crew or self.formation) and self.tick - self.last_ping > 154:
            self.last_ping = self.tick
            return {"ping": {"kind": kind, "pos": pos}}
        return {}

    def clearance(self, pos, seconds):
        """Signed margin from the announced storm front at a travel time."""
        left = max(0, self.storm["remaining"] / 30 - seconds)
        start = 110 if self.profile == "fixture" else 1220
        radius = 45 + (start - 45) * min(1, left / self.window) ** 2
        return radius - dist(pos, self.center)

    def retreat(self):
        if not self.day:
            return False
        if self.exiting:
            return True
        d = dist(self.pos, self.center)
        left = self.storm["remaining"] / 30
        margin = 25 if self.formation else 16
        # The early front can briefly travel faster than a sprint. Check
        # our position en route even if arrival would be before nightfall.
        hurry = left < d / 8.6 + margin or self.storm["closing"] and self.storm["radius"] < d + 60
        if self.storm["closing"] and d > 130 and not hurry:
            for ahead in (6, 15, 27, 40):
                f = min(1.0, 8.45 * ahead / d)
                point = tuple(x + (y - x) * f for x, y in zip(self.pos, self.center))
                if self.clearance(point, ahead) < (90 if self.formation else 64):
                    hurry = True
                    break
        self.exiting = hurry and self.storm["closing"]
        return hurry

    def ready(self, key):
        cost = self.p["cost"][key]
        return not self.p["busy"] and not self.p["cd"][key] and self.p["energy"] >= cost

    def intercept(self):
        """Assess a public relief transmission without leaving a partner behind."""
        if not self.day or not self.storm["closing"]:
            return
        if dist(self.pos, self.center) > 67:
            return
        if self.p["hp"] < 39 and not self.p["kits"]:
            return
        # The carts are towed even during a stagger. Estimate time on target
        # after the approach. Use the existing weapons and movement actions.
        candidates = []
        for e in self.w["enemies"]:
            if not e.get("tow"):
                continue
            distance = dist(self.pos, e["pos"]) - e["radius"]
            time = (e["tow"][1] - self.tick) / 30
            approach = max(0.0, distance - self.kit[0]["reach"]) / 8
            if time < approach + 0.35:
                continue
            if not self.reactive:
                power = sum(47 for q in self.live if dist(q["pos"], e["pos"]) < 50)
                if (time - approach) * max(40, power) * 1.75 < e["hp"]:
                    continue
            candidates.append((time, e["id"], e))
        if candidates:
            return min(candidates)[-1]

    def steer(self, goal):
        u, v = direction(self.pos, goal)
        if self.stage == "final":
            return (u, v)
        via = self.recovery.waypoint(self.pos, goal, self.tick)
        if via:
            return direction(self.pos, via)
        for x, z, r in self.obstacles:
            dx, dz = x - self.pos[0], z - self.pos[1]
            side = u * dz - v * dx
            along = u * dx + v * dz
            if 0 < along < r + 8 and abs(side) < r + 1.3:
                sign = -1 if side > 0 else 1
                return unit(-dz * sign, dx * sign)
        return u, v

    def move(self, goal, sprint=True):
        return {"move": self.steer(goal), "sprint": sprint and self.p["energy"] > 37}

    def approach(self, goal):
        """Use a deck entrance when the destination is on the upper level."""
        deck = self.decks.get(tuple(goal))
        if deck is None:
            self.path = None
            return goal
        a, b, h = deck
        # Approach the nearer end by total walking cost. Stay committed to
        # that ramp until we reach its centre, then walk along the deck.
        if self.path is None or self.path[0] != goal:
            entrance = min((a, b), key=lambda p: dist(self.pos, p) + dist(p, goal))
            self.path = (goal, entrance)
        entrance = self.path[1]
        if entrance is not None:
            if dist(entrance, self.pos) > 2.7:
                return entrance
            self.path = (goal, None)
        if dist(goal, self.pos) < 5 and self.p["height"] < h - 4:
            self.path = None
        return goal

    def navigate(self, goal):
        if not self.reactive and dist(self.pos, goal) > 155 and not self.p["busy"]:
            # Use an ordinary public action only when a launch saves real travel.
            def via(s):
                leg = dist(self.pos, s["pos"])
                if self.day and self.storm["closing"]:
                    # A shorter path that first leads away from safety can
                    # cost several kits before the launch even starts.
                    eta = leg / 8.6 + 1.1
                    if (
                        min(
                            self.clearance(s["pos"], eta),
                            self.clearance(s["to"], eta + s["launch_ticks"] / 30),
                        )
                        < 18
                    ):
                        return 1e6
                return leg + dist(s["to"], goal) + (s["launch_ticks"] - 51) * 8.6 / 30

            rail = min(self.rails, key=via, default=None)
            if rail and via(rail) + 57 < dist(self.pos, goal):
                if (
                    dist(self.pos, rail["pos"]) < 4.6
                    and abs(self.heights[rail["id"]] - self.p["height"]) < 3.95
                ):
                    return {"op": "use"}
                goal = rail["pos"]
        return self.move(self.approach(goal))

    def rescue(self):
        """Every pilot can restart a nearby ally. Crew pilots also travel to help."""
        if not self.p["kits"]:
            return
        fallen = [
            q
            for q in self.team
            if not q["hp"] and not q["travel"] and (self.day or q["revives"] < 2)
        ]
        for q in sorted(fallen, key=lambda a: dist(self.pos, a["pos"])):
            d = dist(self.pos, q["pos"])
            if d > 4.25 and not self.crew:
                continue
            if d > (55 if self.day else 89):
                continue
            if assisting(self.team, self.team.index(q)):
                continue
            closest = min(
                (p for p in self.live if p["kits"]), key=lambda p: dist(p["pos"], q["pos"])
            )
            if closest is not self.p:
                continue
            if d < 4.26 and abs(self.p["height"] - q["height"]) > 3.9:
                continue
            if d > 4.25:
                goal = q["pos"]
                if self.focus and "hull" in self.focus:
                    return self.move(round_hull(self.pos, goal, self.focus["hull"]))
                if self.focus:
                    o = self.focus["pos"]
                    dx, dz = direction(self.pos, o)
                    u, v = direction(self.pos, goal)
                    if dx * u + dz * v > 0.51 and dist(self.pos, o) < self.focus["radius"] + 3.0:
                        turn = 1 if dx * v - dz * u >= 0 else -1
                        return {"move": self.avoid((-dz * turn, dx * turn))}
                return self.move(goal)
            duration = 28 if 6 in self.p["gear"] else 49
            if not self.p["busy"] and self.next > duration - 6:
                return {"op": "revive", "ally": self.team.index(q)}

    def act(self):
        p = self.p
        if self.stage == "prepare":
            return self.resupply() or {}
        if self.day and self.flee and not self.cargo and dist(self.pos, self.center) > 12:
            return {**self.navigate(self.center), **self.ping("regroup", self.center)}
        if not self.day and self.stage != "final" and dist(self.pos, self.center) > 42:
            return self.move(self.center)
        cut = self.counterline()
        if cut:
            return cut
        shield = self.cover()
        if shield is not None:
            return shield
        answer = self.defend()
        if answer:
            return answer
        route = self.clear_roll()
        if route:
            return route
        if self.ground is not None:
            point = self.team[self.ground]["pos"]
            if dist(self.pos, point) > 6:
                return self.move(point)
            if (
                self.focus
                and self.ready(0)
                and dist(self.pos, self.focus["pos"]) - self.focus["radius"] < self.kit[0]["reach"]
            ):
                return {"op": "primary", "target": self.focus["id"]}
            return {}
        if self.chain is not None:
            h = self.chain
            source = next((e for e in self.w["enemies"] if e["id"] == h["source"]), None)
            if source:
                step = draw_chain(h, source["pos"], self.slot)
                if step != (0, 0):
                    return {"move": self.avoid(step), "sprint": self.p["energy"] > 37}
                if (
                    self.ready(0)
                    and dist(self.pos, source["pos"]) - source["radius"] < self.kit[0]["reach"]
                ):
                    return {"op": "primary", "target": source["id"]}
                return {}
        if self.relay is not None:
            h = self.relay
            if dist(self.pos, h["a"]) > h["inner"] - 1.0:
                return self.move(h["a"])
            # Fire from the winding if already in range. A late dodge
            # would let the attack pass straight through to the crew.
            action = {}
            if (
                self.focus
                and self.ready(0)
                and dist(self.pos, self.focus["pos"]) - self.focus["radius"] < self.kit[0]["reach"]
            ):
                action = {"op": "primary", "target": self.focus["id"]}
            if h["impact"] - self.tick <= 10:
                action.update(self.ping("burst", self.focus["pos"] if self.focus else self.pos))
            return action
        aid = call_station(self) or self.rescue()
        if aid:
            return aid
        reserve = self.crew and p["kits"] <= 1 and len(self.live) > 1
        if (
            self.ready(6)
            and p["hp"] < p["max_hp"] * (0.34 if reserve else 0.5)
            and p["kits"]
            and self.next > 27
        ):
            return {"op": "repair"}
        handoff = self.resupply()
        if handoff:
            return handoff
        if self.cls == 5 and not p["travel"] and self.ready(1) and self.next > 14:
            recipient = self.link_target()
            if recipient is not None:
                return {"op": "secondary", "ally": recipient}
        port = self.short_lens()
        if port:
            return port
        provision = refit(self)
        if provision is not None:
            return provision
        if self.focus:
            e = self.focus
            d = dist(self.pos, e["pos"]) - e["radius"]
            if self.day and self.avoid_site(e["pos"]) and not self.flee:
                return self.explore()
            if (
                self.cargo
                or (d < 24 or e["aggro"] and d < 45 or not self.day)
                and (not self.flee or d < 16)
            ):
                return self.fight(e, d)
        if self.day and not self.flee:
            if self.crew:
                recipient = self.delivery_target()
                if recipient and dist(self.pos, recipient["pos"]) >= 6.0:
                    return {**self.move(recipient["pos"]), **self.ping("supply", self.pos)}
                help_action = self.assistance()
                if help_action:
                    return help_action
            return self.explore()
        if dist(self.pos, self.center) > 9:
            return self.move(self.center)
        return {}

    def avoid_site(self, pos):
        # A marked site is safe to retry with reinforcements.
        return any(dist(pos, old) < 52 for _, old in self.setbacks) and not any(
            q is not self.p and dist(pos, q["pos"]) < 38 for q in self.live
        )

    def explore(self):
        clear = self.w["cleared"]
        if self.setbacks:
            unsafe = [
                s["id"]
                for s in self.sites
                if s["kind"] in ("patrol", "camp", "field") and self.avoid_site(s["pos"])
            ]
            clear = clear + unsafe
        if self.goal is None or self.goal["id"] in clear:
            self.goal = None
            if self.formation:
                for q in self.live:
                    if q is self.p or not q["signal"]:
                        continue
                    ping = q["signal"][0]
                    if ping["kind"] == "route":
                        self.goal = next(
                            (
                                s
                                for s in self.sites
                                if s["id"] not in clear
                                and s["kind"] != "rail"
                                and dist(s["pos"], ping["pos"]) < 3.0
                            ),
                            None,
                        )
                        if self.goal:
                            break
            if not self.goal:
                if self.reactive:
                    choices = (
                        s for s in self.sites if s["id"] not in clear and s["kind"] != "rail"
                    )
                    self.goal = min(choices, key=lambda s: dist(self.pos, s["pos"]), default=None)
                else:
                    self.goal = decide_site(
                        self.sites,
                        clear,
                        self.live if self.formation else [self.p],
                        self.center,
                        self.weakness,
                        self.value,
                        closing=self.storm["closing"],
                        clearance=self.clearance,
                    )
        if not self.goal:
            # Leave landing room instead of pushing towards a point under
            # another machine after the last site has already been claimed.
            return self.move(self.center) if dist(self.pos, self.center) > 8 else {}
        pos = self.goal["pos"]
        if (
            dist(self.pos, pos) < 4
            and abs(self.heights[self.goal["id"]] - self.p["height"]) < 3.95
            and self.goal["kind"] in ("station", "cache")
        ):
            # A single discharge can refill all three pilots. Give those
            # close behind a few seconds to reach its 18 m service area.
            if self.formation and self.goal["kind"] == "station":
                n = self.goal["id"]
                if self.station_wait[0] != n:
                    self.station_wait = (n, self.tick + 90)
                if self.station_wait[1] > self.tick and self.clearance(pos, 5) > 12:
                    for q in self.live:
                        if q is self.p or q["travel"]:
                            continue
                        if q["kits"] > 2 and q["hp"] >= q["max_hp"] * 0.75:
                            continue
                        if 18 < dist(pos, q["pos"]) < 41:
                            return self.ping("route", pos)
            return {} if self.p["busy"] else {"op": "use"}
        return {**self.navigate(pos), **self.ping("route", pos)}
