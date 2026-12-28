"""The comparison archive may serve only recordings verified in the study."""

import hashlib
import sys
import tempfile
import unittest
from collections import defaultdict
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import pairs


class Pairs(unittest.TestCase):
    def test_build(self):
        self.assertEqual(pairs.PAGE.read_bytes(), pairs.build())

    def test_held_constants(self):
        cases = defaultdict(dict)
        for r in pairs.dataset()["rows"]:
            group = cases[r["world"], r["slot"]]
            self.assertNotIn(r["style"], group)
            group[r["style"]] = r
        self.assertEqual(len(cases), 4 * 216)
        flips = defaultdict(lambda: [0, 0])
        for (_, slot), group in cases.items():
            mixed = slot is not None
            self.assertEqual(len(group), 2 if mixed else 5)
            a = group["solo"]
            b = group["crew"]
            for r in group.values():
                for k in ("world", "seed", "slot", "lineup", "boss", "classes", "partners"):
                    self.assertEqual(a[k], r[k])
                for i, pilot in enumerate(r["pilots"]):
                    same = mixed and i != slot
                    self.assertEqual(pilot, a["pilots"][i] if same else r["style"])
            wa, wb = [r["outcome"] == "victory" for r in [a, b]]
            if wa != wb:
                flips[mixed][int(wa)] += 1
        self.assertEqual(dict(flips), {False: [88, 2], True: [71, 23]})

    def test_access(self):
        with tempfile.TemporaryDirectory() as private:
            root = Path(private).resolve()
            key = "0004/seat2/crew"
            ticket = pairs.slug(key)
            f = root / key / "replay"
            raw = b"example"
            digest = hashlib.sha256(raw).hexdigest()
            f.parent.mkdir(parents=True)
            (root / "rules.wasm").write_bytes(raw)
            index = {
                "rules": digest,
                "verified": [{"key": key, "bytes": len(raw), "sha256": digest}],
            }
            with patch.object(pairs, "manifest", return_value=index):
                records = pairs.Recordings(root, root)
                (root / "rules.wasm").write_bytes(b"wrong")
                with self.assertRaises(ValueError):
                    pairs.Recordings(root, root)
            self.assertIsNone(records.get(ticket))
            f.write_bytes(raw)
            self.assertEqual(records.get(ticket), raw)
            self.assertIsNone(pairs.Recordings().get(ticket))
            for name in ("config.json", "../replay", ticket + "/replay", key, "", "other"):
                self.assertIsNone(records.get(name))
            f.write_bytes(b"changed")
            self.assertIsNone(records.get(ticket))
            f.rename(root / "other")
            (root / "other").write_bytes(raw)
            f.symlink_to(root / "other")
            self.assertIsNone(records.get(ticket))


if __name__ == "__main__":
    unittest.main()
