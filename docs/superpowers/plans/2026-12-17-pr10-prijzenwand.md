# PR 10 (Codex): Prijzenwand, schandmuur en award-venster

**Goal:** de tabs Uitblinkers, Keuzes en Pech en profiel op awards.html worden een prijzenwand van fototegels (spec §10, mockups 4 en 4b), met een schuifvenster per prijs, gebouwd op de gedeelde bouwstenen van PR 9 (spec §16.1).

**Spec:** `docs/superpowers/specs/2026-12-17-awards-redesign-design.md` §5, §10, §16.1. Mockups: `docs/superpowers/specs/awards-redesign-mockups/4-prijzenwand-richtingen.jpg`, `4b-schandmuur-en-venster.jpg`, `7-huisstijlblad.jpg`. Open de mockups en volg ze.

## Global Constraints
- Eén bestand voor code: `scripts/awards_module.html`. Tests in `tests/`. Bewerk nooit `index.html` of `awards.html` (die worden gebouwd). Voeg geen tweede `<script>`-blok toe. Raak `scripts/state/` niet aan; commit `scripts/state/arena.json` nooit.
- Alleen awards.html verandert: nieuwe markup alleen `if(AWALLEEN)`, nieuwe CSS onder `:root[data-alleen]`. De cockpit (`index.html`) blijft er precies zo uitzien; de bestaande `groepTegel`/`tegel`-weergave blijft daar.
- `css_voor()` in `scripts/dashboard.py` houdt alleen selectors waarvan elke klasse als woord in de JS of schil voorkomt: elke nieuwe klasse moet letterlijk in de JS staan (geen samengestelde klassenamen).
- Gebruik de bouwstenen uit PR 9: `awKaartkop`, `awRij`, `awLeeg`, `awSchakelaar`, `awAvatar`, en de klassen `aw-kk`, `aw-rij`, `aw-tag`, `aw-knop`. Maak geen eigen varianten van kop, lijstrij of knop.
- Nul verzonnen data: tekst komt uit het bestaande awards-blok (`uitleg(c)`, `c.winnaar`, `c.verliezer`, en `c.alles`: per entry `{waarde, detail}`). Geen nieuwe getallen bedenken.
- Foto's: `img/staand/<entry>.webp` (staand), juichfoto `img/juich/<entry>.webp` voor winnaars van Uitblinkers/Keuzes, verliesfoto `img/verlies/<entry>.webp` voor echte pech (Bankdrama, Nulliters). Val terug op de grote initiaal (zoals `mp-*` in de versus-poster) als een foto ontbreekt (`onerror`). Geen ruimte tussen de onderrand van de tegel en de benen: de foto staat tegen de onderrand.
- Telefoon eerst: 390px breed, geen horizontale scroll vanaf 320px, tikvlakken ≥44px, focus zichtbaar, `prefers-reduced-motion` respecteren, getallen `tabular-nums`.
- Groen/roze alleen voor stijgen/dalen en Arena-licht; roze gloed mag voor de schandmuur (spec §10).
- Nederlandse teksten, zinnen in gewone hoofdletters behalve de kaartkop-letter van het huisstijlblad.

## Review Focus
1. Gedeelde winst: 2, 3 en ≥4 winnaars (en `c.gelijk`, "Iedereen gelijk") geven elk een nette tegel zonder overlap.
2. Ontbrekende foto (entry zonder webp) toont de initiaal, geen gebroken afbeelding.
3. Lichte modus: tegels en venster blijven donker met witte tekst.
4. Het venster: sluiten met Esc, de sluitknop en een tik buiten; focus terug naar de tegel; swipen en de pijltjestoetsen wisselen tussen prijzen van dezelfde tab; "1 / 5" klopt.
5. Oneven aantal tegels: de laatste wordt breed; Keuzes (2 tegels) en Pech en profiel (5) zien er af uit.

### Task 1: Tegels van de prijzenwand
- Pure functie (top-level `function`, zodat `tests/*.mjs` hem kan laden zoals `tests/test_bouwstenen.mjs` doet): `awWandSoort(sleutel) -> "pl"|"pech"|"profiel"`: `bank`,`nullen` → `"pech"`; `club`,`meeloper`,`waarde` → `"profiel"`; de rest → `"pl"`.
- Pure functie `awWandWie(c) -> {entries:string[], kant:"winnaar"|"verliezer"}`: `bank` en `nullen` tonen de `verliezer`-kant (de pechvogel); `club` toont ook de `verliezer`-kant (`hoog_is_goed` is false, dus de verliezer heeft de meeste spelers uit één club, bv. "3 uit BHA"); `transfer` gebruikt `[String(beste_ruil.entry)]` met kant `winnaar`; de rest de `winnaar`-kant. Entries altijd als strings.
- Tests in `tests/test_prijzenwand.mjs` voor beide functies, inclusief gedeelde winst en `c.gelijk`.
- Markup `awWandTegel(c)`: knop met `data-awnaar`, prijsnaam linksboven in de kaartkop-letter, foto tegen de onderrand, naam + groot getal + eenheid onderin over een zachte gloed. 2 winnaars naast elkaar, 3 als groepje (midden voor), ≥4 een raster gezichtjes met "N managers". `pech` in zwart-wit met roze gloed en rand, `profiel` in kleur met neutrale rand, `pl` op PL-paars.
- Raster 2 kolommen, ~250px hoog; oneven → laatste tegel breed. Vervangt op awards.html de `awd-tabgrid`-inhoud voor de drie tabs.

### Task 2: Award-venster
- Tik op een tegel opent het bestaande `dialog.awd-venster`-patroon als schuifvenster (greep bovenaan, wereldachtergrond) met: grote kaart (gecentreerde foto, naam, groot getal, detailregel), één zin uitleg uit `uitleg(c)`, "Slechtste: …" uit de `verliezer`, en de hele stand uit `c.alles` als `awRij`-lijst, gesorteerd volgens `c.hoog_is_goed`, getal met de bestaande eenheid uit `AWEENH`, subregel `detail` (jouw rij `ik`).
- Swipen (pointer, drempel ~50px) en ←/→ wisselen tussen de prijzen van dezelfde tab; teller "1 / 5".
- Python-test in `tests/test_awardspagina.py`: de awards-HTML bevat de nieuwe tegel- en vensterklassen onder `:root[data-alleen]`, en de cockpit-HTML bevat ze niet.

## Proof
- `node --test tests/*.mjs` → 0 fail
- `python -m unittest discover tests` → OK
