# PR 5: Redesign-basis (werelden, diepte, compacte kop, staande foto's) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** het fundament onder het redesign: tokens van de Premier League- en Arena-wereld, kaartdiepte, Barlow Condensed, een compacte plakkende kop op elke tab, het oude bovenblok alleen nog op Overzicht, en staande managerfoto's die altijd tegen de onderrand staan.

**Architecture:** alles nieuw zit in `scripts/awards_module.html` en geldt alleen op awards.html (`AWALLEEN` in JS, `:root[data-alleen]` in CSS; de schil zet `data-alleen="awards"` en na het tekenen `"klaar"`). Een nieuw Python-script maakt `img/staand/` uit `img/managers/`. De cockpit (`index.html`) verandert niet zichtbaar.

**Tech Stack:** vanilla JS/CSS in één module, Python 3 + Pillow + numpy, `node --test`, `python -m unittest`, Playwright (scratchpad `kijk.py`) voor de eindcontrole.

**Spec:** `docs/superpowers/specs/2026-12-17-awards-redesign-design.md` (§3, §4 stap 0, §5, §13, §14). Productcontext: `PRODUCT.md`.

## Global Constraints

- Bewerk nooit `index.html` of `awards.html` zelf; bouw via `scripts/dashboard.py`.
- Geen tweede `<script>`-blok na het hoofdscript; `AWTAB`/`data-awtab` niet gebruiken.
- `scripts/state/arena.json` nooit committen; `scripts/state/` niet herschrijven; geen sleutels.
- Nul verzonnen data.
- Kleuren: `--pl:#37003C`, `--pl-2:#22002A`, `--pl-3:#5a0a66`, `--vi:#963CFF`, `--vi-2:#B86BFF`, `--ar:#0c0710`, `--ar-kop:#12061a`, `--ar-groen:#00FF85`, `--ar-roze:#FF2882`.
- Diepte showmoment donker: `0 0 0 1px rgba(184,107,255,.35), inset 0 2px 0 rgba(255,255,255,.08), 0 36px 60px -20px rgba(0,0,0,.95), 0 26px 90px -6px rgba(150,60,255,.75), 0 0 40px rgba(150,60,255,.25)`; licht: `0 0 0 1px rgba(55,0,60,.25), 0 30px 50px -20px rgba(55,0,60,.6), 0 12px 24px -10px rgba(55,0,60,.35)`. Gewone kaart: dezelfde opbouw met ongeveer halve blur en dekking.
- Thema: donker = `@media (prefers-color-scheme:dark){:root:not([data-theme="light"])…}` plus `:root[data-theme="dark"]`, zoals de template al doet.
- Fotoregel: snijlijn van een figuur staat altijd tegen de onderrand van zijn kader.
- Beweging alleen onder `prefers-reduced-motion: no-preference`.
- Elke PR noemt de gebruikte skills (frontend-design, impeccable, ui-ux-pro-max:ui-styling).

## Review Focus

1. Niemand gekozen (`AWWIE` leeg) of "Verberg mij" aan: de kop toont alleen GW-blok en klok, geen lege avatar of "undefinede van 10"; tikken op de kop-knop opent nog steeds de teamsheet.
2. Deadline voorbij of geen volgende ronde: klok verdwijnt, kop springt niet in hoogte.
3. Manager zonder foto in `img/staand/`: initialen, geen kapotte afbeelding.
4. Cockpit (`index.html`): geen kop, geen tokens zichtbaar, bovenblok zoals nu, geen consolefouten.
5. Plakkende kop overlapt niets: het teamsheet-venster, het awardvenster, de onderbalk en de GW-knop liggen erboven; ankers/scrollen naar een award laten de kop het doel niet bedekken (`scroll-margin-top`).

---

### Task 1: Staande foto's

**Files:**
- Create: `scripts/staand_fotos.py`
- Create: `tests/test_staand_fotos.py`
- Create: `img/staand/<entry>.webp` (10 stuks, gegenereerd)

