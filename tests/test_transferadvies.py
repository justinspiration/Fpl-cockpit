"""Verkoopprijzen, het ene transferadvies en de controle voor publicatie."""
import copy
import datetime as dt
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))
import controle_cijfers as C
import prijzen as P
import transferplan as T


def tr(gw, uit, uitprijs, inn, inprijs):
    return {"event": gw, "time": "2026-09-%02dT10:00:00Z" % gw, "element_out": uit,
            "element_out_cost": uitprijs, "element_in": inn, "element_in_cost": inprijs}


class Aankoop(unittest.TestCase):
    def test_transfers_en_bank(self):
        koop, bank = P.aankoop_uit_transfers(
            [1, 2], {1: 500, 2: 450}, [tr(5, 3, 62, 1, 505), tr(2, 1, 502, 3, 60)])
        self.assertEqual(koop, {1: 505, 2: 450})      # teruggekocht: de nieuwe prijs telt
        self.assertEqual(bank, 1000 - 950 + 442 - 443)

    def test_free_hit_telt_niet(self):
        koop, bank = P.aankoop_uit_transfers([1], {1: 500}, [tr(4, 1, 500, 9, 480)], {4})
        self.assertEqual((koop, bank), ({1: 500}, 500))


class Achteraf(unittest.TestCase):
    H = {"gws": [1, 2, 3], "voorlopig": [3], "spelers": {
        "1": {"1": {"pt": 2}, "2": {"pt": 1}, "3": {"pt": 20}}, "2": {"1": {"pt": 8}, "2": {"pt": 5}}}}
    A = {"besluit": "wissel", "uit": [1], "in": [2], "hits": 1, "aanvoerder": 2}

    def test_alleen_definitieve_weken(self):
        r = T.achteraf({"1": self.A, "3": self.A}, self.H)
        self.assertEqual(len(r), 1)
        self.assertEqual((r[0]["weken"], r[0]["punten"], r[0]["aanvoerder_punten"]), (2, 13 - 3 - 4, 8))

    def test_bevriezen_stopt_bij_de_deadline(self):
        d = {"gw": 5, "deadline_utc": "2026-09-05T10:00:00+00:00"}
        week = {"plan": [{"hits": 0, "aanvoerder_id": 7}]}
        uit = {"gemaakt": "x", "besluit": "rol", "zetten": [], "gekozen": "beste", "beste": week}
        nu = dt.datetime(2026, 9, 5, 9, tzinfo=dt.timezone.utc)
        self.assertIn("5", T.bewaar_advies({}, d, uit, nu))
        self.assertEqual(T.bewaar_advies({}, d, uit, nu + dt.timedelta(hours=2)), {})


class Controle(unittest.TestCase):
    def setUp(self):
        pos = ["GKP"] * 2 + ["DEF"] * 5 + ["MID"] * 5 + ["FWD"] * 3
        mk = lambda i, p, t: {"id": i, "n": "S%d" % i, "p": p, "t": t, "c": 5.0, "own": 1, "min": 900,
                              "status": "a", "speelkans": 100, "gw": {"6": 3.0}}
        team = [mk(i, p, "C%d" % (i // 2)) for i, p in enumerate(pos)]
        nieuw = mk(99, "MID", "ZZZ")
        self.d = {"gw": 6, "db": copy.deepcopy(team) + [nieuw], "squad": team,
                  "ticker": [{"team": t, "cellen": {"6": [1]}} for t in {p["t"] for p in team} | {"ZZZ"}],
                  "budget_info": {"bank_nu": 0.0, "prijzen_kloppen": True},
                  "transferplan": {"gw": 6, "zetten": [{"uit": {"id": 8, "n": "S8"}, "in": {"id": 99, "n": "S99"}}]}}

    def fouten(self):
        return C.controleer(self.d)[0]

    def test_goed(self):
        self.assertEqual(C.controleer(self.d), ([], []))

    def test_eigen_fitte_speler_op_nul(self):
        self.d["db"][8]["gw"]["6"] = 0
        self.assertIn("op 0 punten", self.fouten()[0])
        self.d["ticker"] = []                          # club speelt niet: geen fout
        self.assertEqual(self.fouten(), [])

    def test_fit_met_nul_speelkans(self):
        self.d["db"][3]["speelkans"] = 0
        self.assertIn("0% speelkans", self.fouten()[0])

    def test_advies_te_duur_of_vaste_speler(self):
        self.d["squad"][8]["verkoop"] = 4.8
        self.assertIn("meer dan je hebt", self.fouten()[0])
        self.d["squad"][8].update(verkoop=5.0, n="João Pedro")
        self.assertEqual(self.fouten(), [])            # nu staat niemand vast
        C.VASTE_SPELERS = {"joão pedro"}
        self.addCleanup(setattr, C, "VASTE_SPELERS", set())
        self.assertIn("vaste speler", self.fouten()[0])


if __name__ == "__main__":
    unittest.main()
