import os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))
import chips

POS = ["GKP"] + ["DEF"] * 4 + ["MID"] * 4 + ["FWD"] * 2 + ["GKP", "DEF", "MID", "FWD"]


def man(ids, chip=None, pt=None, cap=2):
    pt = pt or {}
    return {"entry": 1, "chip": chip, "vice": ids[2], "straf": 0, "picks": [
        {"id": i, "n": str(i), "t": "ARS", "p": POS[k], "basis": k < 11, "cap": i == cap, "pt": pt.get(i, 2), "min": 90}
        for k, i in enumerate(ids)]}


def hist(gws, pt=None, weg=()):
    return {"spelers": {str(i): {str(g): {"min": 0 if (i, g) in weg else 90, "pt": 0 if (i, g) in weg else (pt or {}).get(i, 2)}
                                 for g in gws} for i in range(1, 40)}}


def arch(weken):
    return {"gameweeks": {str(g): {"managers": [m]} for g, m in weken.items()}}


A = list(range(1, 16))
B = [20] + A[1:]      # speler 1 eruit, speler 20 erin


class Chips(unittest.TestCase):
    def test_captain_en_bank(self):
        r = chips.chips(arch({1: man(A, "3xc", {2: 13}), 2: man(A, "bboost", {12: 6, 13: 1, 14: 0, 15: 9})}), hist([1, 2]))
        self.assertEqual([x["winst"] for x in r], [13, 16])

    def test_free_hit_tegen_oude_team_met_automatische_wissel(self):
        # Speler 3 speelde niet: in het oude team valt speler 13 in (2 punten).
        w = arch({1: man(A), 2: man(B, "freehit", {20: 10}), 3: man(A)})
        r = chips.chips(w, hist([1, 2, 3], {20: 10}, {(3, 2)}))
        self.assertEqual(r[0]["oud"], 24)
        self.assertEqual(r[0]["winst"], 32 - 24)

    def test_wildcard_vier_weken_zonder_free_hit(self):
        w = arch({1: man(A), **{g: man(B, "wildcard" if g == 2 else "freehit" if g == 3 else None, {20: 5}) for g in range(2, 8)}})
        r = next(x for x in chips.chips(w, hist(range(1, 8), {20: 5})) if x["chip"] == "wildcard")
        self.assertEqual((r["weken"], r["winst"]), (3, 9))

    def test_verkocht_telt_free_hit_en_terugkeer_niet(self):
        w = {1: man(A), 2: man(B, "freehit"), 3: man(A)}
        self.assertEqual(chips.verkocht(arch(w), hist([1, 2, 3])), {})
        w = {1: man(A), 2: man(B), 3: man(B)}
        self.assertEqual(chips.verkocht(arch(w), hist([1, 2, 3], {1: 4}))["1"], {"id": 1, "n": "1", "t": "ARS", "gw": 2, "pt": 8})
        self.assertEqual(chips.verkocht(arch({**w, 4: man(A)}), hist([1, 2, 3, 4]))["1"]["id"], 20)

    def test_lopende_week_telt_niet(self):
        w = arch({1: man(A, "3xc", {2: 9})})
        w["gameweeks"]["1"]["voorlopig"] = True
        self.assertEqual(chips.helft(w, hist([1])), {"chips": [], "ex": {}})


if __name__ == "__main__":
    unittest.main()