**Interfaces:**
- Produces: `onderkant(alpha: np.ndarray) -> int` (laatste rij met alpha > 128), `snijlijn(onderkanten: list[int], hoogte: int) -> int`, `knip(im: PIL.Image, y: int) -> PIL.Image`, `main(bron: str, uit: str)`. CLI: `python scripts/staand_fotos.py [bron] [uit]`, standaard `img/managers` → `img/staand` (later ook `juich-bron` → `img/juich`).
- Snijlijn = `min(onderkanten) - MARGE` met `MARGE = 4`; `SystemExit` als die snijlijn boven `0.6 * hoogte` ligt (iemand is te hoog afgeknipt, dan klopt "dezelfde lichaamshoogte" niet meer).

- [ ] **Step 1: Write the failing tests** (`unittest`, synthetische RGBA-beelden 100×200)

```python
def test_onderkant(self): # figuur rijen 20..150 → 150
def test_snijlijn_neemt_laagste_gemeenschappelijke(self):
    self.assertEqual(snijlijn([180, 150, 190], 200), 146)
def test_snijlijn_te_hoog_faalt(self):
    with self.assertRaises(SystemExit): snijlijn([100, 190], 200)   # 96 < 120
def test_knip_raakt_onderrand(self):
    uit = knip(beeld(figuur_tot=170), 146)
    self.assertEqual(uit.size, (100, 146))
    self.assertTrue((np.array(uit.split()[3])[-1] > 128).any())
```

- [ ] **Step 2: Run** `python -m unittest tests.test_staand_fotos -v` — Expected: FAIL (`ModuleNotFoundError`/import error).
- [ ] **Step 3: Implement** de vier functies; `main` leest alle `*.webp` in `bron`, rekent één snijlijn voor allemaal, schrijft `WEBP quality=82 method=6` naar `uit` en print per bestand de grootte. Import in de test via `sys.path` naar `scripts/` (zoals bestaande Python-tests).
- [ ] **Step 4: Run** de tests — Expected: PASS. Dan `python scripts/staand_fotos.py` — Expected: 10 regels, snijlijn rond 803 (Justin eindigt op 807).
- [ ] **Step 5: Controle:** contactblad van de 10 uitvoerbestanden bekijken (scratchpad): elke figuur raakt de onderrand, niemand afgeknipt boven de dij.
- [ ] **Step 6: Commit** `scripts/staand_fotos.py tests/test_staand_fotos.py img/staand/`.

### Task 2: Werelden, diepte en lettertype

**Files:**
- Modify: `scripts/awards_module.html` (CSS-deel, bovenaan de awards-regels)
- Modify: `scripts/awards_schil.html` (regels 17–18, Google Fonts-URL)
- Modify: `tests/test_awardspagina.py`

**Interfaces:**
- Produces CSS custom properties op `:root[data-alleen]`: de kleuren uit Global Constraints, `--diepte-show`, `--diepte-kaart` (licht- en donkerwaarde volgens het thema), `--f-kop:"Barlow Condensed","Barlow",system-ui,sans-serif`.
- Produces klassen `.aw-show` (box-shadow `var(--diepte-show)`, radius 20px) en `.aw-wkaart` (box-shadow `var(--diepte-kaart)`, radius 20px) voor de volgende PR's.
- Fonts-URL: `family=Barlow:ital,wght@0,500;0,600;0,700;0,800;1,800;1,900&family=Barlow+Condensed:ital,wght@1,800;1,900&display=swap` (zowel preload als noscript).

- [ ] **Step 1: Write the failing tests** in `test_awardspagina.py`:
  - `test_wereld_tokens`: `awards_pagina(...)` bevat `--pl:#37003C`, `--ar:#0c0710`, `--diepte-show`, en `Barlow+Condensed:ital,wght@1,800;1,900` precies twee keer.
  - `test_cockpit_zonder_awardswereld`: de gebouwde cockpittemplate (`sjabloon()`) zet nergens `data-alleen` op `<html>` (tokens blijven daar inert).
