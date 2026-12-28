"""Check the actual assignments, including the Node player's class override."""

import itertools
import sys
import unittest
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from report import comparison
from study import PARTNERS, ROSTERS, schedule


class Assignment(unittest.TestCase):
    def test_blocking(self):
        assignments = schedule(7023958)
        self.assertEqual(len({t.key for t in assignments}), 648)
        self.assertEqual(len({t.seed for t in assignments}), 72)
        teams = [t for t in assignments if t.panel == "team" and t.policy == "crew"]
        substitutions = [t for t in assignments if t.panel == "mixed" and t.policy == "crew"]
        self.assertEqual(len(teams), 72)
        self.assertEqual(len(substitutions), 216)
        for boss in range(6):
            group = [t for t in teams if t.boss == boss]
            self.assertEqual(len({tuple(sorted(t.expected)) for t in group}), 12)
            for slot in range(3):
                self.assertEqual(Counter(t.expected[slot] for t in group), Counter("012345" * 2))
        for partners in PARTNERS:
            pair = "+".join(sorted(partners))
            for slot in range(3):
                bucket = [t for t in substitutions if t.partners == pair and t.slot == slot]
                self.assertEqual(len(bucket), 24)
                self.assertEqual(Counter(t.expected[slot] for t in bucket), Counter("012345" * 4))
                self.assertEqual(Counter(t.boss for t in bucket), Counter(list(range(6)) * 4))
            for treatment in (t for t in substitutions if t.partners == pair):
                control = next(
                    t
                    for t in assignments
                    if t.policy == "solo"
                    and t.slot == treatment.slot
                    and t.block == treatment.block
                )
                self.assertEqual(treatment.expected, control.expected)
                self.assertEqual(treatment.seed, control.seed)
                self.assertEqual(treatment.boss, control.boss)
                self.assertEqual(
                    [i for i in range(3) if control.policies[i] != treatment.policies[i]],
                    [treatment.slot],
                )

    def test_quick_pair_matches_main_block(self):
        rows = schedule(10, panel="pair")
        main = schedule(10, panel="full")
        self.assertEqual(len(rows), 144)
        self.assertEqual(
            set(rows), {r for r in main if r.slot is None and r.policy in ("solo", "crew")}
        )

    def test_coverage(self):
        pairs = {
            tuple(sorted((a, b)))
            for line in ROSTERS
            for a, b in itertools.combinations(line, 2)
            if a != b
        }
        self.assertEqual(pairs, set(itertools.combinations("012345", 2)))

    def test_route_and_support_cross(self):
        variants = schedule(59434, panel="factors")
        self.assertEqual(len(variants), 360)
        for block in range(72):
            group = [row for row in variants if row.block == block]
            self.assertEqual(
                {t.policy for t in group}, {"solo", "formation", "assist", "crew", "reactive"}
            )
            self.assertEqual(len({(t.seed, t.boss, t.expected) for t in group}), 1)
            self.assertTrue(all(t.policy == p for t in group for p in t.policies))

    def test_effects(self):
        def rows():
            for trial in schedule(499, panel="mixed"):
                win = trial.policy == "crew" and trial.slot == 0
                yield {
                    **vars(trial),
                    "classes": trial.expected,
                    "panel": "mixed",
                    "profile": "agent",
                    "score": float(win),
                    "outcome": "victory" if win else "wipe",
                }

        data = list(rows())
        effect = comparison(data, "solo", draws=200)
        self.assertEqual(effect["blocks"], 72)
        self.assertEqual(effect["victory_up_equal_down"], [72, 144, 0])
        self.assertAlmostEqual(effect["wins"]["mean"], 1.0 / 3, places=5)
        self.assertEqual(effect["wins"]["interval"], [0.33333, 0.33333])
        with self.assertRaises(ValueError):
            comparison(data + [data[-1]], "solo", draws=1)
        with self.assertRaises(KeyError):
            comparison(data[:-1], "solo", draws=1)


if __name__ == "__main__":
    unittest.main()
