"""De loting van wat rivalen doen blijft binnen de regels van FPL."""
import os
import sys
import unittest

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "scripts"))
import rivaal_transfers as V  # noqa: E402

POS = ["GKP"] * 2 + ["DEF"] * 5 + ["MID"] * 5 + ["FWD"] * 3
SP = {i: {"n": str(i), "p": POS[i % 15], "t": "C%d" % (i % 20), "c": 5.0 + (i % 4) / 2, "status": "i" if i == 47 else "a",
          "gw": {g: 2.0 + i % 5 for g in range(20, 26)}} for i in range(60)}
M = {"squad": list(range(15)), "bank": 0.5, "vrij": 2, "chips": ["3xc", "bboost", "freehit", "wildcard"]}
OWN = {i: 10.0 for i in SP}


class Loting(unittest.TestCase):
    def setUp(self):
        self.K = V.kenmerken(SP, 20, {**OWN, 50: 30.0, 5: 4.0}, OWN)
        self.rng = np.random.default_rng(1)

    def test_regels(self):
        for _ in range(300):
            team, geld = list(M["squad"]), M["bank"]
            for u, b in V.loot(self.rng, M, SP, self.K):
                self.assertEqual(SP[u]["p"], SP[b]["p"])
                self.assertNotEqual(SP[u]["p"], "GKP")
                self.assertNotIn(b, team)
                self.assertEqual(SP[b]["status"], "a")
                team[team.index(u)] = b
                geld += SP[u]["c"] - SP[b]["c"]
            self.assertGreaterEqual(geld, -1e-6)
            self.assertEqual(len(set(team)), 15)
            self.assertLessEqual(max(sum(SP[i]["t"] == c for i in team) for c in {SP[i]["t"] for i in team}), 3)

    def test_volgt_de_massa(self):
        inn, weg = V.kansen(self.rng, M, SP, self.K)
        self.assertEqual(next(iter(inn)), 50)
        self.assertEqual(next(iter(weg)), 5)

    def test_scenarios(self):
        later = {"3xc": (13.0, 26), "bboost": (15.0, 36), "freehit": (20.0, 33), "wildcard": (22.0, 31)}
        scen = V.scenarios(self.rng, M, SP, self.K, list(range(20, 26)), later)
        self.assertEqual(len(scen), 28)
        self.assertEqual(sorted(s["kost"] for s in scen if s["kost"]), [13.0, 15.0, 20.0, 22.0])
        for s in scen:
            self.assertEqual((len(s["elf"]), len(set(s["elf"] + s["bank"]))), (11, 15))
        self.assertEqual(len(V.scenarios(self.rng, dict(M, chips=[]), SP, self.K, [20], {})), 24)


if __name__ == "__main__":
    unittest.main()
