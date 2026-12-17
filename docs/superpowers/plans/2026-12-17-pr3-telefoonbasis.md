# PR 3 Telefoonbasis Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use `- [ ]`.

**Goal:** awards.html voelt op de telefoon als een app: tabs onder de duim, gameweek wisselen met één knop of een veeg, "wie ben jij" in één regel, uitleg ook op touch.

**Architecture:** Alles in `scripts/awards_module.html`. Alleen-awards-onderdelen achter `AWALLEEN`; tik-tooltips en tikdoelen ook in de cockpit (spec "Wat waar verschijnt"). Pure hulpfuncties (`awBuurGw`, `awVeeg`) zijn los getest.

**Tech Stack:** vanilla JS/CSS in de module, Node-tests via `tests/sjabloon.mjs`, Python unittest, Playwright.

**Spec:** docs/superpowers/specs/2026-12-17-awards-telefoon-design.md §2, "Wat waar verschijnt", "Werkwijze per PR".

## Global Constraints
- Geen tweede `<script>`-blok; index.html/awards.html nooit met de hand.
- Tikdoelen ≥ 44 px; onderbalk-tabs ≥ 48 px; `env(safe-area-inset-bottom)`.
- Hash `#awblad=` blijft; namen AWTAB/data-awtab niet hergebruiken.
- Animatie ≤ ~400 ms, alleen als uitleg, met reduced-motion-pad.
- Desktop (> 768 px): tabs bovenaan blijven; cockpit ziet er verder hetzelfde uit.
- `navigator.vibrate(8)` alleen na een geslaagde veeg, als het bestaat.

## Review Focus
1. Onderbalk of zwevende knop bedekt de laatste inhoud (voetregel, deelknop) → onderaan genoeg ruimte.
2. Seizoensoverzicht aan → geen weektabs/GW-knop die niets doen.
3. Veeg op de banner tijdens verticaal scrollen → mag géén gameweek wisselen.
4. Tik op een element met data-tip dat ook een actie heeft (tegel openen) → actie werkt nog; tip sluit bij tik ernaast.
5. Teamsheet: Esc/terug/tik op achtergrond sluit; focus keert terug; keuze blijft na herladen.

---

### Task 1: Pure hulpjes
**Files:** Modify `scripts/awards_module.html`; Test `tests/test_telefoon.mjs`
- Produces: `awBuurGw(gws:number[], gw:number, richting:-1|1) → number|null` (vorige/volgende bestaande GW); `awVeeg(dx:number, dy:number) → -1|0|1` (1 = naar volgende GW bij veeg naar links; vereist |dx| ≥ 48 en |dx| > 1.5·|dy|).
- [ ] Test: `awBuurGw([13,14,15],15,1)===null`, `awBuurGw([13,15],15,-1)===13`, `awBuurGw([13,14,15],14,1)===15`; `awVeeg(-60,10)===1`, `awVeeg(60,10)===-1`, `awVeeg(-40,0)===0`, `awVeeg(-60,50)===0`. Run `node --test tests/test_telefoon.mjs` → FAIL, implement, PASS. Commit.

### Task 2: Onderbalk + zwevende gameweekknop + veeg
- `.aw-onder` (nav, ≤768 px, alleen AWALLEEN en weekweergave) met 5 knoppen `data-awblad`, iconen in AWICOON-stijl, labels Overzicht · Uitblinkers · Keuzes · Pech · Arena; `aria-current` op de actieve. `.awd-tabs` en `.ix-acties` GW-knoppen verborgen op ≤768 px in AWALLEEN; `#awgw`-select verdwijnt op awards.html (desktop houdt ‹ › in `.ix-acties`).
- `.aw-gwknop` boven de balk: `‹ GW15 ›`, twee knoppen van 48 px.
- Veeg op `.awd-ban` (pointer, horizontaal) → `awVeeg` → `awBuurGw` → wissel + `vibrate(8)`.
- Verifiëren met Playwright (390/1440, licht/donker, rustig), geen overlap met de voetregel.

### Task 3: "Jij"-regel + teamsheet
- Regel `.aw-jij` (knop): kleurstip met gloed, "Jij", teamnaam, chevron; zonder keuze: "Kies je team, dan zie je de week vanuit jouw kant". Opent `<dialog class="aw-sheet">` met de 10 teams (`data-awwie`), huidige met vinkje. "Ander team"-knop en volledig keuzeblok weg.
- Python-test: geen `"Wie ben jij?"`-blok meer in de module-uitvoer zonder keuze is niet testbaar zonder DOM → Playwright-check.

### Task 4: Tik-tooltips + tikdoelen + tokens
- Touch (`pointerType==="touch"`): tik op `[data-tip]` toont het vak bij het element; tweede tik op hetzelfde of tik ernaast sluit. Hover-gedrag op muis ongewijzigd.
- `@media (pointer:coarse)`: knoppen in `#awdeel` en `#awalleen` ≥ 44 px. Meten: 0 zichtbare knoppen < 44 px op awards.html @390.
- Awards-tokens als custom properties bovenaan de module-CSS.

### Task 5: Eindcontrole, review, PR, merge, live
