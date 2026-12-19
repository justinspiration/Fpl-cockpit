import unittest
from scripts.awards import meting


class MetingTest(unittest.TestCase):
    def test_nulliters_geen_afgekorte_namenlijst(self):
        picks = [dict(id=i, t="ABC", n=f"Naam{i}", p="MID", pt=2 if i<9 else 3,
                      basis=True, cap=i==0, min=90) for i in range(11)]
        r = meting(1, [dict(entry=1, picks=picks, punten=26, waarde=100)])["nullen"]
        self.assertEqual(r["waarden"]["1"], 9)
        self.assertEqual(r["detail"]["1"], "9 spelers: " + ", ".join(p["n"] for p in picks[:9]))

    def test_onbekende_verkoop_behoudt_andere_prijzen(self):
        speler = dict(id=1, t="ABC", n="Test", p="DEF", pt=6, basis=True, cap=True, min=90)
        manager = dict(entry=1, picks=[speler], waarde=100, punten=42, straf=4)
        vorige = {"1": {2: dict(speler, id=2)}}
        resultaat = meting(2, [manager], vorige, {"1": {"2": {"uit": {"bonus": 2, "clean_sheets": 4}}}})
        self.assertNotIn("1", resultaat["transfer"]["waarden"])
        for sleutel, waarde in dict(score=38, bonus=2, muur=6, bandfout=0, waarde=100).items():
            self.assertEqual(resultaat[sleutel]["waarden"]["1"], waarde)

    def test_achterlinie(self):
        picks = [dict(id=i, t="ABC", n=str(i), p=pos, pt=pt, basis=i!=5, cap=i==1, min=90)
                 for i,(pos,pt) in enumerate([("GKP",6),("DEF",8),("DEF",8),("DEF",-1),("MID",9),("DEF",10)])]
        r=meting(1,[dict(entry=1,picks=picks,punten=38,waarde=100)])["muur"]
        self.assertEqual(r["waarden"]["1"],21)
        self.assertEqual(len(r["linie"]["1"]),4)
