# PR 2: Snelle awardspagina, implementatieplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** awards.html wordt een eigen, kleine pagina met eigen data (`data/awards.json`) in plaats van de hele cockpit die onzichtbaar laadt en zichzelf doorklikt.

**Architecture:** De awardscode verhuist naar één bronbestand, `scripts/awards_module.html` (een `<style>`- en een `<script>`-deel). `dashboard.py` plakt die bij het bouwen terug op de oude plek in de template, dus de cockpit blijft byte-gelijk. Voor awards.html zet `dashboard.py` een kleine schil (`scripts/awards_schil.html`) in elkaar met:
- de module;
- een handvol hulpfuncties die het op naam uit de template haalt;
- alleen de CSS-regels die de awards gebruiken;
- een eigen dataset.

**Tech Stack:** Python 3 (build), vanilla JS/CSS in één HTML, node:test, unittest, Playwright (lokaal).

**Spec:** `docs/superpowers/specs/2026-12-17-awards-telefoon-design.md`, §1 "Kleine, snelle awardspagina", "Data laden", "Werkwijze per PR".

## Global Constraints

- Nooit een tweede `<script>`-blok na het hoofdscript van de cockpit. `render_web` sluit op de laatste `</script>`.
- Nooit `index.html`, `awards.html` of `scripts/state/arena.json` met de hand committen of bewerken.
- Nul verzonnen data. Geen sleutels loggen of committen. De publieke Supabase-waarden horen niet in de awardsschil, want de awards gebruiken geen login.
- Cockpit ongewijzigd: `index.html` uit de nieuwe bouw is gelijk aan die uit main. Enige uitzondering: het weggehaalde doorklik-blok voor awards.html (Task 3).
- De data wordt in deze volgorde geladen:
  1. eerst de eigen site: `data/awards.json`;
  2. daarna `https://raw.githubusercontent.com/<repo>/main/data/awards.json`;
  3. dan een foutscherm met wat er geprobeerd is.
- Meten met Fast 4G (9 Mbps down, 1,5 Mbps up, 60 ms) en 4× CPU-vertraging, op 390 px. Doel: herhaald bezoek ≤ 1 s tot de banner zichtbaar is; eerste bezoek zo laag mogelijk, en rapporteren.
  - Beginmeting op 17 dec, met de huidige main: koud 2264 ms, herhaald 1575 ms.
- `AWTAB`/`data-awtab` niet hergebruiken voor iets nieuws.
- In Playwright de verzoeken naar premierleague.com, githubusercontent, supabase en jsdelivr blokkeren.

## Review Focus

