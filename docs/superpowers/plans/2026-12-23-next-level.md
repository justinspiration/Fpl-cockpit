# Next level awards-app: bouwplan

**Doel:** het goedgekeurde ontwerp (`docs/superpowers/specs/2026-12-23-next-level-wrapped-design.md`) in de echte awards.html bouwen.

**Opzet:** alle rekenregels in één puur bestand dat in Node te testen is, alle schermen in een tweede bestand, de stijl in een derde. De bestaande module blijft de cockpit tekenen en levert op awards.html de onderdelen die al goed waren (stand, race, vorm, trofeeënkast, stemmen, live). Uitvoering: zelf, in deze sessie, zonder tussentijdse review (Justin is weg en gaf akkoord voor bouwen, mergen en live zetten).

## Vaste regels
- Alleen echte data uit `data/awards.json`; ontbreekt iets, dan verdwijnt de kaart.
- De cockpit (`index.html`) verandert niet.
- Geen extra `<script>` in de template. Oude `#awblad=`-links blijven werken.
- 360, 390 en 1440 px zonder zijwaarts schuiven, minder-beweging staat stil.

## Taken
1. `scripts/next_regels.mjs` + `tests/test_next_regels.mjs`: `maakRegels(D)` met prijzen, beslisser, duelcijfers, records, rivaal, blinde liefde, beker en joker. Bewijs: de nagerekende GW16-waarden.
2. `img/cap/<entry>.webp`: aanvoerdersband op alle tien juichfoto's.
3. `scripts/next.css`, `scripts/next_app.mjs`: Week, Prijzen, Wrapped, Arena (Duel, Stand, Voorspel, Beker, Live na de deadline), Seizoen (Stand, Race, Vorm, Records, Trofeeën).
4. `awards_module.html`, `awards_schil.html`, `dashboard.py`: tabs, oude links, versienummer achter de nieuwe bestanden, dode code weg.
5. Tests bijwerken, alles in de browser naspelen, PR, merge, workflow, live controleren.

## Waar het mis kan gaan
- Voorlopige week: geen Wrapped, wel prijzen met het label voorlopig.
- Geen manager gekozen: geen "jij"-schermen en eerst de vraag wie je bent.
- Gedeelde prijzen met meer dan drie winnaars, of een prijs zonder winnaar.
- Een manager zonder aanvoerder (allebei niet gespeeld) of met Bench Boost.
- Week 1: nog geen klimmer, transfer of spijttransfer.
