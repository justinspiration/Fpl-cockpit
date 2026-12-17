# Trofeeënkast Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** De trofeeënkast in de Arena-tab van awards.html wordt de Vitrine/Schandkast/Eregalerij uit mockup 5. Per trofee is er één houder, en een tik opent het bestaande award-venster.

**Architecture:** Pure rekenfuncties staan bovenin `scripts/awards_module.html` (naast `awWand*`) en worden in node getest. De weergave `tkKast()` zit in `arenaBlad`, alleen bij `AWALLEEN`. De oude `kastKaart` gaat in een `/*@@COCKPIT@@*/`-blok, want de cockpit houdt de oude kast. De details per trofee zijn `<template data-awdet="tk-w-score">`, en het bestaande `pwOpen`/`.awd-venster` toont ze.

**Tech Stack:** vanilla JS en CSS in de gedeelde module, Python-bouw (`dashboard.py`), `node --test` en `unittest`.

**Spec:** `docs/superpowers/specs/2026-12-17-awards-redesign-design.md` §11 (plus §5 en §16.1 voor de wereld en de bouwstenen); mockup `awards-redesign-mockups/5-trofeeenkast.jpg`.

## Global Constraints
- Nieuwe UI alleen op awards.html (`AWALLEEN`, CSS onder `:root[data-alleen]`). De cockpit blijft ongewijzigd.
- Trofeenamen komen uit `AWTROFEE`, 12 winnaars + 12 pech. "Nul verzonnen data": elk getal komt uit `D.awards.gameweeks`.
- Houder: de meeste naar-rato-keren aan de kant (`winnaar` → trofee, `verliezer` → pechtrofee) over de definitieve GW's (niet `voorlopig`, niet `gelijk`). Gedeelde winst telt 1/n. Bij gelijkstand wint wie hem het laatst pakte. Zonder houder staat er "nog niet uitgereikt".
- Aantallen in halven ("4½", "½"); andere breuken worden afgerond op halven.
- Groottebudget: `test_awards_klein` (awards gzip × 5 < cockpit gzip).
- Telefoon eerst: 390 en 320 px zonder horizontale scroll, tikdoelen ≥ 44 px, licht en donker, reduced motion.

## Review Focus
1. Een gedeelde winst bij 9 managers (Aanvoerder, 1/9) mag het vak niet "0×" laten tonen.
2. Gelijkstand op aantal: de laatste pakker houdt de trofee, en dat is stabiel.
3. Een trofee die nooit is uitgereikt (alleen `gelijk` of nooit in de data) geeft een leeg vak zonder fout.
4. Na het wisselen tussen Vitrine en Eregalerij werkt het venster nog; ook de knop "Bekijk je kast" vanuit het Overzicht komt bij de kast uit.
5. Bij een lange naam (bijv. "Wessel") en "4½×" blijft het plaatje op 320 px binnen het vak.

---

### Task 1: Rekenen aan de kast

**Files:** Modify `scripts/awards_module.html` (na `awWandStap`) · Test `tests/test_trofeeenkast.mjs`

**Interfaces — Produces:**
- `awTrofeeStand(G) -> {gws:number[], k:{[sleutel]:{w:Rij[], v:Rij[]}}}`, met `Rij={e:string,n:number,gws:number[],laatst:number}`, gesorteerd op `n` aflopend, dan `laatst` aflopend, dan `e`. Alleen sleutels uit `AWTROFEE`.
- `awHalf(n) -> string`: `4.5→"4½"`, `0.5→"½"`, `3→"3"`, `1/3→"½"`, `2.8→"3"`, `1/9→"½"` (een getal > 0 wordt nooit "0").
- `awKastZin(houders, ik, naam, tnaam, totaal) -> string`, met `houders={[sleutel]:entry|null}` (alleen winnaarstrofeeën).

- [ ] Tests (eerst rood):
  - stand: GW1 score [A], GW2 score [A,B] → w: A n=1.5 gws [1,2], B n=0.5; voorlopig/gelijk/onbekende sleutel worden overgeslagen; verliezer → v; gelijk aantal → laatste pakker eerst.
  - awHalf: de zes waarden hierboven.
  - awKastZin:
    - `{score:A,bonus:A,gok:B}`, ik B → `"A houdt 2 van de 12 trofeeën vast. Jij hebt er 1: Weekkoning."` (tnaam score→Weekkoning, gok→De Gouden Gok; hier is gok die van B: de test kiest de namen);
    - ik is de enige koploper → `"Jij houdt 2 van de 12 trofeeën vast: X en Y."`;
    - gelijk → `"A en B houden er elk 1 van de 12 vast."`;
    - ik zonder trofee → `"… Jij hebt er nog geen."`;
    - ik null → geen jij-zin;
    - geen houders → `""`.
- [ ] Implementeren, `node --test tests/*.mjs` groen, commit.

### Task 2: Vitrine, Schandkast, Eregalerij en het venster

**Files:** Modify `scripts/awards_module.html` (in `arenaBlad`: `tkKast`; CSS-blok "Trofeeënkast"; klikbinding `data-tkweer`) · Test `tests/test_awardspagina.py::test_trofeeenkast_alleen_awards`

- [ ] Python-test (eerst rood):
  - awards.html bevat `:root[data-alleen] .tk-vak{` en `const tkKast=`, en niet `const kastKaart=`;
  - de cockpit bevat `const kastKaart=` en niet `tk-vak`.
- [ ] `tkKast()`:
  - `awKaartkop("Trofeeënkast", "seizoen · na GW{laatste}")` + `<p class="tk-zin">` (awKastZin) + `awSchakelaar("Weergave",[["vitrine","Vitrine"],["galerij","Eregalerij"]],TKWEER,"tkweer")`.
  - **Vitrine:** 12 `button.tk-vak[data-pwnaar="tk-w-{sl}"]` met een zilveren SVG-trofee (6 vormen als `<symbol>` + gegraveerd `AWICOON` → een eigen vorm per prijs), de naam uit AWTROFEE en een plaatje `awAvatar` + voornaam + `awHalf(n)×`. Jouw vak krijgt `.ik`.
  - **Schandkast:** daaronder, kleiner, zwart-wit met roze gloed.
  - **Eregalerij:** per manager met ≥1 trofee een plank. Gesorteerd op aantal winnaarstrofeeën, dan pech oplopend. De pechtrofeeën staan klein eronder; elk trofee-icoon is een knop naar hetzelfde venster. Onderaan "Nog geen trofee: …" voor wie niets houdt.
  - `<template data-awdet="tk-{w|v}-{sl}">`: grote trofee, naam, categorie (laatste `c.titel`) en `<ol>` met `awRij` per manager met n>0 (getal `awHalf(n)×`, sub "GW 2, 5 en 9"); daarna dezelfde `<dialog class="awd-venster">` als bij de prijzen.
- [ ] `TKWEER` (standaard "vitrine") + klik `[data-tkweer]` → `arHerteken("kast")`. De sectie houdt `id="arkast"` voor "Bekijk je kast".
- [ ] De oude `kastKaart` gaat in het COCKPIT-blok; de aanroep wordt `AWALLEEN?tkKast():kastKaart(anaam,sw)`.
- [ ] Browsercheck:
  - 390, 320 en 1440 px, licht en donker;
  - alle 24 vensters openen zonder fouten;
  - wisselen tussen Vitrine en Eregalerij; "Bekijk je kast" vanuit het Overzicht;
  - de cockpit-kast werkt nog.
- [ ] Commit.
