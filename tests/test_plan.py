"""Het ene plan: planner, rivalen, naspelen en wat transferplan.py ervan maakt."""
import copy
import os
import sys
import unittest

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))
import naspelen as N
import planner as P
import rivalen as R
import transferplan as T

GWS = [20, 21, 22, 23]


def wereld():
    """Veertig spelers bij tien clubs; iedereen uit 1..15 zit in het team."""
    pos = ["GKP"] * 2 + ["DEF"] * 5 + ["MID"] * 5 + ["FWD"] * 3
    sp = {}
    for i in range(1, 61):
        p = pos[(i - 1) % 15]
        sp[i] = {"n": "S%d" % i, "p": p, "t": "C%02d" % (i * 7 % 20), "c": 5.0, "status": "a",
                 "gw": {g: 2.0 + (i * 13 % 10) / 10 for g in GWS}}
    return sp, list(range(1, 16))


class Planner(unittest.TestCase):
    def setUp(self):
        self.sp, self.team = wereld()
        self.ik = {"squad": self.team, "bank": 0.0, "vrij": 1, "chips": [], "vers": []}
        self.xp = {i: s["gw"] for i, s in self.sp.items()}

    def los(self, **kw):
        return P.los(self.sp, self.xp, set(self.team), self.ik["bank"], 1, GWS, **kw)

    def test_elk_plan_klopt(self):
        for kw in ({}, {"rollen": True}, {"chips": ("wildcard",), "vast": {"wildcard": 21}}):
            ik = dict(self.ik, chips=list(kw.get("chips", [])))
            r = self.los(**kw)
            self.assertEqual(T.klopt(self.sp, ik, r["plan"]), [], kw)
        self.assertEqual(self.los(rollen=True)["plan"][0]["in_id"], [])

    def test_geen_keeper_zonder_wildcard(self):
        self.sp[16]["gw"] = {g: 15.0 for g in GWS}        # een keeper die alles beter doet
        r = self.los()
        self.assertNotIn(16, [i for w in r["plan"] for i in w["in_id"]])

    def test_niet_heen_en_weer(self):
        for g in GWS:                                     # twee spelers die om de week de beste zijn
            self.sp[23]["gw"][g] = 14.0 if g % 2 else 1.0
            self.sp[24]["gw"][g] = 1.0 if g % 2 else 14.0
        r = self.los()
        erin = [i for w in r["plan"] for i in w["in_id"]]
        uit = [i for w in r["plan"] for i in w["uit_id"]]
        self.assertFalse(set(erin) & set(uit))

    def test_net_gekocht_blijft(self):
        slecht = min((i for i in self.team if self.sp[i]["p"] == "MID"), key=lambda i: self.sp[i]["gw"][20])
        self.sp[23]["gw"] = {g: self.sp[slecht]["gw"][g] + 1.2 for g in GWS}
        for i in self.sp:
            if i > 15 and i != 23:
                self.sp[i]["gw"] = {g: 0.1 for g in GWS}
        self.assertTrue(self.los()["plan"][0]["in_id"])
        self.assertFalse(self.los(niet_weg={i: 50.0 for i in self.team})["plan"][0]["in_id"])

    def test_klopt_ziet_fouten(self):
        goed = self.los(rollen=True)["plan"]
        for doe, zin in ((lambda w: w.update(cap=99), "aanvoerder"), (lambda w: w.update(chip="bboost"), "is er niet meer"),
                         (lambda w: w.update(uit_id=[1], in_id=[16]), "keeperstransfer")):
            plan = copy.deepcopy(goed)
            doe(plan[0])
            self.assertIn(zin, "; ".join(T.klopt(self.sp, self.ik, plan)))
        duur = dict(self.sp, **{})
        duur[23] = dict(self.sp[23], c=9.0)
        plan = copy.deepcopy(goed)
        plan[0].update(uit_id=[8], in_id=[23])
        self.assertIn("te kort", "; ".join(T.klopt(duur, self.ik, plan)))

    def test_vorig_plan(self):
        oud = T.rijen(self.sp, self.los()["plan"])
        nieuw = T.vorig_plan(self.sp, self.ik, oud, GWS)
        self.assertEqual([w["in_id"] for w in nieuw], [w["in_id"] for w in oud])
        anders = dict(self.ik, squad=[i for i in self.team if i != 15] + [30])
        anders_oud = [dict(oud[0], uit_id=[15], in_id=[45])] + oud[1:]
        self.assertIsNone(T.vorig_plan(self.sp, anders, anders_oud, GWS))     # hij deed iets anders
        self.assertIsNone(T.vorig_plan(self.sp, self.ik, oud[1:], GWS))