- [ ] **Step 2: Run** `python -m unittest tests.test_awardspagina -v` — Expected: de twee nieuwe tests FAIL (eerste), tweede mag al slagen; dat is dan bewijs dat de cockpit buiten schot blijft.
- [ ] **Step 3: Implement** tokens, thema-varianten en de twee klassen in de module; fonts-URL in de schil. `.aw-show`/`.aw-wkaart` moeten in JS voorkomen om `css_voor` te overleven: Task 3 gebruikt `.aw-show` niet, dus voeg ze toe aan een JS-constante `AWWERELD={show:"aw-show",kaart:"aw-wkaart"}` die Task 3 en latere PR's gebruiken.
- [ ] **Step 4: Run** de tests — Expected: PASS; `node --test tests/` blijft groen.
- [ ] **Step 5: Commit.**

### Task 3: Compacte kop

**Files:**
- Modify: `scripts/awards_module.html`
- Create: `tests/test_kop.mjs`

**Interfaces:**
- Consumes: `vsAftel(deadlineUtc,nuMs)`, `VSNU()`, `AWALLEEN`, `ikE` (uit `awardsPaneel`), `awTeams(gw)`, `D.league.rijen`, `D.deadline_utc`, `D.gw`, `AWWERELD`.
- Produces:
  - `awLeaguePlek(rijen, team) -> {plek:number, van:number} | null` (zuiver; `null` bij geen team of geen match).
  - `awAvatar(e, cls="") -> string`: ronde avatar op `img/staand/<e>.webp` (`background-size:260%`, `background-position:50% 6%` via een `<img>` met `object-fit:cover; object-position:50% 6%; transform:scale(2.6)` of als achtergrond; bouwerskeuze), met initialen-terugval via hetzelfde `onerror`/`.geen`-patroon als `awFoto`.
  - `awKop(gw, ikE, nuMs) -> string`: `<header class="aw-kop">` met (1) wit schuin blok `GW{gw}` (`--f-kop`, 900 cursief), (2) `<button class="aw-kop-jij" data-awjij aria-haspopup="dialog">`: met `ikE` avatar + "{plek}e van {van}", zonder `ikE` de tekst "Kies je team", (3) klok `GW{D.gw} over <b data-vsaftel>{rest}</b>` alleen als `vsAftel` iets teruggeeft. Achtergrond `--pl` met één violette PL-scherf rechts; tekst wit.
- CSS: `.aw-kop{position:sticky;top:0;z-index:…}` onder de z-index van `.aw-sheet`, `.awd-venster`, `.aw-onder` en `.aw-gwknop`; hoogte vast (≈52px) zodat de klok die verdwijnt niets laat springen; `scroll-margin-top` op scrolldoelen in `#awdeel` gelijk aan de kophoogte. Knoppen ≥44px, focus zichtbaar.

- [ ] **Step 1: Write the failing tests** (`tests/test_kop.mjs`, zelfde laadpatroon als `test_telefoon.mjs`, functie `awLeaguePlek`):

```js
const R=[{rank:1,team:'A'},{rank:2,team:'B'},{rank:2,team:'C'}];
test('plek in de league', ()=>{ assert.deepEqual({...c.awLeaguePlek(R,'C')}, {plek:2,van:3}); });
test('geen team of onbekend team', ()=>{ assert.equal(c.awLeaguePlek(R,''), null); assert.equal(c.awLeaguePlek(R,'X'), null); assert.equal(c.awLeaguePlek(null,'A'), null); });
```

