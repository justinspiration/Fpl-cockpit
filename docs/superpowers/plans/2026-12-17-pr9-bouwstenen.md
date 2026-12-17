# PR 9: Bouwstenen (huisstijlblad) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** de gedeelde bouwstenen van spec §16.1 in `scripts/awards_module.html`, en de overgebleven oude omhulsels op awards.html (kaarten, koppen, schakelaars, knoppen, keuzelijstjes, voetnoten, tooltip) erin gestoken, zodat elke tab dezelfde taal spreekt.

**Architecture:** (1) Vier pure JS-hulpjes die markup maken voor latere onderdelen (Claude én Codex bouwen erop). (2) Eén CSS-blok onder `:root[data-alleen]` met de `aw-`-klassen en met overschrijvingen van de bestaande omhulsels (`.ar-kaart`, `.ar-kop h4`, `.ar-seg`, `.ar-jknop`, `select`, `.ar-noot`, `.hud`, `#ixtip`, `#awdeel .ix-acties button`). Geen markup van bestaande onderdelen herschrijven; die komen in hun eigen PR.

**Tech Stack:** vanilla JS/CSS in de module; node:test + vm; Python unittest; Playwright-screenshots via `kijk.py`.

**Spec:** `docs/superpowers/specs/2026-12-17-awards-redesign-design.md` §5, §16.1 (mockup 7).

## Global Constraints
- Alleen awards.html (`:root[data-alleen]`); de cockpit blijft ongewijzigd en bouwt foutloos.
- Nooit `index.html`/`awards.html` zelf bewerken; geen tweede `<script>`-blok; `scripts/state/` niet aanraken.
- `css_voor()` houdt alleen selectors waarvan de klassen als token in JS/schil voorkomen: elke nieuwe `aw-`-klasse moet in de JS staan (via de hulpjes).
- Knoppen ≥44px, schakelaar-items ≥36px, focus zichtbaar, `tabular-nums` voor getallen.
- Groen/roze alleen voor stijgen/dalen en Arena-licht.
- Werelden: PL = `.ar-vormk`, `.ar-kast`, `.hud` (puntenrace) en alles buiten de Arena-tab; Arena = overige `.ar-kaart` in de Arena-tab.

## Review Focus
1. Cockpit (`index.html`, leagues-tab) ziet er precies uit als vóór de PR.
2. Lichte modus: kaarten blijven donker met witte tekst (geen witte tekst op lichte achtergrond).
3. Keuzelijstjes (`select`) in Onderling en de GW-kiezer blijven bruikbaar: leesbare opties in donker en licht.
4. `.ar-seg`-knoppen met `aria-pressed="true"` zijn de enige witte pil; uitgeschakelde knoppen (`disabled`) blijven herkenbaar.
5. Geen horizontale scroll op 320/390px door grotere knoppen of koppen.

