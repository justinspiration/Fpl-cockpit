"""Tests voor de losse awardspagina (dashboard.py). Draaien: python3 -m unittest tests/test_awardspagina.py"""
import json, os, re, sys, unittest

HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HIER, "..", "scripts"))
import dashboard  # noqa: E402


class Module(unittest.TestCase):
    def test_module_bestaat(self):
        css, js = dashboard.module_delen()
        self.assertIn(".awd{", css)
        self.assertIn("function awardsPaneel(", js)
        self.assertNotIn("<script", js)

    def test_sjabloon_vult_markeringen(self):
        t = dashboard.sjabloon()
        self.assertNotIn("/*@@AWARDS_", t)
        self.assertIn("function awardsPaneel(", t)
        self.assertEqual(t.count("<script>"), 2)  # kop-script + hoofdscript, nooit een derde


if __name__ == "__main__":
    unittest.main()
