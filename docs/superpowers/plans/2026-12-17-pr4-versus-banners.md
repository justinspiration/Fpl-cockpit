# PR 4: Versus-banners met vechtfoto's

> Uitgevoerd inline (superpowers:executing-plans).

**Doel:** de matchday-banner in de Arena wordt een echte Versus-graphic: twee managers in vechtpose die elkaar aankijken, een groot, dicht "MATCHDAY 16" in het midden en een korte, dramatische opkomst.

**Wens van Justin (bindend):**
- Thuis staat links en kijkt naar rechts, uit staat rechts en kijkt naar links.
- Iedereen wordt rond het broekje afgeknipt: de vechtpose bovenin krijgt de aandacht.
- Sem is kleiner (1,65 m tegen 1,83 m) en staat lager in de banner.
- "Matchday + getal" is niet doorzichtig, staat achter de spelers, maar het getal is altijd helemaal zichtbaar, in het midden, samen met de tekst.
- Beweging mag, voor drama: niet druk, wel cool. Met een pad zonder beweging (prefers-reduced-motion).

## Taken

1. **Foto's knippen** (`scripts/vs_fotos.py`): knip elke bron in de lege kolom tussen de twee kanten, meet de hoofdbreedte, zet iedereen op één canvas (672×744, hoofd 160 px breed, kruin op 24 px, Sem 0,6 hoofdbreedte lager), knip op 4,5 hoofdbreedtes (net onder de band van het broekje). Uitvoer `img/vs/<entry>-r.webp` (kijkt naar rechts) en `-l.webp`.
   Controle: geen pixel raakt de canvasrand; contactblad bekeken.
2. **Banner** (`scripts/awards_module.html`): `md-podium` (beeld) + `md-voet` (namen, VS of uitslag, uitleg).
   - Breed (container ≥ 640 px): vechters uit elkaar; hun vuisten stoppen voor het getal, het getal staat op vuisthoogte in het midden.
   - Smal (< 640 px): vechters groot, vuisten bijna tegen elkaar; het getal staat tussen de hoofden, boven de vuisten.
   - Lagen: clubvlak < naad < MATCHDAY-getal < vechters < deelknop.
   - Mini-kaarten gebruiken dezelfde uitsnedes.
3. **Beweging:** bij eerste zicht of bij wisselen: het getal slaat in, de vechters schuiven van buiten naar binnen, de naad licht op, de voet komt erbij. Daarna een rustige boksersdeining (± 1 %), de twee kanten om en om. Bij minder beweging: niets.
4. **Controle:** 390 en 1440 px, licht en donker, minder beweging; geen horizontale scroll, geen consolefouten; getal niet overlapt (gemeten: geen niet-transparante vechterpixel boven het getalvak); `node --test`, `unittest`.

## Review Focus
- Een nieuwe manager zonder VS-foto: valt terug op initialen, banner breekt niet.
- Eencijferige gameweek (GW 1–9) en GW 38: getal past in beide standen.
- Deelknop en delen-als-afbeelding blijven werken (html-to-image vangt `#mdhero` inclusief voet).
- Gespeelde duels: verliezer grijs, uitslag in de voet.
- Hertekenen (aftelklok, sync) speelt de opkomst niet steeds opnieuw af.
