"""Knipt de VS-foto's (twee kanten per bestand) tot losse vechters voor de Versus-banners.

Gebruik: python scripts/vs_fotos.py "<map met '<Naam> VS 2 kanten.png'>"

Elke bron heeft dezelfde manager twee keer: links kijkt hij naar rechts, rechts kijkt hij
naar links. We knippen in de lege kolom tussen de twee, meten de hoofdbreedte en zetten
iedereen op hetzelfde canvas: hoofd even breed, hoofd op dezelfde plek. Zo werkt één set
CSS-maten voor iedereen, ook voor de foto's die bij de knie ophouden.

Uitvoer: img/vs/<entry>-r.webp (kijkt naar rechts, thuis) en <entry>-l.webp (kijkt naar links, uit).
"""
import os, sys
import numpy as np
from PIL import Image

NAMEN = {"Justin": 258669, "Aron": 7783945, "Jarno": 217359, "Demio": 42910, "Roy": 718133,
         "Youp": 354683, "Sem": 1725885, "Wessel": 474518, "Max": 423890, "Rafael": 802270}
HW = 160              # hoofdbreedte in px op het canvas
BOVEN = 0.15          # ruimte boven het haar, in hoofdbreedtes
KNIP = 4.5            # iedereen houdt op net onder de band van het broekje (in hoofdbreedtes vanaf de kruin)
BREED, HOOG = 4.2, BOVEN + KNIP  # canvas in hoofdbreedtes; hoofdmidden in het midden
# Niet iedereen is even lang. Sem is 1,65 m tegen 1,83 m voor de rest: hij staat lager in beeld
# (en wordt dus iets hoger op zijn lijf afgeknipt). 0,6 hoofdbreedte is ruim 15 cm.
LAGER = {"Sem": 0.6}


def vechter(rgba, alpha, lager=0.0):
    ys = np.where(alpha.any(1))[0]
    top, bot = ys[0], ys[-1]
    fh = bot - top
    rijen = range(top + int(fh * .03), top + int(fh * .08))
    hw = float(np.median([alpha[y].sum() for y in rijen]))
    hc = float(np.mean([np.where(alpha[y])[0].mean() for y in rijen]))
    s = HW / hw
    klein = rgba.resize((round(rgba.width * s), round(rgba.height * s)), Image.LANCZOS)
    W, H = round(BREED * HW), round(HOOG * HW)
    doek = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    doek.alpha_composite(klein, (round(W / 2 - hc * s), round((BOVEN + lager) * HW - top * s)))
    return doek


def main(bron, uit):
    os.makedirs(uit, exist_ok=True)
    for naam, entry in NAMEN.items():
        im = Image.open(os.path.join(bron, f"{naam} VS 2 kanten.png")).convert("RGBA")
        a = np.array(im.split()[3]) > 128
        kol = a.sum(0)
        lo, hi = int(im.width * .35), int(im.width * .65)
        knip = lo + int(np.argmin(kol[lo:hi]))
        assert kol[knip] == 0, f"{naam}: geen lege kolom tussen de twee kanten"
        for kant, box in (("r", (0, 0, knip, im.height)), ("l", (knip, 0, im.width, im.height))):
            deel = im.crop(box)
            v = vechter(deel, np.array(deel.split()[3]) > 128, LAGER.get(naam, 0.0))
            pad = os.path.join(uit, f"{entry}-{kant}.webp")
            v.save(pad, "WEBP", quality=82, method=6)
            print(naam, kant, os.path.getsize(pad) // 1024, "KB")


if __name__ == "__main__":
    main(sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "img", "vs"))
