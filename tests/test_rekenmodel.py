import json, os, sys, tempfile, unittest
from datetime import date
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))
import bronnen, controle_cijfers as C, deadline, minuten_leren as L, model as M, onside_ophalen as N, voorspellingen as V

NU = date(2027, 1, 1)
LEER = M.lees_leer()
VOL = [{"min": 90, "st": 1, "xg": .4, "xa": .2, "dc": 5, "bo": 1} for _ in range(18)]
FX = {g: [{"opp": "LEE", "thuis": True, "xg": 1.6, "xga": 1.1, "cs": 33,
           "kick": "2027-01-%02dT15:00:00Z" % (2 + 7 * i)}] for i, g in enumerate(range(19, 23))}


def speler(**k):
    return dict({"pos": "MID", "prijs": 8.0, "eigendom": 20.0, "status": "a", "kans": None, "nieuws": "",
                 "duels": VOL, "vorig": None, "basis": 1.5, "club": "LIV", "factor": None, "nieuw": None}, **k)


def reken(**k):
    return M.voorspel(LEER, speler(**k), FX, list(FX), NU)


class Afwezig(unittest.TestCase):
    def test_wie_er_niet_bij_is_krijgt_nul(self):
        for st in "isu":
            self.assertEqual(reken(status=st, kans=0)["gw"][19], 0)

    def test_na_de_terugkeerdatum_telt_hij_weer_mee(self):
        met = reken(status="s", kans=0, nieuws="Suspended until 09 Jan")["gw"]
        self.assertEqual(met[19], 0)
        self.assertGreater(met[21], 0.8 * reken()["gw"][21])
        blessure = reken(status="i", kans=0, nieuws="Knee injury - Expected back 9 Jan")["gw"]
        self.assertLess(blessure[21], met[21])

    def test_opbouw_na_blessure_is_geen_verloren_plek(self):
        basis = [dict(VOL[0]) for _ in range(7)]
        weg = [{"weg": True} for _ in range(8)]
        terug = [dict(VOL[0], min=28, st=0, weg=True), dict(VOL[0], min=65), dict(VOL[0], min=10, st=0, weg=True)]
        bank = [dict(VOL[0], min=10, st=0) for _ in range(11)]
        k = lambda d: M.speeltijd(LEER, M.kenmerken(d, "FWD", 7.8, 40, "a", None), 0)[1]
        self.assertGreater(k(basis + weg + terug), 0.45)
        self.assertLess(k(basis + bank), 0.35)

    def test_teamnieuws_en_speelkans_samen(self):
        r = reken(status="d", kans=75, factor=0.8)
        self.assertAlmostEqual(r["zestig"], 0.6)
        self.assertEqual(reken(status="i", kans=0, factor=0.8)["gw"][19], 0)
        week, gewoon = reken(factor=0.1, factor_gw=19), reken()          # rust in één week telt alleen die week
        self.assertLess(week["gw"][19], gewoon["gw"][19])
        self.assertEqual(week["gw"][20], gewoon["gw"][20])

    def test_vertrokken_blijft_nul(self):
        self.assertEqual(set(reken(status="u", kans=0, nieuws="Joined Roma permanently")["gw"].values()), {0})

    def test_twijfel_tussen_nul_en_fit(self):
        twijfel, fit = reken(status="d", kans=75)["gw"][19], reken()["gw"][19]
        self.assertTrue(0.2 * fit < twijfel < 0.9 * fit, (twijfel, fit))

    def test_terugkeer_over_de_jaarwisseling(self):
        self.assertEqual(M.terug_op("Expected back 10 Jan", date(2026, 12, 20)), date(2027, 1, 10))
        self.assertEqual(M.terug_op("Expected back 20 Dec", NU), date(2026, 12, 20))
        self.assertIsNone(M.terug_op("Unknown return date", NU))


