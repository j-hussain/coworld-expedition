"""Equipment preferences, consenting swaps, handoffs, calls and repairs for one seat."""

from math import dist


class Provisioning:
    def value(self, item, p):
        """Approximate the marginal value to a particular chassis."""
        cls = p["class"]
        if item == self.weakness:
            return 16
        # A close fighter evades often. A driver who spends energy almost
        # entirely on restoration gets more from a successful break.
        if not self.reactive and cls == 1:
            if item == 3:
                return 14
            if item == 13 and self.crew:
                return 12
            if item == 11:
                return 11
            if item == 5:
                return 7
        if not self.reactive and cls in (2, 4):
            if item == 11:
                return 13
            if item == 3:
                return 12
            if item == 4:
                return 12
            if item == 5:
                return 7
        if not self.reactive and cls == 5:
            if item == 11:
                return 13
            if item == 4:
                return 12
            if item == 10:
                return 6
            if item == 3:
                return 10
        return {
            3: 8 if cls != 0 else 5,
            4: 10,
            5: 11,
            6: 8,
            7: 11 if cls in (4, 5) else 7,
            8: 9 if cls in (2, 3) else 4,
            9: 8,
            10: 9 if cls in (2, 5) else 7,
            11: 6,
            12: 12 if cls in (2, 3) else 8 if cls == 4 else 2,
            13: 12 if cls in (0, 3) else 6,
            14: 12 if cls in (0, 1) else 2,
            15: 12 if cls in (1, 4, 5) else 9,
        }.get(item, 3)

    def request_for_partner(self, item, socket):
        """Spend a few seconds carrying a useful find to a compatible partner.

        Only seek a deal we can afford. A full rack needs a plausible item in
        return, and the other pilot remains free to decline the exchange.
        """
        if not self.crew or item < 11 or self.delivery or self.flee or not self.day:
            return
        p = self.p
        current = self.value(item, p)
        if current >= 12 or item in p["gear"] or p["gift_cd"] > 48:
            return
        retained = [g for k, g in enumerate(p["gear"]) if k != socket]
        cost = self.value(p["gear"][socket], p) if socket is not None else 0
        candidates = []
        for seat, q in enumerate(self.team):
            if seat == self.slot or not q["hp"] or q["travel"] or q.get("trade"):
                continue
            distance = dist(self.pos, q["pos"])
            benefit = self.value(item, q)
            if item in q["gear"] or benefit < 12 or distance > 37:
                continue
            if len(q["gear"]) < 3:
                # A free donation should not cost an important tool.
                if cost > 8:
                    continue
                gain = benefit - cost
            else:
                deals = [
                    benefit - self.value(old, q) + self.value(old, p) - cost
                    for old in q["gear"]
                    if old not in retained
                    and benefit > self.value(old, q)
                    and self.value(old, p) >= cost - 2
                ]
                if not deals:
                    continue
                gain = max(deals)
            if gain > 0:
                candidates.append((gain - distance * 0.046, seat))
        if candidates:
            self.delivery = (item, max(candidates)[1], self.tick + 210)
            return True

    def shopping(self, action):
        p = self.p
        available = [k for k, item in enumerate(p["offer"]) if item not in p["gear"]]
        choice = max(available, key=lambda k: self.value(p["offer"][k], p), default=2)
        slot = None
        if len(p["gear"]) == 3:
            slot = min(range(3), key=lambda k: self.value(p["gear"][k], p))
            if choice != 2 and self.value(p["gear"][slot], p) >= self.value(p["offer"][choice], p):
                choice = 2
        # A unique tool is occasionally worth carrying for somebody else.
        if (
            1 in available
            and choice != 1
            and (choice == 2 or self.value(p["offer"][choice], p) < 12)
        ):
            if self.request_for_partner(p["offer"][1], slot):
                choice = 1
        if choice != 2 and slot is not None:
            action["socket"] = slot
        action["choose"] = choice

    def delivery_target(self):
        if self.delivery is None:
            return
        item, j, until = self.delivery
        q = self.team[j]
        if (
            item not in self.p["gear"]
            or item in q["gear"]
            or not q["hp"]
            or self.tick > until
            or self.flee
            or q["travel"]
            or not self.day
            or dist(self.pos, q["pos"]) > 47
        ):
            self.delivery = None
            return
        return q

    def assistance(self):
        """Prioritise a nearby call for help after local dangers pass."""
        for q in self.live:
            if q is self.p or not q["signal"]:
                continue
            ping, until = q["signal"]
            pos = ping["pos"]
            if until <= self.tick or ping["kind"] not in ("help", "regroup"):
                continue
            if self.storm["closing"] and self.clearance(pos, 9) < 10:
                continue
            if 8 < dist(pos, self.pos) < 110 and dist(pos, q["pos"]) < 38:
                return self.move(pos)
        return None

    def share(self, action):
        if not self.p["gear"] or self.p["travel"]:
            return
        trade = self.p.get("trade")
        if trade:
            j = trade["from"]
            other = self.team[j]
            # Offer our least useful compatible module in return.
            for k, item in sorted(
                enumerate(self.p["gear"]), key=lambda pair: self.value(pair[1], self.p)
            ):
                if item in other["gear"]:
                    continue
                if self.value(trade["item"], self.p) > self.value(item, self.p):
                    action.update(give=k, ally=j)
                    self.last_gift = self.tick
                    return
        partner = self.delivery_target()
        if partner is not None:
            if (
                dist(self.pos, partner["pos"]) < 8.8
                and not partner.get("trade")
                and abs(self.p["height"] - partner["height"]) < 3.95
            ):
                item, j, _ = self.delivery
                action.update(ally=j, give=self.p["gear"].index(item))
                self.delivery = None
                self.last_gift = self.tick
            return
        if self.tick - self.last_gift < 330 or self.next < 28:
            return
        for j, q in enumerate(self.team):
            if (
                self.slot == j
                or not q["hp"]
                or q.get("trade")
                or q["travel"]
                or dist(self.pos, q["pos"]) > 8.6
                or abs(q["height"] - self.p["height"]) > 3.9
            ):
                continue
            for k, item in enumerate(self.p["gear"]):
                if item in q["gear"]:
                    continue
                better = self.value(item, q) > self.value(item, self.p)
                if len(q["gear"]) < 3:
                    donate = (
                        better
                        or len(self.p["gear"]) == 3
                        and not q["gear"]
                        and item != self.weakness
                    )
                else:
                    # Propose a swap only if at least one reply would help both.
                    donate = better and any(
                        g not in self.p["gear"]
                        and self.value(item, q) > self.value(g, q)
                        and self.value(g, self.p) > self.value(item, self.p)
                        for g in q["gear"]
                    )
                if donate:
                    action.update(ally=j, give=k)
                    self.last_gift = self.tick
                    return

    def resupply(self):
        """Share reserves during a lull. Observe other donors before committing."""
        p = self.p
        if (
            not self.crew
            or self.next <= 24
            or self.tick - self.last_supply < 85
            or p["busy"]
            or p["travel"]
            or p["gift_cd"]
            or p["kits"] < 2
        ):
            return
        preparing = self.stage == "prepare"
        for j, q in sorted(enumerate(self.team), key=lambda pair: (pair[1]["kits"], pair[1]["hp"])):
            if not q["hp"] or q["travel"] or q is p or q["kits"] + 2 > p["kits"]:
                continue
            if not preparing and q["kits"] and (not self.day or self.focus):
                continue
            # Do not chase a faster teammate or create duplicate offers.
            radius = 8.75 if preparing or q["busy"] > 11 else 5.5
            if any(
                m["cast"] and m["cast"]["op"] == "supply" and m["cast"]["ally"] == j
                for m in self.live
            ):
                continue
            candidates = [
                m
                for m in self.live
                if not (m["travel"] or m["busy"] or m["gift_cd"])
                and abs(m["height"] - q["height"]) < 3.9
                and dist(m["pos"], q["pos"]) < radius
            ]
            best = min(
                candidates, key=lambda m: (-m["kits"], dist(m["pos"], q["pos"])), default=None
            )
            if best is p:
                self.last_supply = self.tick
                return {"op": "supply", "ally": j}
