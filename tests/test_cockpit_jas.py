"""De cockpit op je telefoon: dezelfde pagina in een andere jas."""
import os, re, sys, unittest

HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HIER, "..", "scripts"))
import cockpit_jas
import dashboard


class Jas(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import json
        pad = os.path.join(HIER, "..", "data", "dashboard.json")
        with open(pad, encoding="utf-8") as f:
            cls.bron = dashboard.render_web(json.load(f))
        cls.html = cockpit_jas.jas(cls.bron)

    def test_een_document(self):
        self.assertEqual(self.html.lower().count("<!doctype html>"), 1)
        self.assertNotIn("fonts.googleapis.com", self.html)
        self.assertIn("cockpit.webmanifest", self.html)

    def test_dezelfde_paginas(self):
        ids = lambda h: set(re.findall(r'<section[^>]*\bid="([^"$]+)"', h))
        self.assertEqual(ids(self.bron) - ids(self.html), set())

    def test_live_en_aanvoerder_bij_mijn_team(self):
        for deel in ("teamkeus", "const CR=", ".lvveld", "bandkeuze"):
            self.assertTrue(deel in self.html, deel)
        self.assertIsNone(re.search(r"(?m)^(import|export) ", self.html))

    def test_geen_blauw_meer(self):
        """De jas is paars; het oude nachtblauw en lichtblauw horen er niet meer in."""
        for kleur in ("#071c3a", "#0e2b53", "#123461", "#8ed4ff"):
            self.assertNotIn(kleur, self.html.lower())

    def test_verzorgde_teksten(self):
        """Geen bestandsnamen, losse streepjes of onleesbare verlopen in beeld."""
        zicht = re.sub(r"/\*.*?\*/|<!--.*?-->", "", self.html, flags=re.S)
        for fout in (" \u2014 ", "transferplan.py \u00b7", "clubelo_ophalen.py", ">JIJ<", "linear-gradient(150deg,${k.hoofd},${k.acc})"):
            self.assertNotIn(fout, zicht, fout)

    def test_weekkeuze_kort(self):
        self.assertIn(">GW${g}</option>", self.html)

    def test_onderbalk(self):
        for naam in ("Team", "Transfers", "Spelers", "Data", "Meer"):
            self.assertIn(naam, self.html)
        self.assertIn("apnav", self.html)


if __name__ == "__main__":
    unittest.main()
