"""Tests voor scripts/staand_fotos.py. Draaien: python -m unittest tests.test_staand_fotos"""
import os, sys, unittest
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "scripts"))
from staand_fotos import onderkant, snijlijn, knip  # noqa: E402


def beeld(figuur_tot, van=20, w=100, h=200):
    a = np.zeros((h, w, 4), np.uint8)
    a[van:figuur_tot + 1, 30:70] = (200, 50, 50, 255)
    return Image.fromarray(a, "RGBA")


class StaandeFotos(unittest.TestCase):
    def test_onderkant(self):
        self.assertEqual(onderkant(np.array(beeld(150).split()[3])), 150)

    def test_snijlijn_neemt_laagste_gemeenschappelijke(self):
        self.assertEqual(snijlijn([180, 150, 190], 200), 146)

    def test_snijlijn_te_hoog_faalt(self):
        with self.assertRaises(SystemExit):
            snijlijn([100, 190], 200)

    def test_knip_raakt_onderrand(self):
        uit = knip(beeld(170), 146)
        self.assertEqual(uit.size, (100, 146))
        self.assertTrue((np.array(uit.split()[3])[-1] > 128).any())


if __name__ == "__main__":
    unittest.main()
