"""Tests voor scripts/arena.py. Draaien: python3 -m unittest discover -s tests -p 'test_*.py'"""
import os, sys, unittest
from collections import Counter

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "scripts"))
import arena  # noqa: E402

TIEN = [str(100 + i) for i in range(10)]


def manager(e, punten, straf=0, picks=None, chip=None, team=None):
    return {"entry": int(e), "team": team or "T%s" % e, "manager": "M%s" % e, "punten": punten,
            "straf": straf, "chip": chip, "picks": picks or [], "autosub_uit": [], "autosub_in": []}


def archief(weken):
    """weken: {gw: {entry: punten}} → archiefblok zoals archief.py het schrijft."""
    return {"gameweeks": {str(g): {"managers": [manager(e, p) for e, p in w.items()], "voorlopig": False}
                          for g, w in weken.items()}}


class Schema(unittest.TestCase):
    def test_iedereen_treft_iedereen_eenmaal_per_cyclus(self):
        for cyclus in range(3):
            rs = arena.rondes(TIEN, cyclus)
            self.assertEqual(len(rs), 9)
            tel = Counter(frozenset(p) for r in rs for p in r)
            self.assertEqual(len(tel), 45)
            self.assertEqual(set(tel.values()), {1})
            for r in rs:
                self.assertEqual(sorted(e for p in r for e in p), sorted(TIEN))

    def test_schema_is_vast(self):
        self.assertEqual(arena.rondes(TIEN, 1), arena.rondes(list(reversed(TIEN)), 1))

    def test_nieuwe_cyclus_andere_volgorde(self):
        self.assertNotEqual(arena.rondes(TIEN, 0), arena.rondes(TIEN, 1))
        self.assertEqual(arena.paren_voor(10, TIEN), arena.rondes(TIEN, 1)[0])
        self.assertEqual(arena.paren_voor(1, TIEN), arena.rondes(TIEN, 0)[0])

    def test_oneven_aantal_geeft_een_vrije(self):
        rs = arena.rondes(TIEN[:9], 0)
        self.assertEqual(len(rs), 9)
        for r in rs:
            self.assertEqual(sum(1 for a, b in r if b is None), 1)


class Startweek(unittest.TestCase):
    def test_arena_begint_op_nul_in_startweek(self):
        weken = {g: {"1": 50 + g, "2": 40} for g in (1, 2, 3, 4)}
        uit = arena.bereken(archief(weken), start=3)
        self.assertEqual(sorted(uit["duels"]), ["3", "4"])
        r = {x["entry"]: x for x in uit["tabel"]}
        self.assertEqual(r["1"]["gespeeld"], 2)
        self.assertEqual(r["1"]["punten"], 6)
        self.assertEqual(uit["start_gw"], 3)

    def test_schema_begint_bij_ronde_een(self):
        self.assertEqual(arena.paren_voor(16, TIEN, 16), arena.rondes(TIEN, 0)[0])
        self.assertEqual(arena.paren_voor(25, TIEN, 16), arena.rondes(TIEN, 1)[0])
        self.assertEqual(arena.paren_voor(15, TIEN, 16), [])

    def test_voor_de_start_lege_stand_met_volgende_ronde(self):
        weken = {g: {"1": 50, "2": 40} for g in (1, 2)}
        uit = arena.bereken(archief(weken), start=3)
        self.assertEqual(uit["laatste_gw"], 0)
        self.assertTrue(all(r["punten"] == 0 and r["gespeeld"] == 0 for r in uit["tabel"]))
        self.assertEqual(uit["volgende"]["gw"], 3)
        self.assertEqual(len(uit["volgende"]["paren"]), 1)


class Stand(unittest.TestCase):
    def test_punten_drie_een_nul_en_strafpunten(self):
        a, b = "1", "2"
        arch = {"gameweeks": {"1": {"managers": [manager(a, 60, straf=4), manager(b, 56)]},
                              "2": {"managers": [manager(a, 50), manager(b, 40)]},
                              "3": {"managers": [manager(a, 40), manager(b, 45)]}}}
        uit = arena.bereken(arch)
        r = {x["entry"]: x for x in uit["tabel"]}
        self.assertEqual((r[a]["w"], r[a]["g"], r[a]["v"], r[a]["punten"]), (1, 1, 1, 4))
        self.assertEqual((r[b]["w"], r[b]["g"], r[b]["v"], r[b]["punten"]), (1, 1, 1, 4))
        self.assertEqual(r[a]["voor"], 56 + 50 + 40)
        self.assertEqual(r[a]["vorm"], ["G", "W", "V"])

    def test_lopende_week_telt_niet_mee(self):
        arch = archief({1: {"1": 50, "2": 40}})
        arch["gameweeks"]["2"] = {"managers": [manager("1", 10), manager("2", 90)], "voorlopig": True}
        uit = arena.bereken(arch)
        self.assertEqual(uit["laatste_gw"], 1)
        self.assertEqual(uit["tabel"][0]["entry"], "1")
        self.assertEqual(uit["tabel"][0]["gespeeld"], 1)
        self.assertTrue(uit["duels"]["2"][0]["voorlopig"])

    def test_saldo_beslist_bij_gelijke_punten(self):
        vier = ["1", "2", "3", "4"]
        weken = {g: {e: 50 for e in vier} for g in (1, 2, 3)}
        # GW1: elk duel gewonnen door de ene kant met een ander verschil
        p = arena.paren_voor(1, vier)
        (a, b), (c, d) = p
        weken[1].update({a: 90, b: 40, c: 52, d: 50})
        uit = arena.bereken(archief(weken))
        orde = [r["entry"] for r in uit["tabel"]]
        self.assertLess(orde.index(a), orde.index(c))   # zelfde punten, beter saldo

    def test_reeks(self):
        u = lambda s: [{"u": x} for x in s]
        self.assertEqual(arena.reeks(u("VWWW")), {"soort": "W", "lengte": 3})
        self.assertIsNone(arena.reeks(u("WW")))
        self.assertEqual(arena.reeks(u("WGWG")), {"soort": "ongeslagen", "lengte": 4})


class Verschilmaker(unittest.TestCase):
    def test_aanvoerder_telt_verschil(self):
        p = lambda i, pt, cap=False, basis=True: {"id": i, "n": "S%d" % i, "t": "ARS", "pt": pt,
                                                  "cap": cap, "basis": basis}
        w = manager("1", 70, picks=[p(1, 10, cap=True), p(2, 6), p(3, 9, basis=False)])
        v = manager("2", 60, picks=[p(1, 10), p(4, 5)])
        vm = arena.verschilmaker(w, v)
        self.assertEqual(vm["id"], 1)          # 20 voor de winnaar, 10 voor de verliezer
        self.assertEqual(vm["verschil"], 10)

    def test_bankspeler_telt_niet_zonder_bench_boost(self):
        p = {"id": 9, "n": "B", "t": "CHE", "pt": 15, "cap": False, "basis": False}
        self.assertNotIn(9, arena.bijdragen(manager("1", 1, picks=[p])))
        self.assertIn(9, arena.bijdragen(manager("1", 1, picks=[p], chip="bboost")))


if __name__ == "__main__":
    unittest.main()
