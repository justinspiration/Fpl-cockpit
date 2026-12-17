"""Tests voor de losse awardspagina (dashboard.py). Draaien: python3 -m unittest tests/test_awardspagina.py"""
import json, os, re, sys, unittest

HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HIER, "..", "scripts"))
import dashboard  # noqa: E402


class Module(unittest.TestCase):
    def test_module_bestaat(self):
        css, js = dashboard.module_delen()
        self.assertIn(".awd{", css)
        self.assertIn("function awardsPaneel(", js)
        self.assertNotIn("<script", js)

    def test_sjabloon_vult_markeringen(self):
        t = dashboard.sjabloon()
        self.assertNotIn("/*@@AWARDS_", t)
        self.assertIn("function awardsPaneel(", t)
        self.assertEqual(t.count("<script>"), 2)  # kop-script + hoofdscript, nooit een derde


def _data():
    return json.load(open(os.path.join(HIER, "..", "data", "dashboard.json"), encoding="utf-8"))


def _spelers(x, uit):
    """Alle speler-id's: dicts met een int-id en een naam (n) of club (t)."""
    if isinstance(x, dict):
        if isinstance(x.get("id"), int) and ("n" in x or "t" in x):
            uit.add(x["id"])
        for v in x.values():
            _spelers(v, uit)
    elif isinstance(x, list):
        for v in x:
            _spelers(v, uit)
    return uit


class AwardsData(unittest.TestCase):
    SLEUTELS = {"gw", "gw_naam", "deadline_utc", "deadline_nl", "gegenereerd", "picks_gw", "entry",
                "league", "awards", "archief", "arena", "clubkleur", "db"}

    def test_awards_data(self):
        d = _data()
        a = dashboard.awards_data(d)
        self.assertEqual(set(a), self.SLEUTELS)
        self.assertEqual(set(a["entry"]), {"naam"})
        nodig = _spelers({k: d.get(k) for k in ("awards", "archief", "arena")}, set())
        self.assertTrue(nodig)
        self.assertEqual({p["id"] for p in a["db"]}, nodig & {p["id"] for p in d["db"]})
        self.assertTrue(all(set(p) <= {"id", "n", "t", "code"} for p in a["db"]))
        groot = len(json.dumps(d, ensure_ascii=False, separators=(",", ":")))
        self.assertLess(len(json.dumps(a, ensure_ascii=False, separators=(",", ":"))) * 5, groot)

    def test_awards_data_zonder_arena(self):
        d = _data(); d.pop("arena", None); d.pop("archief", None)
        a = dashboard.awards_data(d)
        self.assertIsNone(a["arena"])


if __name__ == "__main__":
    unittest.main()
