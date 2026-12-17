"""Knipt de managerfoto's op dezelfde lichaamshoogte, zodat elke figuur tegen de onderrand staat.

Gebruik: python scripts/staand_fotos.py [bron] [uit]
Standaard: img/managers -> img/staand. Later ook voor de juichfoto's (bron -> img/juich).

De uitgeknipte bronfoto's eindigen niet allemaal even laag: de een stopt bij de dij, de ander
bij de knie. In een kader met bottom:0 lijkt zo'n figuur dan te zweven. We nemen de hoogste
onderkant van allemaal, gaan een paar pixels omhoog (daar is de rand nog niet zacht) en knippen
iedereen daar af. Zo raakt elke figuur de onderrand en staat iedereen op dezelfde lichaamshoogte.
"""
import glob, os, sys
import numpy as np
from PIL import Image

MARGE = 4        # pixels boven de hoogste onderkant: daar is de rand van het uitknippen nog dekkend
MIN_DEEL = 0.6   # lager dan 60% van de hoogte knippen mag niet: dan was iemand te hoog afgeknipt


def onderkant(alpha):
    """Laatste rij waarin de figuur (alpha > 128) nog zit."""
    return int(np.where((alpha > 128).any(1))[0][-1])


def snijlijn(onderkanten, hoogte):
    y = min(onderkanten) - MARGE
    if y < MIN_DEEL * hoogte:
        raise SystemExit("staand_fotos: een foto stopt te hoog (snijlijn %d van %d); knip die bron opnieuw uit" % (y, hoogte))
    return y


def knip(im, y):
    return im.crop((0, 0, im.width, y))


def main(bron, uit):
    paden = sorted(glob.glob(os.path.join(bron, "*.webp")))
    if not paden:
        raise SystemExit("staand_fotos: geen .webp in %s" % bron)
    beelden = [(p, Image.open(p).convert("RGBA")) for p in paden]
    hoogtes = {im.height for _, im in beelden}
    if len(hoogtes) != 1:
        raise SystemExit("staand_fotos: bronnen verschillen in hoogte %s" % sorted(hoogtes))
    y = snijlijn([onderkant(np.array(im.split()[3])) for _, im in beelden], hoogtes.pop())
    os.makedirs(uit, exist_ok=True)
    print("snijlijn", y)
    for p, im in beelden:
        doel = os.path.join(uit, os.path.basename(p))
        knip(im, y).save(doel, "WEBP", quality=82, method=6)
        print(os.path.basename(p), os.path.getsize(doel) // 1024, "KB")


if __name__ == "__main__":
    hier = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "img")
    main(sys.argv[1] if len(sys.argv) > 1 else os.path.join(hier, "managers"),
         sys.argv[2] if len(sys.argv) > 2 else os.path.join(hier, "staand"))