class Punten(unittest.TestCase):
    def test_opbouw_telt_op(self):
        r = reken()
        self.assertAlmostEqual(sum(r["opbouw"]["delen"].values()), r["opbouw"]["punten"], 1)

    def test_bereik_ligt_om_de_verwachting(self):
        r = reken()
        self.assertTrue(r["laag"] <= r["gw"][19] <= r["hoog"] <= 20, r)

    def test_zwaardere_tegenstander_minder_punten(self):
        zwaar = {19: [dict(FX[19][0], xg=.8, xga=2.0, cs=13)]}
        self.assertLess(M.voorspel(LEER, speler(), zwaar, [19], NU)["gw"][19], reken()["gw"][19])

    def test_dubbel_en_leeg(self):
        r = M.voorspel(LEER, speler(), {19: FX[19] * 2}, [19, 20], NU)
        self.assertEqual(r["gw"][20], 0)
        self.assertAlmostEqual(r["gw"][19], 2 * reken()["gw"][19], 1)

    def test_bankzitter_laag(self):
        self.assertLess(reken(duels=[{"min": 0, "st": 0}] * 18, eigendom=.1, prijs=4.5)["gw"][19], 1)


class Kansen(unittest.TestCase):
    def test_kansen_passen_bij_elkaar(self):
        k = reken()["kansen"][19]
        self.assertTrue(0 < k["goal"] <= k["ga"] < 100, k)
        self.assertTrue(0 < k["tien"] < k["ga"], k)

    def test_twee_duels_geven_meer_kans(self):
        k = reken()["kansen"][19]
        self.assertEqual(M.samen(None, k), k)
        s = M.samen(k, k)
        self.assertTrue(k["goal"] < s["goal"] < 2 * k["goal"])
        self.assertAlmostEqual(s["xg"], 2 * k["xg"], 2)

    def test_afwezige_speler_krijgt_geen_kansen(self):
        self.assertNotIn(19, reken(status="i", kans=0).get("kansen") or {})

    def test_lopende_week(self):
        import dashboard
        v = {"19": {"xp": {"7": 5.1}, "prog": {"MCI": [["TOT", 1, "2027-01-03T16:30:00Z"]],
                                                  "LEE": [["EVE", 0, "2027-01-01T20:00:00Z"]]}}}
        self.assertEqual(dashboard.lopende_week(v, 20), {"gw": 19, "laatste": "2027-01-03T16:30:00Z", "xp": {"7": 5.1}})
        self.assertIsNone(dashboard.lopende_week(v, 19))


class Leren(unittest.TestCase):
    def test_kenmerken_passen_bij_het_model(self):
        self.assertEqual(len(M.kenmerken(VOL, "DEF", 5, 1, "a", None)), len(M.KENMERKEN))
        self.assertEqual(LEER["kenmerken"], M.KENMERKEN)

    def test_weigert_te_weinig_gegevens(self):
        self.assertEqual(L.leer({"per_gw": {}}, {"spelers": {}, "gws": []})["vooruit"], [])


def dash(**k):
    p = {"id": 7, "n": "Salah", "t": "LIV", "p": "MID", "c": 12.0, "own": 30.0, "status": "a",
         "speelkans": 100, "news": "", "gw": {"20": 5.5}, "onside": 5.1, "epn": 4.0}
    return dict({"gw": 20, "deadline_utc": "2027-01-06T18:00:00Z", "gegenereerd": "2027-01-06T17:40:00Z",
                 "model": {"regels": 1}, "db": [p]}, **k)