### Task 1: Hulpjes en `aw-`-klassen
**Files:** Modify `scripts/awards_module.html`; Create `tests/test_bouwstenen.mjs`.
**Produces (global functions, na `awAvatar`):**
- `awKaartkop(titel, sub="", vs=false, id="") -> string` → `<div class="aw-kk"><h3 id?>[<i class="aw-vs">VS</i>]titel</h3>[<small>sub</small>]</div>`, tekst ge-`esc`t.
- `awSchakelaar(label, items:[[waarde,tekst]], actief, attr) -> string` → `<div class="aw-sch" role="group" aria-label>` met `<button type="button" data-ATTR="waarde" aria-pressed="true|false">`.
- `awRij({plek, e, naam, sub, getal, eenheid, ik}) -> string` → `<li class="aw-rij[ ik]">` met `<span class="aw-plek">`, `awAvatar(e,"",true)`, `<span class="aw-rn"><b>naam</b><small>sub</small></span>`, `<span class="aw-rg">getal<small>eenheid</small></span>`.
- `awLeeg(titel, zin) -> string` → `<div class="aw-leeg">` met gedempt bekericoon (svg `aria-hidden`), `<b>`, `<span>`.
- CSS: `.aw-kk`, `.aw-vs`, `.aw-sch`, `.aw-knop` (+`.p`/`.s`/`.r`), `.aw-tag`, `.aw-chip`, `.aw-rij`, `.aw-plek`, `.aw-rn`, `.aw-rg`, `.aw-leeg`, met de maten/kleuren van §16.1; Arena-varianten onder `.aw-ar`.
- [ ] Test (`tests/test_bouwstenen.mjs`, context `{esc, awAvatar:e=>"<av "+e+">"}`):
  - `awKaartkop('Vorm','laatste 5','',false,'')` bevat `class="aw-kk"`, `<h3>Vorm</h3>`, `<small>laatste 5</small>`; met `vs=true` bevat `<i class="aw-vs">VS</i>`; `awKaartkop('<b>')` bevat `&lt;b&gt;`.
  - `awSchakelaar('Periode',[['3','3'],['5','5']],'5','arvorm')` bevat `data-arvorm="5" aria-pressed="true"` en `data-arvorm="3" aria-pressed="false"` en `role="group"`.
  - `awRij({plek:8,e:'1',naam:'Justin',sub:'Reijning',getal:884,eenheid:'−111',ik:true})` begint met `<li class="aw-rij ik">`, bevat `<av 1>` en `884<small>−111</small>`; zonder `ik` → `class="aw-rij"`.
  - `awLeeg('Nog niet uitgereikt','Wacht op de eerste winnaar.')` bevat beide teksten en `aria-hidden="true"`.
- [ ] Run `node --test tests/test_bouwstenen.mjs` → FAIL (niet gevonden). Implementeer. → PASS. `node --test tests/*.mjs` en `python -m unittest discover tests` groen. Commit.

### Task 2: Oude omhulsels in de nieuwe taal
**Files:** Modify `scripts/awards_module.html`, `tests/test_awardspagina.py`.
- CSS onder `:root[data-alleen]` (na de tokens):
  - `.ar-kaart` (Arena-tab) → Arena-wereldkaart (donker `--ar`, groen/roze zijlicht, radius 20, `--diepte-kaart`, witte tekst); `.ar-vormk, .ar-kast, .hud` → PL-wereldkaart (radiaal paars, scherf in `::before`).
  - `.ar-kop h4`, `.hud` titel → kaartkop-letter (Barlow Condensed 900 cursief, hoofdletters, 26px); `.ar-tag` → schuin wit label.
  - `.ar-seg` → schakelaar (§16.1); `.ar-jknop` → secundaire knop (≥44px); `select` binnen de module → donker veld met witte tekst, 44px, opties donker.
  - `.ar-noot`, `.hud-noot` → 12,5px 60% wit.
  - `#ixtip` → witte ballon, tekst `--pl`, Barlow 600 13px, radius 12.
  - `#awdeel>.ix-acties button` → secundaire knop.
- [ ] Test (python): `test_bouwstenen_alleen_awards` — de awards-HTML bevat `:root[data-alleen] .ar-seg button[aria-pressed="true"]` en `:root[data-alleen] #ixtip`; de cockpit-HTML (render_web) bevat `.aw-sch{` niet zonder `data-alleen`-prefix (zoek `\n.aw-sch{` → niet aanwezig).
- [ ] RED, implementeer, GREEN. Screenshots 390 donker/licht alle 5 tabs, 1440 donker Arena, rustig; cockpit leagues-tab vóór/na vergelijken (pixelverschil alleen door data, niet door stijl). Expected: Review Focus 1–5. Commit.

### Task 3: Review, PR, live
- [ ] Opus-reviewer op de branch; Critical/Important RED→GREEN; PR (skills: writing-plans, executing-plans, TDD, frontend-design, impeccable, ui-ux-pro-max:ui-styling); merge; ververs.yml; live check; screenshots naar Justin.
