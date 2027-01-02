import datetime as dt, os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))
import odds_api_ophalen as A, odds_verwerk as O

T = lambda s: dt.datetime.fromisoformat(s + "+00:00")
M = {"arsenal": "ARS", "ars": "ARS", **A.HANDMATIG}
BOEK = lambda *m: {"markets": list(m)}
H2H = lambda h, g, u: {"key": "h2h", "outcomes": [{"name": "Arsenal", "price": h}, {"name": "Ipswich Town", "price": u}, {"name": "Draw", "price": g}]}
TOT = lambda punt, o, u: {"key": "totals", "outcomes": [{"name": "Over", "price": o, "point": punt}, {"name": "Under", "price": u, "point": punt}]}


def speler(i, voor, achter, web):
    return i, A.woorden(voor + " " + achter), A.woorden(web)


CLUB = [speler(1, "Martin", "Ødegaard", "Ødegaard"), speler(2, "Gabriel", "dos Santos Magalhães", "Gabriel"),
        speler(3, "Gabriel Fernando", "de Jesus", "G.Jesus"), speler(4, "Bukayo", "Saka", "Saka"), speler(5, "Ben", "Johnson", "B.Johnson"),
        speler(6, "Brennan", "Johnson", "Johnson")]


class OddsApi(unittest.TestCase):
    def test_duel(self):
        w = {"id": "x", "home_team": "Arsenal", "away_team": "Ipswich Town", "commence_time": "2027-01-06T20:00:00Z",
             "bookmakers": [BOEK(H2H(1.2, 7, 14), TOT(2.5, 1.5, 2.6)), BOEK(H2H(1.3, 6, 12), TOT(3.5, 2.5, 1.5)),
                            BOEK({"key": "h2h", "outcomes": [{"name": "Arsenal", "price": 9}]})]}
        duels, mis = A.verwerk([w, {"home_team": "Onbekend", "away_team": "Arsenal"}], M)
        self.assertEqual(duels[0]["odds"], {"thuis": 1.25, "gelijk": 6.5, "uit": 13, "over": 1.5, "onder": 2.6})   # lijn 3,5 en halve markt tellen niet
        self.assertEqual((duels[0]["bookmakers"], duels[0]["met_totaal"], len(mis)), (2, 1, 1))

    def test_namen(self):
        wie = lambda n: A.naar_speler(n, CLUB)
        self.assertEqual([wie(n) for n in ("Martin Odegaard", "Gabriel Magalhaes", "Gabriel Jesus", "Bukayo Saka", "Brennan Johnson", "Ben Johnson")], [1, 2, 3, 4, 6, 5])
        self.assertIsNone(wie("Erling Haaland"))

    def test_spelers(self):
        w = {"bookmakers": [BOEK({"key": "player_goal_scorer_anytime", "outcomes": [{"name": "Yes", "description": "Bukayo Saka", "price": p}, {"name": "Yes", "description": "Wie Dan", "price": 5}]}) for p in (2.4, 2.6)]
             + [BOEK({"key": "player_assists", "outcomes": [{"name": "Over", "description": "Bukayo Saka", "price": 3, "point": .5}, {"name": "Over", "description": "Bukayo Saka", "price": 13, "point": 1.5}]})]}
        s, mis = A.verwerk_spelers(w, "ARS", "IPS", {"ARS": CLUB})
        self.assertEqual(s, {"4": {"goal": 2.5, "assist": 3, "n": 2}})
        self.assertEqual(len(mis), 1)

    def test_credits(self):
        """Een maand van verversingen om het halfuur, met een deadline per week, blijft onder de 500."""
        nu, laatst, sp, kost = T("2027-01-02T00:00:00"), None, {}, 0
        for k in range(30 * 48):
            n = nu + dt.timedelta(minutes=30 * k)
            dl = next(d for d in (T("2027-01-05T18:00:00") + dt.timedelta(days=7 * j) for j in range(9)) if d > n)
            if A.duels_nodig(n, laatst, dl):
                laatst, kost = n, kost + 2
            if A.spelers_nodig(n, sp.get(dl), dl):
                sp[dl], kost = n, kost + 20
        self.assertLess(kost, 420)
        self.assertEqual(len(sp), 4)
        self.assertTrue(all((d - t).total_seconds() <= 4 * 3600 for d, t in sp.items()))

    def test_over_football_data_heen(self):
        ruw = {"_bron": "football-data.co.uk", "_opgehaald": "2027-01-03T08:00:00Z", "duels": [
            {"thuis": "ARS", "uit": "IPS", "datum": "06/01/2027", "tijd": "20:00", "odds": {"thuis": 1.3, "gelijk": 6, "uit": 11, "over": 1.5, "onder": 2.6}},
            {"thuis": "HUL", "uit": "LEE", "odds": {"thuis": 3, "gelijk": 3, "uit": 2.5}}]}
        api = {"_opgehaald": "2027-01-03T10:00:00Z", "duels": [{"id": "x", "thuis": "ARS", "uit": "IPS", "aftrap": "2027-01-06T20:00:00Z", "odds": {"thuis": 1.2, "gelijk": 7, "uit": 13}},
                                                                 {"id": "y", "thuis": "CHE", "uit": "LIV", "aftrap": "2027-01-16T15:00:00Z", "odds": {"thuis": 2.5, "gelijk": 3.5, "uit": 2.7, "over": 1.7, "onder": 2.1}}]}
        s = O.samen(ruw, api, T("2027-01-03T11:00:00"))
        self.assertEqual([d["odds"].get("thuis") for d in s["duels"]], [1.2, 3, 2.5])
        self.assertEqual(s["duels"][0]["odds"]["over"], 1.5)                     # de markt voor goals blijft
        self.assertEqual(s["duels"][2]["datum"], "16/01/2027")
        self.assertIs(O.samen(ruw, api, T("2027-01-05T11:00:00")), ruw)          # te oud
        self.assertIs(O.samen(ruw, {}, T("2027-01-03T11:00:00")), ruw)


if __name__ == "__main__":
    unittest.main()