class Scorebord(unittest.TestCase):
    def test_na_de_deadline_niet_meer_vastzetten(self):
        self.assertEqual(V.bevries(dash())[1]["spelers"]["7"], {V.COMBI: 5.5, V.ONSIDE: 5.1, V.FPL: 4.0})
        self.assertEqual(V.bevries(dash(gegenereerd="2027-01-06T18:05:00Z")), (None, None))

    def test_bankzitters_tellen_als_misser(self):
        snap = {"spelers": {str(i): {V.COMBI: 4.0, V.ONSIDE: 2.0} for i in range(300)}}
        snap["spelers"].update({str(i): {V.COMBI: .2, V.ONSIDE: .1} for i in range(300, 400)})
        historie = {"gws": [5], "spelers": {str(i): {"5": {"pt": 4, "min": 90}} for i in range(150)}}
        s = V.afrekenen({"5": snap}, historie)["per_gw"]["5"][V.COMBI]
        self.assertEqual((s["n"], s["mae"], s["bias"], s["mae_speelde"]), (300, 2.0, 2.0, 0))

    def test_invoer_bewaart_wat_fpl_zelf_meldde(self):
        d = dash()
        d["db"][0].update(status="i", speelkans=0, news="Enkel (niet gemeld door FPL)")
        self.assertEqual(V.invoer_nu(d)["7"], ["MID", 12.0, 30.0, "a", 100, "LIV"])

    def test_onside_bestand_met_fpl_erbij(self):
        csv = ("gw,player_id,player_name,onside_xp,fpl_ep_next\n"
               "18,7,Salah,5.123,4.5\n18,8,Isak,,2.0\n")
        self.assertEqual(N.historie(csv)["per_gw"], {"18": {"7": [5.12, 4.5], "8": [None, 2.0]}})
        a = {"18": {"spelers": {"7": {V.COMBI: 6.0}}}}
        V.met_maatstaven(a, N.historie(csv))
        self.assertEqual(a["18"]["spelers"]["7"], {V.COMBI: 6.0, V.ONSIDE: 5.12, V.FPL: 4.5})


class Bewaking(unittest.TestCase):
    def test_oude_bron_met_verkeerde_spelers_valt_af(self):
        bs = {"elements": [{"id": i, "web_name": "Speler%d" % i, "now_cost": 50} for i in range(400)]}
        import time
        oud = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(time.time() - 48 * 3600))
        goed = {"opgehaald": oud, "spelers": {str(i): {"n": "Speler%d" % i} for i in range(400)}}
        fout = {"opgehaald": oud, "spelers": {str(i): {"n": "Ander%d" % (i + 1)} for i in range(400)}}
        self.assertTrue(bronnen.keur_spelerbron("x", goed, bs).ok)
        self.assertFalse(bronnen.keur_spelerbron("x", fout, bs).ok)


class FplBezig(unittest.TestCase):
    def test_zonder_teamgegevens_blijft_het_vorige_staan(self):
        self.assertTrue(C.fpl_bezig({"squad": [{"id": 1}], "entry": None}))
        self.assertFalse(C.fpl_bezig({"squad": [{"id": 1}], "entry": {"vrij": 1}}))


class Deadline(unittest.TestCase):
    D = 1_000_000.0

    def test_momenten_voor_en_na(self):
        nu, uit = self.D - 9 * 3600, []
        while True:
            m = deadline.volgende([self.D], nu)
            if m is None:
                break
            uit.append(round((self.D - m) / 60)); nu = m
        self.assertEqual(uit, [180, 60, 20, -45, -90])

    def test_ver_weg_en_voorbij(self):
        self.assertIsNone(deadline.volgende([self.D], self.D - 11 * 3600))
        self.assertIsNone(deadline.volgende([self.D], self.D + 2 * 3600))

    def test_geeft_het_over_als_het_te_lang_duurt(self):
        klok = [self.D - 9.9 * 3600]
        def slaap(s): klok[0] += s
        self.assertEqual(deadline.wacht(klok[0], lambda: [self.D], lambda: klok[0], slaap), "later")
        begin = klok[0]
        self.assertEqual(deadline.wacht(begin, lambda: [self.D], lambda: klok[0], slaap), "nu")
        self.assertAlmostEqual(self.D - klok[0], 3 * 3600, 0)

    def test_spits_krijgt_assists_uit_eigen_schoten(self):
        duels = [{"min": 90, "xg": 0.6, "xa": 0.0}] * 10
        spits, midden = (M.per90(duels, p, 8.0) for p in ("FWD", "MID"))
        zonder = spits["xa"] - M.SPITS_ASSIST / M.ASSIST * spits["xg"]
        self.assertTrue(0 < zonder < spits["xa"])
        self.assertLess(midden["xa"], spits["xa"])


if __name__ == "__main__":
    unittest.main()
