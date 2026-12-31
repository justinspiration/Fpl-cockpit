import datetime as dt
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import dashboard as d

DAG = dt.date(2026, 12, 31)


class VerseGegevens(unittest.TestCase):
    def test_lege_kans_is_fit(self):
        self.assertEqual([d.speelkans_van(*x) for x in (("a", None), ("d", None), ("i", None), ("d", 75), ("a", 0))], [100, 50, 0, 75, 0])

    def test_oude_blessurelijst_telt_niet(self):
        b = {"_bronnen": [{"opgehaald": "2026-08-14", "aantal": 43}], "officieel_pl": [{"speler": "Murillo"}],
             "los_geverifieerd": [{"uit_tot": "2026-10-10"}, {"uit_tot": "2027-01-10"}], "schorsingen": [{"tot": "2026-08-29"}, {"tot": "2026-12-31"}]}
        v = d.verse_blessures(b, DAG)
        self.assertEqual([len(v[k]) for k in ("officieel_pl", "los_geverifieerd", "schorsingen")], [0, 1, 1])
        self.assertEqual(len(d.verse_blessures(b, dt.date(2026, 8, 20))["officieel_pl"]), 1)

    def test_oude_rol_telt_niet(self):
        s = {"spelers": {"oud": {"datum": "2026-08-12"}, "nieuw": {"datum": "2026-12-20"}, "zonder": {}}, "clubs": {"MCI": 1}}
        v = d.verse_starters(s, DAG)
        self.assertEqual((list(v["spelers"]), v["clubs"]), (["nieuw"], {"MCI": 1}))


if __name__ == "__main__":
    unittest.main()