- [ ] **Step 2: Run** `node --test tests/test_kop.mjs` — Expected: FAIL "awLeaguePlek niet gevonden in de template".
- [ ] **Step 3: Implement** `awLeaguePlek`, `awAvatar`, `awKop` en de CSS. `awKop` wordt alleen bij `AWALLEEN` gerenderd, als eerste kind van `#awdeel`, op elke tab. Het teamsheet-`<dialog>` blijft in de module maar staat los van de oude `.aw-jij`-knop (die verdwijnt in Task 4); `awBind` bindt de sheet aan `[data-awjij]` zoals nu. De bestaande `data-vsaftel`-tik (`VSTIK`) werkt de klok bij zonder extra code.
- [ ] **Step 4: Run** `node --test tests/` en `python -m unittest discover tests` — Expected: alles PASS.
- [ ] **Step 5: Commit.**

### Task 4: Bovenblok alleen op Overzicht

**Files:**
- Modify: `scripts/awards_module.html`
- Modify: `tests/test_kop.mjs`

**Interfaces:**
- Consumes: `AWBLAD`, `AWALLEEN`, `banner()`, `vsStrook()`, `wie`, `awKop`.
- Produces: `awBovenblok(blad, alleen) -> boolean` (zuiver): `true` als `!alleen || blad==="overzicht"`.

- [ ] **Step 1: Write the failing test**

```js
test('bovenblok alleen op Overzicht van de awardspagina', ()=>{
  assert.equal(c.awBovenblok('overzicht',true), true);
  assert.equal(c.awBovenblok('arena',true), false);
  assert.equal(c.awBovenblok('Keuzes',true), false);
  assert.equal(c.awBovenblok('arena',false), true);   // cockpit ongewijzigd
});
```

- [ ] **Step 2: Run** `node --test tests/test_kop.mjs` — Expected: FAIL "awBovenblok niet gevonden".
- [ ] **Step 3: Implement:** in de return van `awardsPaneel` wordt `${banner()}${vsStrook()}${wie}` alleen getekend als `awBovenblok(AWBLAD,AWALLEEN)`. Uit `wie` verdwijnt de `.aw-jij`-knop (de trigger zit nu in de kop); het sheet-`<dialog>` gaat naar een plek die op elke tab gerenderd wordt (direct na `awKop`). "Jouw week" blijft op Overzicht. Na het sluiten van de sheet gaat de focus terug naar `.aw-kop [data-awjij]` (regels rond 1837 en 2029 aanpassen). Oude `.aw-jij`-CSS die niet meer gebruikt wordt: verwijderen.
- [ ] **Step 4: Run** alle tests — Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 5: Eindcontrole, PR en live

- [ ] **Step 1:** `python scripts/dashboard.py` lokaal bouwen (zoals in eerdere PR's via scratchpad `bouw.py`); `index.html`/`awards.html` niet committen.
- [ ] **Step 2:** Playwright (`kijk.py`) op awards.html: 390 en 1440 px × licht en donker, plus `--rustig`; tabs Overzicht, Uitblinkers, Arena. Expected: kop plakt bij scrollen, geen horizontale scroll (`scrollWidth<=clientWidth`), geen consolefouten, bovenblok alleen op Overzicht; met lege `localStorage` (niemand gekozen) en met "Verberg mij" de Review Focus-punten 1–3 nagelopen; teamsheet opent vanuit de kop en ligt boven de kop.
- [ ] **Step 3:** Cockpit (`index.html`) laden: geen `.aw-kop`, geen consolefouten.
- [ ] **Step 4:** Tests: `node --test tests/` en `python -m unittest discover tests` groen.
- [ ] **Step 5:** Push `claude/awards-redesign-basis`, PR met Nederlandse uitleg, gebruikte skills (frontend-design, impeccable, ui-ux-pro-max:ui-styling), en het ontwerpdocument + PRODUCT.md erin. Bij goede kwaliteit zelf mergen (`--merge`), `ververs.yml` starten, Pages-build afwachten, live controleren, screenshots 390 licht+donker naar `C:\JustInspiration\Projecten\fpl-awards-screens\` en via SendUserFile.
