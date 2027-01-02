import os, sys, unittest
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))
import bekers as B, transferplan as T

CLUBS = "AAA BBB CCC DDD EEE FFF GGG HHH".split()
TEAMS = {c: {"xgf": 70 - 6 * k, "xga": 35 + 5 * k} for k, c in enumerate(CLUBS)}
PAREN = [("AAA", "EEE"), ("BBB", "FFF"), ("CCC", "GGG"), ("DDD", "HHH")]
FX = {c: {} for c in CLUBS}
for g in (30, 33):
    for a, b in PAREN:
        FX[a][str(g)], FX[b][str(g)] = [[b, 1, 1.5, 1.0]], [[a, 0, 1.0, 1.5]]
BEKER = {"finale_gw": 30, "halve_finales": [["AAA", "HHH"], ["BBB", "CCC"]], "inhaal": {"anders": {"26": .5, "32": .5}}, "fa_halve_gw": 33, "fa_inhaal": {"36": 1}}


class Bekers(unittest.TestCase):
    def test_kans_op_de_finale(self):
        f = B.finale(BEKER, TEAMS)
        self.assertAlmostEqual(f["AAA"] + f["HHH"], 1)
        self.assertGreater(f["AAA"], .9)
        self.assertTrue(.5 < f["BBB"] < .75)
        self.assertEqual(B.finale(dict(BEKER, finalisten=["HHH", "CCC"]), TEAMS), {"HHH": 1, "CCC": 1})

    def test_punten_verdwijnen_niet_maar_verschuiven(self):
        s = {1: {"t": "AAA", "gw": {26: 4, 30: 6, 32: 5}}, 2: {"t": "DDD", "gw": {26: 4, 30: 6, 32: 5}}}
        v, k = B.verwacht(s, dict(BEKER, finalisten=["AAA", "BBB"]), FX, TEAMS), B.TWEEDE
        self.assertEqual({g: round(x, 6) for g, x in v[1]["gw"].items()}, {26: 4 + 3 * k, 30: 0, 32: 5 + 3 * k})
        self.assertEqual(v[2]["gw"], s[2]["gw"])
        self.assertEqual(s[1]["gw"][30], 6)                                     # het programma zelf verandert niet
        weg = {c: dict(FX[c], **{"30": []}) for c in FX}                        # FPL heeft het duel al verplaatst
        self.assertEqual(B.verwacht(s, BEKER, weg, TEAMS)[1]["gw"], s[1]["gw"])

    def test_loting(self):
        rng = np.random.default_rng(1)
        for _ in range(50):
            x = B.loot(rng, BEKER, FX, TEAMS, list(range(21, 39)))
            per = {g: [c for c, van, _n in x if van == g] for g in (30, 33)}
            self.assertEqual(len(per[30]), 4)
            self.assertTrue(len(per[33]) == len(set(per[33])) and len(per[33]) in (4, 6, 8))
        self.assertEqual(B.loot(rng, BEKER, FX, TEAMS, [34, 35]), [])

    def test_een_dubbele_week_maakt_bewaren_meer_waard(self):
        pos = ["GKP"] * 2 + ["DEF"] * 5 + ["MID"] * 5 + ["FWD"] * 3
        S = {i: {"n": str(i), "t": CLUBS[i % 8], "p": pos[i % 15], "c": 5.0, "gw": {g: 2 + (i % 7) * .5 for g in range(21, 39)}} for i in range(60)}
        w = lambda lot: T.latere_waarde(S, list(range(15)), 2.0, list(range(21, 39)), lambda r: lot, np.random.default_rng(0), keer=8)
        niets, dubbel = w([]), w([(c, 30, 26) for c in CLUBS[:4]])
        som = lambda x: x["3xc"][0] + x["bboost"][0]
        self.assertGreater(som(dubbel), som(niets) * 1.2)
        self.assertEqual(niets["freehit"], (0.0, None))
        self.assertEqual(dubbel["freehit"][1], 30)
        self.assertNotEqual(dubbel["3xc"][1], dubbel["bboost"][1])

    def test_kompas(self):
        pos = ["GKP"] * 2 + ["DEF"] * 5 + ["MID"] * 5 + ["FWD"] * 3
        gws = list(range(21, 39))
        S = {i: {"n": str(i), "t": CLUBS[i % 8], "p": pos[i % 15], "c": 5.0, "gw": {g: 2 + (i % 7) * .5 for g in gws}} for i in range(60)}
        per = {}
        T.latere_waarde(S, list(range(15)), 2.0, gws, lambda r: [(c, 30, 26) for c in CLUBS[:4]], np.random.default_rng(0), keer=8, kompas=per)
        for k in ("3xc", "bboost", "freehit"):
            self.assertEqual(len(per[k]["punten"]), 18)
            self.assertEqual(sum(per[k]["zeker"]), 100)
        self.assertEqual(per["3xc"]["punten"].index(max(per["3xc"]["punten"])), gws.index(26))
        c = sorted(FX)[0]
        fx = {x: {str(g): [["AAA", 1, 1]] for g in gws} for x in FX}
        fx[c]["26"] = [["AAA", 1, 1]] * 2
        fx[c]["30"] = []
        uit = T.chipkompas(["3xc"], per, gws, fx, BEKER, TEAMS, keer=40)
        self.assertEqual(list(uit["chips"]), ["3xc"])
        w = {x["gw"]: x for x in uit["weken"]}
        self.assertEqual((w[26]["dubbel"], w[30]["leeg"], w[27]["dubbel"]), ([c], [c], []))
        self.assertEqual((w[30]["kans_leeg"], w[24]["kans_dubbel"]), (100, 0))


if __name__ == "__main__":
    unittest.main()
