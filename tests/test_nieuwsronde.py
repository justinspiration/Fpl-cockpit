import datetime as dt, os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))
import nieuwsronde as N

NU = dt.datetime(2027, 1, 5, 14, 0, tzinfo=dt.timezone.utc)
D = {"gw": 20, "db": [{"id": 1, "n": "Saka", "t": "ARS", "status": "d", "news": "Knock", "p60": 60}, {"id": 2, "n": "Hill", "t": "BOU", "status": "a", "news": "", "p60": 95}],
     "transferplan": {"meter": {"teams": [{"ik": False, "elf": [1, 2], "bank": []}, {"ik": True, "elf": [2], "bank": []}]}}}
B = {"bron": "https://voorbeeld.nl/nieuws", "datum": "2027-01-04"}
GOED = {"clubs": {"ARS": B, "BOU": B}, "spelers": {"Saka|ARS": dict(B, minuten_factor=.4, reden="Trainer: hoogstens invaller", gw=20)}}


class Nieuwsronde(unittest.TestCase):
    def test_wie_moet_je_nakijken(self):
        self.assertEqual([[x[1] for x in rij] for rij in N.wie(D).values()], [["Saka"], ["Hill"]])

    def test_keuren(self):
        k = lambda **x: N.keur({**GOED, **x}, D, NU.date())
        self.assertEqual(k(), [])
        self.assertEqual(k(clubs={"ARS": B}), ["BOU ontbreekt"])
        self.assertEqual(len(k(clubs={"ARS": dict(B, datum="2026-12-20"), "BOU": {"datum": "2027-01-04"}})), 2)
        self.assertEqual(len(k(spelers={"Sakka|ARS": dict(B, minuten_factor=4, gw=19)})), 4)

    def test_zetten(self):
        oud = {"_doel": "x", "spelers": {"rust|ARS": {"gw": 19}, "rol|ARS": {"datum": "2026-12-31"}}}
        v = N.zet(oud, GOED, D, NU)
        self.assertEqual(list(v["spelers"]), ["rol|ARS", "Saka|ARS"])
        self.assertEqual((v["_doel"], v["nieuwsronde"]["gw"], v["nieuwsronde"]["klaar_op"]), ("x", 20, "2027-01-05T14:00Z"))


if __name__ == "__main__":
    unittest.main()
