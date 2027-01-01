import json, os, sys, tempfile, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))
import odds_verwerk as O, onside_ophalen as N, opta, voetbaldata_ophalen as V

ODDS = ("Div,Date,Time,HomeTeam,AwayTeam,B365H,B365D,B365A,AvgH,AvgD,AvgA,Avg>2.5,Avg<2.5\n"
        "E0,02/01/2027,15:00,Arsenal,Ipswich,1.17,8,15,1.16,7.61,14.19,1.41,2.79\n"
        "E0,02/01/2027,15:00,Liverpool,Coventry,1.25,6.25,12,,,,,\n"
        "E0,02/01/2027,15:00,Onbekend FC,Hull,2,3,4,2,3,4,2,2\n"
        "SP1,02/01/2027,15:00,Girona,Betis,2,3,4,2,3,4,2,2\n")
XG = ("Div,Date,Time,HomeTeam,AwayTeam,FTHG,FTAG,HxG,AxG\n"
      "E0,21/08/2026,20:00,Arsenal,Coventry,3,0,1.88,0.2\nE0,22/08/2026,15:00,Hull,Arsenal,1,1,,\n")


class Voetbaldata(unittest.TestCase):
    def test_odds(self):
        duels, onbekend = V.lees_odds(ODDS)
        self.assertEqual([(d["thuis"], d["uit"]) for d in duels], [("ARS", "IPS"), ("LIV", "COV")])
        self.assertEqual(duels[0]["odds"]["over"], 1.41)
        self.assertEqual(duels[1]["odds"], {"thuis": 1.25, "gelijk": 6.25, "uit": 12})
        self.assertEqual(len(onbekend), 1)

    def test_totaal_klopt_met_de_markt(self):
        import math
        lh, la = O.los_op_totaal(.6, .2, .55)
        t = lh + la
        self.assertAlmostEqual(1 - math.exp(-t) * (1 + t + t * t / 2), .55, 4)
        w, _, v = O.uitkomstkansen(lh, la)
        self.assertAlmostEqual(w - v, .4, 3)

    def test_xg_slaat_duel_zonder_meting_over(self):
        per, _, n = V.lees_xg(XG)
        self.assertEqual(n, 1)
        self.assertEqual(per["COV"][0]["xga"], 1.88)
        self.assertNotIn("HUL", per)

    def test_seizoen(self):
        import time
        self.assertEqual(V.seizoen(time.strptime("2027-01-01", "%Y-%m-%d")), "2627")
        self.assertEqual(V.seizoen(time.strptime("2027-08-01", "%Y-%m-%d")), "2728")

    def test_ploegsterkte_mengt_dit_seizoen(self):
        oud = opta.STATE
        with tempfile.TemporaryDirectory() as m:
            os.symlink(os.path.join(oud, "opta_teams.tsv"), os.path.join(m, "opta_teams.tsv"))
            opta.STATE = m
            try:
                vorig = opta.laad_teams()["ARS"]
                d = {"opp": "COV", "thuis": True, "datum": "x", "xg": 3.0, "xga": 0.0, "g": 3, "ga": 0}
                with open(os.path.join(m, "team_xg.json"), "w") as f:
                    json.dump({"per_club": {"ARS": [d] * 8}}, f)
                nu = opta.laad_teams()["ARS"]
            finally:
                opta.STATE = oud
        self.assertAlmostEqual(nu["xgf"], (vorig["xgf"] + 114) / 2, 0)
        self.assertAlmostEqual(nu["xga"], vorig["xga"] / 2, 0)

    def test_onside_neemt_de_nieuwste_gameweek(self):
        k = "gw,deadline_utc,captured_at,model_version,player_id,player_name,onside_xp,fpl_ep_next\n"
        d = N.lees(k + "18,a,2026-12-25T10:00:00.000Z,v7,1,Raya,3.1,4\n19,a,2026-12-30T15:59:07.877Z,v7,1,Raya,4.27,4\n")
        self.assertEqual((d["gw"], d["spelers"]["1"]["xp"], d["opgehaald"]), (19, 4.27, "2026-12-30T15:59:07"))


if __name__ == "__main__":
    unittest.main()
