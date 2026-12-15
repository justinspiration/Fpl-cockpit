# Plan: visuele en interactieve ronde

Doel: elke tegel en grafiek leest in één oogopslag, je kunt bijna overal op klikken waar dat iets oplevert, en knoppen verschijnen pas als je met de muis op een tegel of grafiek staat. Geen uitlegblokken als een label of tooltip volstaat.

## Ontwerpregels (gelden voor alles)
1. **Eén boodschap per tegel.** Bovenaan staat het getal of de naam die telt, daaronder één regel context. Uitleg gaat in een tooltip (`data-tip`) of een inklapper, niet in de tegel zelf.
2. **Acties pas bij hover.** Een tegel of grafiek met acties krijgt de class `ix`, met de knoppen in `.ix-acties`. Op een touchscherm staan ze er gedempt.
3. **Alles wat een speler is, is klikbaar.** Zet `data-sp="<id>"` op de naam; een klik opent het spelermenu (spelerpagina, vergelijken, wie vervangt hij).
4. **Grafieken:** dunne lijnen, labels direct aan het eind, jij altijd in de accentkleur en de rest grijs. Hover geeft een kruisdraad met alle waarden (`ixLijn`); klik zet een reeks in focus.
5. **Kleur:** groen = wint of beter, rood = laatste of slechter, paars = jij. Reekskleuren komen uit het gevalideerde palet (`.hud --s-1..4`). Nooit kleur alleen: er staat altijd een label of tooltip bij.
6. **Elke tegel noemt zijn bron.** Ontbreekt data, dan zegt de tegel dat.

## Fase 1 — gedaan (branch `visueel-interactief`)
- Interactielaag: `data-sp`, `data-tip`, `.ix`/`.ix-acties`, `ixLijn()`.
- Awards v2:
  - kaart met GW-navigatie en een deelknop (die alleen bij hover verschijnen);
  - weekscore als staafgrafiek met plek;
  - per categorie gesorteerde kolommetjes van alle tien de managers (tooltip per manager);
  - klik op een tegel opent de volledige stand;
  - "jij Ne" per tegel.
- Puntenrace:
  - schakelaar tussen achterstand en totaal;
  - kruisdraad met de hele stand per gameweek;
  - klik op een lijn of naam zet die rivaal naast jou.
- **Beste vervanger per linie** (Transfers):
  - per linie de zwakste basisspeler tegen de drie beste vervangers die je kunt betalen en die door de clubregels mogen;
  - per vervanger: verwachte punten per GW, programma, minuten, eigendom en hoe ver de bronnen uiteenliggen;
  - Plan / Vergelijk / Profiel bij hover;
  - klik een andere speler uit de linie om die te vervangen.
- Research-overzicht: spelernamen zijn klikbaar en de bronscore-grafiek heeft tooltips.

### Fase 1b — gedaan
- Puntenrace: namen staan in een gerangschikte lijst naast de grafiek (rang, kleur, naam, achterstand). Hover licht de lijn op, klik zet die rivaal naast jou. Op mobiel staat de lijst in twee kolommen onder de grafiek.
- Awards in drie groepen: **Helden** (Aanvoerder, Beste gok, Transferslag, Bonuskoning, De Muur), **Drama** (Bankdrama, Verkeerde band, Nulliters, Spookelftal), **Stijl** (Meeloper, Clubverslaving, Teamwaarde).
- Transferslag vervangt de oude transfer-award, die alleen strafpunten mat en dus altijd gelijk eindigde. Nieuw: punten van wie je kocht min punten van wie je verkocht, min strafpunten. Free Hit en Wildcard tellen niet mee.
- Bron voor Bonuskoning, De Muur en Spookelftal: `state/historie.json` (puntenopbouw per speler per GW).

## Fase 2 — Codex-taken (één PR per taak, kopieer de prompt)
Elke prompt is zelfstandig. Codex leest `AGENTS.md` automatisch.

### C1. Terugblik compact (Mijn team)
> In `scripts/dashboard_template.html` toont de Terugblik onder Mijn team een volle rij per gameweek (15 rijen). Vervang die lijst door de bestaande staafgrafiek plus alleen de laatste gameweek uitgeklapt. Een klik op een staaf in de grafiek klapt die gameweek open (zelfde rij-HTML als nu). Gebruik de `.ix`/`.ix-acties`-conventie uit AGENTS.md voor een knop "Alle gameweeks". Bewerk alleen het template. Controleer met de stappen uit AGENTS.md en lever een screenshot op 390 px en 1280 px.

