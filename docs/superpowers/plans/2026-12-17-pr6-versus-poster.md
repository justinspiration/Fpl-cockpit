# PR 6: Versus-poster Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** de Arena-hero op awards.html wordt de goedgekeurde fight-poster (spec §6, mockup 1): Arena-wereld, groen licht achter thuis, roze achter uit, rook, MATCHDAY-getal, grote namen in de rook, "tale of the tape" eronder.

**Architecture:** in `arenaBlad()` in `scripts/awards_module.html` krijgt `md(d,true)` een tweede pad: `AWALLEEN ? mdPoster(d) : <huidige hero>`. De cockpit houdt de huidige hero (spec §14). Pure hulpjes voor de data van de tape; CSS onder nieuwe `mp-`-klassen. Mini-duels krijgen op awards.html de Arena-kleuren.

**Spec:** `docs/superpowers/specs/2026-12-17-awards-redesign-design.md` §5, §6, §14.

## Global Constraints
- Alle constraints van PR 5 (geen index/awards.html bewerken, één script, `scripts/state` niet aanraken, nul verzonnen data).
- Tekst wit; groen `--ar-groen` / roze `--ar-roze` alleen als licht en rand. Kaart altijd donker, diepte `var(--diepte-show)`.
- Fotoregel: vechters (`img/vs/<e>-r|l.webp`, onderkant = rand) met `bottom` op de posterrand; buitenste schouder deels zichtbaar.
- Namen passen altijd: `WESSEL vs RAFAEL` binnen 16px marge op 390px.
- Na de wedstrijd: score groot tussen de namen, verliezer grijs. Live (`d.voorlopig`): label "LIVE · voorlopig", niemand grijs.
- Beweging alleen bij `prefers-reduced-motion: no-preference`; bestaande `wacht`/`wissel`/`MDGEZIEN`-logica blijft.
- Overzicht krijgt de poster pas in de PR van de gameweekbanner (paginaopbouw Overzicht).

## Review Focus
1. Duel met manager zonder VS-foto: initialen, poster breekt niet.
2. Gelijkspel na de wedstrijd: niemand grijs, "Gelijkspel".
3. Arena nog niet begonnen (alles 0): tape toont 0–0–0 en "Ronde 1 · eerste ontmoeting", geen lege cellen.
4. Desktop (container ≥ 640px): poster links, tape rechts, geen overlap.
5. Delen als afbeelding (`awDeel` op `#mdhero`) blijft werken; de deelknop staat binnen de poster.

### Task 1: Data voor de tape (pure hulpjes)
**Files:** Modify `scripts/awards_module.html`; Create `tests/test_poster.mjs`.
**Produces:**
- `mdVorigeGw(archief) -> {gw:number, sc:{[entry]:number}} | null`: laatste gameweek in `archief.gameweeks`, score = `punten - straf` per entry.
- `mdNaamTekens(a,b) -> number`: lengte van beide voornamen samen (voor de lettergrootte, `--nl`).
- [ ] Test: archief `{gameweeks:{"14":{managers:[{entry:1,punten:50,straf:4}]},"15":{managers:[{entry:1,punten:60,straf:0},{entry:2,punten:40,straf:8}]}}}` → `{gw:15, sc:{"1":60,"2":32}}`; leeg/ontbrekend → `null`. `mdNaamTekens("Wessel","Rafael")===12`.
- [ ] Run `node --test tests/test_poster.mjs` → FAIL (niet gevonden). Implementeer. Run → PASS. Commit.

### Task 2: Poster
**Files:** Modify `scripts/awards_module.html`.
**Consumes:** `awVs`, `awLeaguePlek`, `mdVorigeGw`, `mdNaamTekens`, `AWWERELD.show`, `plekVan`, `staat`, `vnaam`, `anaam`, `begonnen`, `vsUit`.
- `mdPoster(d)` → `<figure class="md-hero mp aw-show …" id="mdhero" data-md=…>` met:
  - `.mp-poster` (hoogte 500px telefoon): lagen achtergrond (radiaal `#3d0645 → #24002b → #12001a`), twee gedempte PL-scherven, licht (groen 10%/28%, roze 90%/28%), `.mp-kop` (wit riem-label MATCHDAY + getal Barlow Condensed 900 cursief 118px, gecentreerd bovenin, achter de spelers), twee `.md-kant` met `.md-foto` (hoogte 340px, dicht bij elkaar, witte 1px rand + gloed in eigen licht), `.mp-rook` (SVG-filter `#mprook`, feTurbulence `.012 .03`, 4 octaven, seed 7) onderin, vignet, `.mp-namen` (namen, "vs" of de score), deelknop `.md-deel`.
  - Lettergrootte namen: `font-size:min(64px, calc((100cqw - 96px) / (var(--nl) * .5)))`.
  - `.mp-tape`: teamnamen; rijen Klassement (`awLeaguePlek`, "6e"), `GW{vorige.gw}` (punten, laagste gedimd), Arena (`w–g–v` uit `plekVan`); contextregel = de bestaande tekst (`Ronde 1 van de Arena` / `Xe tegen Ye`, `Onderling …`/`Eerste ontmoeting`; na de wedstrijd "X wint" / "Gelijkspel" + verschilmaker + voorspelling).
  - Live: `<span class="mp-live">LIVE · voorlopig</span>` boven de namen.
- Container ≥ 640px: grid poster | tape.
- Beweging: `wissel` → getal slaat in, kanten schuiven in, licht flitst; daarna deinen; rook drijft (transform, 40s heen en weer). Alles uit onder `reduce`.
- Mini-duels op awards.html: achtergrond `--ar` met groen/roze zijlicht i.p.v. clubkleuren.
- [ ] Bouw lokaal, screenshots 390/1440 licht/donker/rustig, met `NEP=1` (gespeelde duels) en zonder. Expected: Review Focus 1–5, geen consolefouten, geen horizontale scroll. Commit.

### Task 3: Review, PR, live
- [ ] Tests groen; reviewer op de branch; fixes RED→GREEN; PR met skills (frontend-design, impeccable, ui-ux-pro-max:ui-styling); merge, workflow, live, screenshots naar Justin.
