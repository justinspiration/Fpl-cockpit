import unittest
from scripts.awards import meting


class MetingTest(unittest.TestCase):
    def test_onbekende_verkoop_behoudt_andere_prijzen(self):
        speler = dict(id=1, t="ABC", n="Test", p="DEF", pt=6, basis=True, cap=True, min=90)
        manager = dict(entry=1, picks=[speler], waarde=100, punten=42, straf=4)
        vorige = {"1": {2: dict(speler, id=2)}}
        resultaat = meting(2, [manager], vorige, {"1": {"2": {"uit": {"bonus": 2, "clean_sheets": 4}}}})
        self.assertNotIn("1", resultaat["transfer"]["waarden"])
        for sleutel, waarde in dict(score=38, bonus=2, muur=4, bandfout=0, waarde=100).items():
            self.assertEqual(resultaat[sleutel]["waarden"]["1"], waarde)
