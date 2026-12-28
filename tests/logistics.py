"""Seat-local rescue decisions and interruption accounting."""

import sys
import unittest
from pathlib import Path
from types import SimpleNamespace

root = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(root / "policies"), str(root / "tools")]
from logistics import call_station, refit
from recoveries import recovery_stats


class Help(unittest.TestCase):
    def setUp(self):
        def player(x):
            return {
                "hp": 140,
                "max_hp": 140,
                "height": 0,
                "pos": [x, 5],
                "busy": 0,
                "kits": 2,
                "cast": None,
                "travel": None,
                "down": 0,
                "reboots": 0,
                "gear": [3, 5],
                "class": 2,
            }

        team = [player(0), player(465), player(145)]
        team[1].update(hp=0, kits=0, down=56)
        self.p = SimpleNamespace(
            day=True,
            tick=1650,
            focus=None,
            crew=True,
            live=[team[0], team[2]],
            team=team,
            p=team[0],
            w={"limit": 18030, "cleared": []},
            stations=[dict(id=9, pos=[3, 5])],
            pos=team[0]["pos"],
            heights={9: 0},
            clearance=lambda v, t: 50,
            navigate=lambda pos: {"to": pos},
            flee=False,
            next=100,
            reactive=False,
            setbacks=[],
            cargo=None,
        )

    def test_reserve_a_station_unless_recovery_is_valuable(self):
        p = self.p
        self.assertEqual(call_station(p), {"op": "recall", "ally": 1})
        p.team[1]["gear"] = []
        self.assertIsNone(call_station(p))
        p.team[1]["reboots"] = 2
        self.assertEqual(call_station(p), {"op": "recall", "ally": 1})
        p.day = False
        self.assertIsNone(call_station(p))

    def test_dont_compete_for_a_rescue(self):
        p = self.p
        for cast in [
            dict(op="recall", ally=1),
            dict(op="use", target=9),
            dict(op="revive", ally=1),
        ]:
            p.team[2]["cast"] = cast
            self.assertIsNone(call_station(p))
        p.team[2]["cast"] = None
        p.team[2]["pos"] = [460, 4]
        self.assertIsNone(call_station(p))
        p.team[2]["kits"] = 0
        self.assertEqual(call_station(p)["op"], "recall")

    def test_time_and_storm(self):
        p = self.p
        p.stations[0]["pos"] = [-53, 8]
        self.assertEqual(call_station(p), {"to": [-53, 8]})
        p.crew = False
        self.assertIsNone(call_station(p))
        p.crew = True
        p.team[1]["down"] = 550
        self.assertIsNone(call_station(p))
        p.team[1]["reboots"] = 2
        self.assertEqual(call_station(p), {"to": [-53, 8]})
        p.clearance = lambda v, t: 8
        self.assertIsNone(call_station(p))

    def test_leave_a_failed_assault(self):
        p = self.p
        p.p.update(kits=0, hp=65)
        self.assertIsNone(refit(p))
        p.setbacks = [(120, [4, 4])]
        self.assertEqual(refit(p), {"op": "use"})
        p.w["cleared"].append(9)
        self.assertEqual(refit(p), {"to": [145, 5]})
        p.team[2]["pos"] = [18, 5]
        self.assertIsNone(refit(p))

    def test_disabled_periods_cross_dusk(self):
        events = [
            dict(kind="down", agent=2, tick=48),
            dict(kind="down", agent=0, tick=60),
            dict(kind="recall", agent=1, to=2, tick=140),
            dict(kind="stage", stage="night1", tick=180),
            dict(kind="stage", stage="day2", tick=300),
            dict(kind="down", agent=1, tick=340),
            dict(kind="reboot", agent=1, tick=1000, kit=False, lost=0),
        ]
        report = recovery_stats(dict(timeline=events, periods=[180, 120, 780, 0, 0, 0], ticks=1080))
        self.assertEqual(report["disabled_ticks"], 92 + 240 + 660)
        self.assertEqual(report["day_disabled_ticks"], 92 + 120 + 660)
        self.assertEqual(report["down_at_dusk"], 1)
        self.assertEqual(report["lost_gear"], 1)


if __name__ == "__main__":
    unittest.main()
