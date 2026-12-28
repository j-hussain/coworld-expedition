"""The tactical examples depend only on the public observations."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "policies"))
from geometry import draw_chain, impact, inside, keep_room, pulse_dates, rotating_lanes, sheltered
from routes import round_hull
from strategy import Pilot


def chassis(x, z):
    return {
        "pos": [x, z],
        "hp": 100,
        "energy": 70,
        "busy": 0,
        "cd": [0] * 7,
        "invuln": 0,
        "height": 0,
        "gear": [],
        "guard": 0,
    }


class Tactics(unittest.TestCase):
    def setUp(self):
        pilot = self.pilot = Pilot.__new__(Pilot)
        pilot.crew = True
        pilot.stage = "day1"
        pilot.reactive = False
        pilot.slot = 0
        pilot.tick = 150
        pilot.cls = 0
        pilot.p = chassis(0, 0)
        pilot.pos = pilot.p["pos"]
        pilot.team = pilot.live = [pilot.p, chassis(0, 16), chassis(4, -8)]
        pilot.kit = [{"cost": 10} for _ in range(7)]
        pilot.p["cost"] = [10] * 7
        pilot.hazards = pilot.danger = [
            dict(
                a=[0, -20],
                b=[0, 30],
                shape="line",
                beam=True,
                impact=158,
                end=161,
                radius=3,
                damage=40,
            )
        ]
        pilot.next = 8
        pilot.storm = dict(closing=False)

    def prepare_beam(self):
        p = self.pilot
        p.day = False
        for a in p.team:
            a.update(
                {
                    "class": 5,
                    "max_hp": 100,
                    "zone": None,
                    "travel": None,
                    "cast": None,
                    "cost": [10] * 7,
                }
            )
        p.team[1]["pos"] = [1, 0]
        p.team[2].update({"class": 2, "hp": 55})
        return p

    def test_repair_volunteers_do_not_duplicate_a_link(self):
        p = self.prepare_beam()
        self.assertEqual(p.link_target(), 2)
        p.team[1]["energy"] += 2
        self.assertIsNone(p.link_target())
        p.team[1]["busy"] = 6
        self.assertEqual(p.link_target(), 2)
        p.team[1]["cast"] = {"op": "secondary", "ally": 2, "wind": 13, "elapsed": 6}
        self.assertIsNone(p.link_target())

    def test_critical_damage_can_justify_two_beams(self):
        p = self.prepare_beam()
        p.team[2]["hp"] = 22
        p.team[1]["cast"] = {"op": "secondary", "ally": 2, "wind": 13, "elapsed": 6}
        self.assertEqual(p.link_target(), 2)
        p.team[1]["cast"]["op"] = "ultimate"
        self.assertIsNone(p.link_target())
        p.team[1]["travel"] = [[], [], 1]
        self.assertEqual(p.link_target(), 2)

    def test_repair_link_avoids_overhealing_in_a_field(self):
        p = self.prepare_beam()
        p.team[2].update(hp=71)
        p.team[1]["cd"][1] = 50
        self.assertEqual(p.link_target(), 2)
        p.p["zone"] = [p.team[2]["pos"], p.tick + 150, 0, p.tick - 31]
        self.assertIsNone(p.link_target())
        p.crew = False
        self.assertEqual(p.link_target(), 2)

    def test_tangent_to_the_nearer_end_of_the_wreck(self):
        hull = [[-10, -24], [10, -24], [10, 24], [-10, 24]]
        self.assertEqual(round_hull([11, 0], [12, -16], hull), [12, -16])
        for side in (-1, 1):
            for end in (-1, 1):
                pos = [10.74 * side, 12 * end]
                target = [-11 * side, 13 * end]
                for _ in range(64):
                    goal = round_hull(pos, target, hull)
                    if goal == target:
                        break
                    d = sum((a - b) ** 2 for a, b in zip(pos, goal)) ** 0.5
                    pos = [a + (b - a) / max(d, 1) for a, b in zip(pos, goal)]
                    self.assertTrue(abs(pos[0]) > 10.46 or abs(pos[1]) > 24.46)
                self.assertEqual(goal, target)
                self.assertGreater(pos[1] * end, 24)
                self.assertLess(pos[0] * side, -10)

    def test_move_inward_instead_of_backpedaling_into_the_rim(self):
        self.assertEqual(keep_room((0, 12), (0, -1), (0, 1), 1), (0, 1))
        for x in (-1, 1):
            dx, dz = keep_room((0, 48), (x * 0.6, -0.8), (0, 1), 1)
            self.assertLess(dx * x, 0)
            self.assertLess(dz, -0.2)
        self.assertEqual(keep_room((48, 0), (1, 0), (-1, 0), 1), (-1, 0))

    def test_chain_turns_both_ways(self):
        h = dict(haul=[2, 1, 93], a=[12, 0], b=[18, 0], radius=4.25, shape="line", inner=5)
        self.assertGreater(draw_chain(h, [0, 0], 2)[1], 0)
        self.assertLess(draw_chain(h, [0, 0], 1)[1], 0)
        h.update(a=[12, 3], b=[-18, -2])
        self.assertEqual(draw_chain(h, [0, 0], 1), (0, 0))
        h.update(a=[10, -7], b=[10, 8])
        self.assertLess(draw_chain(h, [0, 0], 2)[1], 0)
        self.assertGreater(draw_chain(h, [0, 0], 1)[1], 0)

    def test_relay_grounding(self):
        p = self.pilot
        p.ground = None
        for q in p.team:
            q.update(stagger=0, lift=0)
        h = p.hazards[0]
        h.update(pattern="backfeed", a=[2, 1], inner=4.4)
        p.crew = False
        self.assertIs(p.backfeed(), h)
        h["a"] = [4, 4]
        self.assertIsNone(p.backfeed())
        p.crew = True
        h["impact"] = 178
        self.assertIs(p.backfeed(), h)
        p.team[1]["pos"] = [3, 6]
        self.assertIsNone(p.backfeed())
        p.team[1]["stagger"] = 36
        self.assertIs(p.backfeed(), h)
        p.hazards.append(dict(a=[4, 4], radius=5, shape="disk", impact=174, end=176))
        self.assertIsNone(p.backfeed())

    def test_passing_a_kit(self):
        p = self.pilot
        p.next = 45
        p.last_supply = -500
        p.stage = "prepare"
        for i, m in enumerate(p.team):
            m.update(pos=[i * 3, 0], kits=[3, 1, 4][i], gift_cd=0, cast=None, travel=None)
        self.assertIsNone(p.resupply())
        p.team[2]["busy"] = 8
        self.assertEqual(p.resupply(), {"op": "supply", "ally": 1})
        self.assertIsNone(p.resupply())
        p.tick += 94
        p.team[2]["cast"] = {"op": "supply", "ally": 1}
        self.assertIsNone(p.resupply())
        p.team[2]["cast"] = None
        p.team[1]["height"] = 4.1
        self.assertIsNone(p.resupply())

    def test_sweep_reaches_the_middle_without_shortening(self):
        h = dict(
            a=[2, 3],
            b=[12, 3],
            radius=1,
            shape="line",
            sweep=[[12, 3], [2, 13]],
            impact=100,
            end=130,
        )
        lanes = list(rotating_lanes(h, 90))
        self.assertEqual([a["impact"] for a in lanes], list(range(100, 131, 3)))
        self.assertFalse(inside(lanes[0], (9, 10)))
        self.assertTrue(inside(lanes[5], (9, 10)))
        self.assertEqual(lanes[-1]["b"], (2.0, 13.0))
        self.assertEqual(h["b"], [12, 3])

    def test_time_at_the_pilot_matters_more_than_release(self):
        p = self.pilot
        h = dict(a=[20, 0], front=[0, 60], radius=63, inner=3, impact=146, end=176, shape="low")
        self.assertEqual(pulse_dates(h, p.pos), (155, 157))
        p.hazards = p.danger = [h]
        p.focus = {"id": 1}
        p.next = impact(h, p.pos, p.tick)
        self.assertEqual(p.next, 5)
        self.assertEqual(p.defend()["op"], "jump")
        h["front"] = [60, 0]
        self.assertEqual(pulse_dates(h, p.pos), (165, 167))
        self.assertEqual(pulse_dates(h, (20, 0)), (175, 176))

    def test_beam_in_front(self):
        p = self.pilot
        self.assertEqual(p.cover(), {"op": "secondary", "aim": [0, -20]})
        p.live[1]["pos"] = [0, -8]
        self.assertIsNone(p.cover())

    def test_trust_known_guard_for_duration(self):
        p = self.pilot
        h = p.hazards[0]
        h["screen"] = [0, [0, 0]]
        p.p["guard"] = 12
        self.assertTrue(sheltered(h, 1, p.team, p.tick))
        self.assertFalse(sheltered(h, 2, p.team, p.tick))
        self.assertEqual(p.cover(), {})
        p.p["guard"] = 11
        self.assertFalse(sheltered(h, 1, p.team, p.tick))

    def test_contact_warms_up_and_requires_weapon_reach(self):
        p = self.pilot
        p.boss = 2
        p.stage = "final"
        p.cls = 1
        p.next = 40
        p.kit[0].update(reach=4.2, wind=5)
        p.focus = {"id": 2, "pos": [-8, 0], "radius": 6.3}
        p.hazards = [
            dict(
                pattern="lens",
                shape="fan",
                a=[-8, 0],
                b=[-1, 0],
                source=2,
                port=0,
                radius=58,
                inner=0.259,
                start=150,
                impact=221,
            )
        ]
        self.assertEqual(p.short_lens(), {})
        p.tick = 154
        self.assertEqual(p.short_lens(), {"op": "primary", "target": 2})
        p.tick = 217
        self.assertIsNone(p.short_lens())

    def test_roll_and_landing_require_two_clearances(self):
        p = self.pilot
        p.boss = 5
        p.stage = "final"
        p.hazards = [
            dict(
                pattern="tension",
                shape="line",
                a=[0, -20],
                b=[0, 0],
                source=2,
                radius=9.57,
                impact=195,
            )
        ]
        action = p.clear_roll()
        self.assertIsNotNone(action)
        self.assertTrue(action["sprint"])
        p.pos = [9, 16]
        self.assertIsNone(p.clear_roll())

    def test_turn_back_the_latched_cable(self):
        p = self.pilot
        p.stage = "final"
        p.kit[0]["wind"] = 9
        p.danger[0].update(pattern="tripline", beam=False)
        self.assertEqual(p.counterline(), {"op": "secondary", "aim": [0, -20]})
        p.cls = 1
        p.kit[0]["wind"] = 5
        self.assertEqual(p.counterline(), {"op": "primary", "aim": [0, -20]})
        p.danger[0]["impact"] = 154
        self.assertIsNone(p.counterline())
        p.danger[0]["impact"] = 185
        self.assertIsNone(p.counterline())
        p.danger[0]["impact"] = 160
        p.danger.append(dict(pattern="recoil", shape="low", impact=154, radius=40, a=[0, 0]))
        self.assertIsNone(p.counterline())

    def test_jump_first_of_two_passes(self):
        p = self.pilot
        p.cls = 4
        p.next = 6
        wave = dict(shape="low", impact=156, radius=48, damage=24, a=[17, 0])
        ring = dict(shape="ring", impact=169, radius=22, inner=14, damage=30, a=[17, 0])
        p.hazards = p.danger = [wave, ring]
        self.assertEqual(p.defend()["op"], "jump")
        ring["impact"] = 158
        self.assertEqual(p.defend()["op"], "dodge")


if __name__ == "__main__":
    unittest.main()
