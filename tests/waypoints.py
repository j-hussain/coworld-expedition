"""Unit tests for the public example policy. No game imports."""

import sys
import unittest
from math import dist
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "policies"))

from routes import Recovery, decide_site, detour


class PinchPoint(unittest.TestCase):
    def test_recovery_only_after_stalling(self):
        pos = (-377.87, -248.85)
        circles = [[-360, -232, 14], [-381, -242.9, 6]]
        nav = Recovery({"obstacles": circles})
        goal = (-414, 337)
        for t in range(0, 90, 3):
            self.assertIsNone(nav.waypoint(pos, goal, t))
        p = nav.waypoint(pos, goal, 90)
        self.assertIsNotNone(p)
        self.assertTrue(dist(p, pos) < 5)
        self.assertTrue(all(dist((x, z), p) > r + 0.72 for x, z, r in circles))
        self.assertIsNone(nav.waypoint(pos, (-440, -88), 93))

    def test_detour_has_a_clear_exit(self):
        pos = (418, 306)
        circles = [(438, 295, 14), (415.2, 299.6, 5.3)]
        points = detour(pos, (440, 243), circles)
        self.assertTrue(points)
        self.assertTrue(all(min(dist((x, z), p) - r for x, z, r in circles) > 0.72 for p in points))
        self.assertEqual(points, detour(pos, (440, 243), circles))

    def test_straight_progress_never_diverts(self):
        nav = Recovery({"obstacles": []})
        for t in range(0, 900, 3):
            self.assertIsNone(nav.waypoint([t * 0.22, 0], [250, 0], t))
        self.assertIsNone(nav.waypoint([3, 3], [3, 4], 3000))


class Provisions(unittest.TestCase):
    def setUp(self):
        self.team = [
            dict(pos=(i * 4, 0), kits=3, gear=[2, 4, 7], hp=120, max_hp=140) for i in range(3)
        ]
        self.sites = [
            dict(id=0, pos=(45, 0), kind="patrol", affinity=2),
            dict(id=1, pos=(106, 0), kind="camp", affinity=2, grid=2),
            dict(id=2, pos=(70, 0), kind="field", affinity=1, salvage=12),
            dict(id=3, pos=(-85, 0), kind="station", affinity=1),
            dict(id=4, pos=(51, 0), kind="cache", affinity=0, stock=8),
        ]

    def route(self, cleared=(), closing=False):
        def value(item, p):
            return {4: 8, 7: 8, 8: 9, 12: 11}.get(item, 15)

        def margin(pos, eta):
            return 120 - dist(pos, (0, 0)) - eta * 1.7

        return decide_site(
            self.sites, cleared, self.team, (0, 0), 2, value, closing=closing, clearance=margin
        )

    def test_core_route_changes_when_a_teammate_is_missing_the_core(self):
        self.assertEqual(self.route()["id"], 0)
        self.team[2]["gear"][0] = 6
        self.assertEqual(self.route()["id"], 1)
        self.assertEqual(self.route(closing=True)["id"], 0)

    def test_station_for_low_kits(self):
        self.team[0]["kits"] = 0
        self.assertEqual(self.route()["id"], 3)
        self.assertEqual(self.route((3,))["id"], 0)

    def test_declared_stock_and_distant_crew(self):
        self.team[2].update(pos=(-380, 50), gear=[2])
        self.assertEqual(self.route()["id"], 4)
        self.assertIsNone(self.route(tuple(range(5))))


if __name__ == "__main__":
    unittest.main()