1. **Een hulpfunctie die de awards gebruiken maar niet in de bundel zit:** dan volgt een ReferenceError, pas bij een klik. De bundeltest (Task 3) moet elke top-level naam uit de template die in de bundel voorkomt verklaren.
2. **CSS-regel weggefilterd voor een klasse die pas bij interactie verschijnt** (open award, Arena, story-blad, donkere modus): de pagina ziet er dan kapot uit zonder foutmelding. Afgevangen met de klasse-dekkingscheck in Task 4.
3. **`awards.json` mist een veld dat één scherm gebruikt** (bijv. `gegenereerd`, `entry`, `picks_gw`, spelers voor de foto's): dan crasht of verdwijnt alleen dat scherm.
4. **Eigen site geeft een oude `awards.json`, of een 404 vlak na de eerste uitrol:** de pagina valt terug op raw en laat geen leeg scherm zien.
5. **Een `[data-sp]`-klik op awards.html:** het cockpit-spelermenu (`openCtx`) bestaat daar niet, dus de klik doet niets en geeft geen fout.

---

### Task 1: Awardsmodule als eigen bronbestand

**Files:**
- Create: `scripts/awards_module.html`
- Modify: `scripts/dashboard_template.html`, `scripts/dashboard.py`, `tests/test_regels.mjs`, `tests/test_voorspellen.mjs`
- Create: `tests/sjabloon.mjs` (de template plus de module, voor de node-tests)
- Test: `tests/test_awardspagina.py`

**Interfaces:**
- Produces: `sjabloon() -> str` in `dashboard.py`, de template met de module erin. `render()` en `render_web()` gebruiken deze in plaats van het bestand direct te lezen.
- Produces: in de template de markeringen `/*@@AWARDS_CSS@@*/` en `/*@@AWARDS_JS@@*/`.
- Produces: `module_delen() -> (css:str, js:str)`.
- Produces: `tests/sjabloon.mjs`, met als default export de samengestelde HTML-string.

- [ ] **Step 1: Schrijf de falende test.** `test_cockpit_ongewijzigd` in `tests/test_awardspagina.py` bouwt `render_web(data)` (met `data/dashboard.json`) en vergelijkt dat met `tests/fixtures/index_main.sha256`, de sha256 van de huidige bouw. Maak die fixture vóór het verhuizen aan, met de huidige code. Daarnaast `test_module_bestaat`: `module_delen()` geeft een CSS-deel dat `.awd{` bevat en een JS-deel dat `function awardsPaneel(` bevat.
- [ ] **Step 2:** Draai `python -m unittest tests/test_awardspagina.py`. Verwacht: FAIL op `module_delen` (bestaat niet).
- [ ] **Step 3: Verhuizen.**
  - CSS: het blok van `/* ══ Awards v2` (r. 3293) tot vlak vóór `/* ══ Research-HUD` (r. 4198) gaat naar het `<style>`-deel van de module.
  - JS: het blok van `/* ---- awards: per gameweek` (r. ~10766) tot en met het einde van `function awardsPaneel` (r. ~11858) gaat naar het `<script>`-deel. Daarin zitten ook de interactielaag (IXTIP, tips, `[data-sp]`-klik, `spLink`, `ixLijn`), `puntenrace` en `awDeel`.
  - Op beide plekken komt de markering. `sjabloon()` vervangt de markering door de inhoud.
  - Voeg `awards_module.html` en `awards_schil.html` toe aan `WEB_SCRIPTS`.
- [ ] **Step 4:** `tests/sjabloon.mjs` doet dezelfde vervanging. `test_regels.mjs` en `test_voorspellen.mjs` lezen voortaan dat bestand.
- [ ] **Step 5:** Draai `python -m unittest tests/test_awardspagina.py` en `node --test tests/test_regels.mjs tests/test_voorspellen.mjs`. Verwacht: PASS. De sha256 is gelijk en de node-tests geven 12/12.
- [ ] **Step 6:** Commit: "Awards: code naar eigen bronbestand, cockpit byte-gelijk".

### Task 2: `data/awards.json`

**Files:**
- Modify: `scripts/dashboard.py`
- Test: `tests/test_awardspagina.py`

**Interfaces:**
- Produces: `awards_data(d: dict) -> dict` met precies deze sleutels:
  - `gw`, `gw_naam`, `deadline_utc`, `deadline_nl`, `gegenereerd`, `picks_gw`;
  - `entry` (alleen `naam`, `id`);
  - `league`, `awards`, `archief`, `arena`;
  - `db`: alleen de spelers waarvan het `id` ergens in `awards`, `archief` of `arena` voorkomt, met de velden die `spelerFoto`, `fotoAlt` en `shirtKleur` lezen (`id`, `n`, `t`, `code`, plus wat de functies verder lezen; controleer ze).
- `main()` schrijft het naast `dashboard.json`. Het bestand valt onder `git add data/` in `ververs.yml`, dus de workflow hoeft niet te veranderen.

- [ ] **Step 1: Schrijf de falende test.** `test_awards_data` controleert:
  - de sleutelset is gelijk aan de lijst hierboven;
  - elk speler-`id` in `awards`, `archief` en `arena` staat in `db`;
  - `len(json.dumps(awards_data(d)))` is minder dan 1/5 van die van `d`.
- [ ] **Step 2:** Draai de test. Verwacht: FAIL (`awards_data` bestaat niet).
- [ ] **Step 3: Bouw `awards_data`.** Spelers-id's vind je door recursief te zoeken naar dicts met een `id` en een `n` of `t`. Stel eerst vast welke vorm awards/arena gebruiken: lees `spFoto` in de module, want die zoekt `D.db` op `sp.id`.
- [ ] **Step 4:** Draai de test. Verwacht: PASS.
- [ ] **Step 5:** Commit: "Awards: eigen kleine dataset".

### Task 3: De awardsschil en awards.html eruit bouwen

**Files:**
- Create: `scripts/awards_schil.html`
- Modify: `scripts/dashboard.py`, `scripts/awards_module.html`, `scripts/dashboard_template.html` (doorklik-IIFE eruit)
- Test: `tests/test_awardspagina.py`

**Interfaces:**
- Produces: `AWARDS_HULP = ["$","esc","gen","ago","fcls","fword","bron","shirtKleur","fotoAlt","spelerFoto","toonLeagueNamen"]`. Dit zijn de namen die bij het bouwen uit het hoofdscript van de template worden gehaald. De regel is dezelfde als in `test_regels`: een declaratie op kolom 0, op één regel of afgesloten met `\n}`.
- Produces: `awards_pagina(repo: str) -> str`, de volledige awards.html. Die bestaat uit:
  - de schil;
  - `css_voor(tokens, css)`: alleen de regels waarvan alle klasse- en id-namen in de tokens van de schil, de module en de hulpjes voorkomen. `@media`/`@supports` blijven behouden met hun gefilterde inhoud. `:root`, element- en attribuutselectors en `@keyframes`/`@font-face` gaan altijd mee;
  - een script met: de laadroutine, `toonLeagueNamen(D)`, de hulpjes, het JS-deel van de module en de start (`awardsPaneel(); puntenrace();`). Bij de start komt `document.documentElement.dataset.alleen="klaar"`.

- [ ] **Step 1: Schrijf de falende tests.**
  - `test_bundel_compleet`: elke top-level naam die in de template gedeclareerd is (kolom 0) en als woord in het bundelscript voorkomt (niet na een `.`), is ook in de bundel gedeclareerd of staat op een korte uitzonderingslijst van lokale namen. Noteer elke uitzondering met de reden.
  - `test_awards_klein`: awards.html is gzip < 1/5 van index.html.
  - `test_een_hoofdscript`: awards.html heeft precies één `<script>` na `</style>`, plus het themascript in de kop.
  - `test_bronvolgorde`: `data/awards.json` komt in de bron vóór `raw.githubusercontent.com`.
  - `test_geen_sync`: `FPL_SYNC` staat niet in awards.html.
- [ ] **Step 2:** Draai ze. Verwacht: FAIL.
- [ ] **Step 3: Schrijf de schil.**
  - Kop: het themascript uit de template-kop, overgenomen; viewport; titel "Awards".
  - Barlow laden zonder te blokkeren: `rel=preload as=style` met `onload`.
  - `<html data-alleen="awards">`.
  - Opmaak: `#awalleen` met `#awseizoenbox` en de puntenrace-sectie (`.grid.awrace > section.card > h2 + #racebox`), plus de inline stijl uit de oude IIFE.
  - Laadscherm: een skelet in de vorm van de banner, geen spinner. Ontwerp het met de design-skills.
- [ ] **Step 4: In de module.** De `[data-sp]`-klik doet alleen iets als `typeof openCtx==="function"`. Managerfoto's en spelerfoto's krijgen `loading="lazy"` en `decoding="async"`, behalve de banner.
- [ ] **Step 5:** `main()` schrijft `awards.html` met `awards_pagina()`. Haal de doorklik-IIFE aan het eind van de template weg.
- [ ] **Step 6:** Draai alle tests en de checks (py_compile, `node --check` op het hoofdscript én op het awardsscript, node-tests, unittests). Verwacht: PASS.
- [ ] **Step 7:** Commit: "Awards: eigen kleine pagina met eigen data".

### Task 4: Meten, controleren, opleveren

- [ ] **Bouwen en meten.** Bouw lokaal (`bouw.py` met `awards_pagina`) en meet met `meet.py`. Noteer koud en herhaald tegenover de beginmeting. Haal je herhaald ≤ 1 s niet: zoek met een trace waar de tijd zit, en los dat op of rapporteer het.
- [ ] **Klasse-dekking.** Klik in Playwright door alle bladen en tabs, open een award, wissel GW, licht/donker. Verzamel steeds alle `class`-namen in de DOM. Elke naam die in de volledige CSS een regel heeft, moet in de awards-CSS staan. Verwacht: lege lijst.
- [ ] **Matrix.** 390 en 1440 px, licht en donker, reduced motion. Daarbij index.html (awards en Arena in de cockpit) en awards.html. Geen horizontale scroll, geen consolefouten. Vergelijk screenshots van awards.html oud tegen nieuw: gelijk, op het skelet na.
- [ ] **Design.** Designronde op het skelet en het foutscherm (frontend-design, impeccable polish/animate, UI/UX Pro Max).
- [ ] **Review en oplevering.**
  - Review door een frisse reviewer.
  - Push, PR (Nederlands, met de gebruikte skills en voor/na-metingen), mergen, workflow starten.
  - Live controleren of `data/awards.json` op de site staat en awards.html laadt.
  - Screenshots op 390 px, licht en donker.