### C2. Spelerpagina: verwachte punten als lijn met bronnen
> Op de spelerpagina (`openProfiel`, `#profielbox`) staan verwachte punten als getallen. Voeg een lijngrafiek toe met per gameweek de gecombineerde verwachting (`p.gw`) en per bron (`p.gwbron[gw][bron]`) als dunne lijnen, en de echte punten uit `D.historie.spelers[id][gw].pt` als stippen. Gebruik `ixLijn()` voor de kruisdraad en de reekskleuren `--s-1..4` van `.hud`. Geen tweede y-as.

### C3. Prijzen: prijsverloop als sparkline
> In Transfers › Prijzen staat per speler de prijsdruk als getal. Voeg per rij een sparkline toe van het prijsverloop over het seizoen (uit de geschiedenis van `data/dashboard.json`, of een nieuw `scripts/state/prijzen.json` dat `dashboard.py` per dag aanvult; niets verzinnen als er geen historie is). Klik op de rij opent het spelermenu via `data-sp`.

### C4. Assistent: kortere teksten
> In het Assistent-paneel (`De analist`) zijn de adviezen lange zinnen. Herschrijf de opbouw zo dat elk advies één regel heeft: de actie, één getal (punten of £) en de bron als tooltip (`data-tip`). Laat de logica ongemoeid; alleen de weergave verandert. Geen nieuwe uitleg toevoegen.

### C5. Tests voor de FPL-regels
> Voeg `tests/test_regels.mjs` toe (Node, geen dependencies). Laad de `<script>`-inhoud van `scripts/dashboard_template.html` in een `vm`-context met een minimale `D` en test `vrijeTransfers`, `hitKosten`, `squadInGW` en `transferSaldo`. Test minstens: een Free Hit kost geen transfer en de +1 loopt door; het team keert na een Free Hit terug; max 5 gespaard; max 2 keepers/verdedigers per club in `transferRoutes`. Voeg een stap toe aan `.github/workflows/ververs.yml` die de tests draait vóór het bouwen.

### C6. Bronscore per positie
> Breid `scripts/voorspellingen.py` uit met de afrekening per positie (GKP/DEF/MID/FWD) en per prijsklasse. Toon dat in het Research-overzicht als kleine tabel onder de bronscore-grafiek. Doel: zien of een bron vooral bij aanvallers beter is.

### Fase 1c — gedaan (awards leesbaar)
- Knop "Verberg mij" in de awardskaart haalt alle markering van jou weg (paars, je plek, "jij 3e"). De keuze wordt per browser onthouden.
- Staafjes per tegel vervangen door een stippenstrook: iedereen op één lijn, beter staat altijd rechts, alleen winnaar (groen) en laatste (rood) gekleurd, waarden aan de uiteinden.
- Klik op een tegel: hij klapt uit over de volle breedte met de hele stand (balk, waarde, uitleg).
- Transfers: beste en slechtste losse ruil van de week (eruit tegenover erin, punten van die week), plus beste en slechtste netto. Uitgeklapt: alle ruilen per manager.
- Spookelftal weg. Na een Free Hit vergelijkt Transfers met het team van vóór de Free Hit.

### C7. Kritische review van alle grafieken
Prompt: "Loop elke grafiek in `scripts/dashboard_template.html` langs (zoek op `<svg`, `awd-`, `race-`, `spark(`). Toets aan de ontwerpregels bovenaan dit document: één kleur per betekenis, geen kleur zonder uitleg, labels direct bij de data, geen as zonder eenheid, leesbaar op 390px. Lever een lijst per grafiek: wat klopt niet, en een voorstel. Pas alleen de drie ergste aan in deze PR."

## Werkwijze met Codex
1. Geef Codex één taak tegelijk (C1 t/m C6). Het maakt een branch `codex/<onderwerp>` en een PR.
2. Vraag Claude om de PR te reviewen (`/code-review` op de PR) vóór je merget.
3. Na de merge draait de Action; controleer de pagina op telefoon en desktop.