class Rivalen(unittest.TestCase):
    def test_beleid_is_een_geldig_seizoen(self):
        sp, team = wereld()
        ik = {"squad": team, "bank": 1.0, "vrij": 3, "chips": ["wildcard"], "vers": []}
        plan = T.doorspelen(sp, [], ik, GWS, wildcard=22)
        self.assertEqual(T.klopt(sp, ik, plan), [])
        self.assertEqual([w["chip"] for w in plan], [None, None, "wildcard", None])

    def test_vrije_transfers(self):
        self.assertEqual(T.vrije_transfers([(0, None), (0, None)]), 3)
        self.assertEqual(T.vrije_transfers([(0, None), (9, "wildcard"), (1, None)]), 2)
        self.assertEqual(T.vrije_transfers([(0, None)] * 9), 5)
        self.assertEqual(T.vrije_transfers([(3, None)]), 1)

    def test_chips_van_de_tweede_helft(self):
        self.assertEqual(T.chips_over([("wildcard", 4), ("bboost", 19)]), list(P.CHIPS))
        self.assertNotIn("freehit", T.chips_over([("freehit", 24)]))

    def test_free_hit_keert_terug(self):
        sp, team = wereld()
        week = lambda ids, chip: {"managers": [{"entry": 1, "transfers": 0, "chip": chip, "bank": 2.0, "picks": [{"id": i} for i in ids]}]}
        d = {"gw": 20, "league": {"rijen": [{"entry": 1, "team": "A", "totaal": 900, "ik": False}]}}
        m = T.managers(d, {"gameweeks": {"18": week(team, None), "19": week(range(31, 46), "freehit")}}, sp)[0]
        self.assertEqual(m["squad"], team)


class Naspelen(unittest.TestCase):
    def setUp(self):
        self.sp, self.team = wereld()
        for s in self.sp.values():
            s.update(p90={"xg": .3, "xa": .2, "dc": 6, "bo": .3, "sv": 3}, vol=84, basis=1.4, duels={})
        clubs = sorted({s["t"] for s in self.sp.values()})
        self.fx = {c: {} for c in clubs}
        for g in GWS:
            for a, b in zip(clubs[::2], clubs[1::2]):
                self.fx[a][g] = [{"opp": b, "thuis": True, "xg": 1.6, "xga": 1.1}]
                self.fx[b][g] = [{"opp": a, "thuis": False, "xg": 1.1, "xga": 1.6}]
        for s in self.sp.values():
            s["duels"] = {g: [[self.fx[s["t"]][g][0]["opp"], int(self.fx[s["t"]][g][0]["thuis"]), .9, .8]] for g in GWS}
        self.sim = N.speel(self.sp, self.fx, GWS, 3000, 1)

    def test_gemiddelde_is_de_verwachting(self):
        for i in (1, 5, 9, 14):
            self.assertAlmostEqual(float(self.sim["punten"][:, self.sim["plek"][i], 0].mean()), self.sp[i]["gw"][20], places=1)
        self.assertAlmostEqual(float(self.sim["mee"].mean()), .9, places=1)

    def test_clean_sheet_hangt_samen(self):
        """Twee verdedigers van dezelfde club scoren samen; de aanval van de tegenstander juist andersom."""
        clubs = {}
        for i, s in self.sp.items():
            clubs.setdefault(s["t"], []).append(i)
        k = self.sim["plek"]
        kor = lambda a, b: np.corrcoef(self.sim["punten"][:, k[a], 0], self.sim["punten"][:, k[b], 0])[0, 1]
        a = next(i for i, s in self.sp.items() if s["p"] == "DEF")
        tegen = self.fx[self.sp[a]["t"]][20][0]["opp"]
        aanval = [i for i in clubs[tegen] if self.sp[i]["p"] in ("MID", "FWD")]
        if aanval:
            self.assertLess(kor(a, aanval[0]), 0)

    def test_wissels_band_en_chips(self):
        elf = P.opstelling(self.sp, {i: s["gw"] for i, s in self.sp.items()}, self.team, 20)
        rij = dict(elf, chip=None, hits=0)
        sim = copy.deepcopy(self.sim)
        k = sim["plek"]
        sim["mee"][:], sim["punten"][:] = True, 1.0
        self.assertTrue((N.weekscore(sim, self.sp, rij, 0) == 12).all())
        self.assertTrue((N.weekscore(sim, self.sp, dict(rij, hits=1), 0) == 8).all())
        self.assertTrue((N.weekscore(sim, self.sp, dict(rij, chip="3xc"), 0) == 13).all())
        self.assertTrue((N.weekscore(sim, self.sp, dict(rij, chip="bboost"), 0) == 16).all())
        sim["mee"][:, k[elf["cap"]]], sim["punten"][:, k[elf["cap"]]] = False, 0.0
        self.assertTrue((N.weekscore(sim, self.sp, rij, 0) == 12).all())      # bank en reserve vallen in

    def test_kansen_tellen_op(self):
        r = np.random.default_rng(1)
        k = N.plekken({i: r.normal(100 + i, 10, 5000) for i in range(4)})
        self.assertAlmostEqual(sum(v["een"] for v in k.values()), 1.0, places=6)
        self.assertGreater(k[3]["een"], k[0]["een"])


class Advies(unittest.TestCase):
    def test_afwijken_alleen_als_het_echt_helpt(self):
        rij = lambda drie, een=.03, punten=2400: np.stack([np.full(8, een), drie, np.full(8, punten)], axis=1)
        basis = np.full(8, .20)
        wisselend = basis + np.array([.14, -.10, .12, -.10, .14, -.10, .06, 0])     # gemiddeld beter, maar toeval
        klein, echt = basis + .007, basis + .024 + np.linspace(-.008, .008, 8)
        e = {"punten": rij(basis), "a": rij(wisselend), "b": rij(klein)}
        self.assertEqual(T.kies(e, e)[0], "punten")
        e["d"] = rij(echt + .05, .015)                                              # kost te veel kans op de titel
        self.assertEqual(T.kies(e, e)[0], "punten")
        e["f"] = rij(echt + .05, punten=2397)                                       # kost te veel punten
        self.assertEqual(T.kies(e, e)[0], "punten")
        e["c"] = rij(echt, .025)
        self.assertEqual(T.kies(e, e)[0], "c")

    def test_bewaarde_wildcard_krijgt_verse_kennis(self):
        plan = lambda g: [{"gw": w, "chip": "wildcard" if w == g else None} for w in range(20, 32)]
        self.assertEqual([round(T.verse_kennis(plan(g)), 1) for g in (20, 21, 23, 29, 99)], [0, 3.3, 9.9, 9.9, 0])

    def test_voor_de_curve(self):
        sp, team = wereld()
        sp[23]["gw"], sp[24]["gw"] = {g: 6.0 for g in GWS}, {g: 6.5 for g in GWS}
        d = {"gw": 20, "alle_gws": GWS, "db": [{"id": i, "own": 10.0} for i in sp]}
        teams = [{"ik": True, "squad": team}] + [{"ik": False, "squad": [24]} for _ in range(3)]
        plan = [{"gw": 21, "in_id": [23], "chip": None}]
        r = T.voor_de_curve(d, sp, teams, plan, {"per_gw": {"19": {str(i): ["MID", 5, 9.0] for i in sp}}})
        self.assertEqual((r[0]["id"], r[0]["erin"], r[0]["heeft"], r[0]["groei"]), (23, 21, 0, 1.0))
        self.assertFalse({x["id"] for x in r} & ({24} | set(team)))             # drie rivalen hebben 24 al
        self.assertEqual(T.voor_de_curve(d, sp, teams, plan, {"per_gw": {"19": {str(i): ["MID", 5, 12.0] for i in sp}}}), [])

    def test_chip_nu(self):
        sp, team = wereld()
        ik = {"squad": team, "bank": 2.0, "chips": ["3xc", "bboost", "wildcard"]}
        plan = T.doorspelen(sp, [], dict(ik, vrij=1, chips=[]), GWS)
        uit = T.chip_nu(sp, ik, plan, {"wildcard20": plan})
        self.assertEqual(set(uit), {"3xc", "bboost", "wildcard"})
        self.assertEqual((uit["3xc"][0]["chip"], plan[0]["chip"], uit["3xc"][1:]), ("3xc", None, plan[1:]))
        self.assertEqual(T.chip_nu(sp, ik, [dict(plan[0], chip="bboost")] + plan[1:], {}), {})

    def test_meter_van_de_lopende_week_blijft(self):
        oud = {"meter": {"gw": 20, "rest": {"m": [1]}}}
        self.assertEqual(T.lopende_meter({"gw": 21, "lopend": {"gw": 20}}, oud)["gw"], 20)
        self.assertEqual(T.lopende_meter({"gw": 21, "lopend": {"gw": 20}}, {"meter": {"gw": 21, "rest": {}}, "meter_live": oud["meter"]})["gw"], 20)
        self.assertIsNone(T.lopende_meter({"gw": 20, "lopend": {"gw": 19}}, oud))
        self.assertIsNone(T.lopende_meter({"gw": 21}, {}))

    def test_terugblik(self):
        pos = {str(i): p for i, p in enumerate(["GKP"] * 2 + ["DEF"] * 5 + ["MID"] * 5 + ["FWD"] * 3, 1)}
        elf, bank = [1, 3, 4, 5, 6, 8, 9, 10, 11, 13, 14], [7, 12, 15, 2]
        h = {"gws": [20], "spelers": {str(i): {"20": {"pt": 2, "min": 90}} for i in range(1, 16)}}
        h["spelers"]["8"]["20"] = {"pt": 10, "min": 90}
        h["spelers"]["3"]["20"] = {"pt": 0, "min": 0}
        st = {"20": {"elf": elf, "bank": bank, "pos": pos, "aanvoerder": 8, "vice": 9, "in": [], "uit": [], "hits": 0}}
        picks = [{"id": i, "basis": i in elf, "cap": i == 9, "pt": h["spelers"][str(i)]["20"]["pt"]} for i in range(1, 16)]
        a = {"gameweeks": {"20": {"managers": [{"ik": True, "punten": 32, "straf": 0, "chip": None, "picks": picks}]}}}
        r = T.terugblik(st, h, a)[0]
        self.assertEqual((r["advies"], r["jij"], r["verschil"], r["door"], r["waardoor"]), (40, 32, 8, 8, "aanvoerder"))
        self.assertEqual(T.terugblik(st, dict(h, voorlopig=[20]), a), [])


if __name__ == "__main__":
    unittest.main()
