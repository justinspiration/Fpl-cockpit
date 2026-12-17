# PR 1 — Voorspel het duel + deadline-teller — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Op awards.html kan elke vriend vóór de deadline per Arena-duel van de volgende GW kiezen wie wint, ziet hij een aftellende deadline met zijn tegenstander, en ziet hij na de GW hoeveel hij goed had.

**Architecture:** Kleine pure functies (top-level `function`, testbaar met de bestaande vm-extractie) voor sleutel, slot, score en aftellen; weergave in de bestaande `arenaBlad()`-kaart "Volgende ronde" en een deadline-strook onder de banner in `awDeelkaart()`; klikhandlers in `awBind()`. Opslag in localStorage, sleutel `awVoorsp`. Alles in `scripts/dashboard_template.html`, binnen het hoofdscript.

**Tech Stack:** vanilla JS/CSS in de template, Python-bouw (`dashboard.py`), `node --test`, Playwright (Python) voor de visuele controle.

**Spec:** `docs/superpowers/specs/2026-12-17-awards-telefoon-design.md` (onderdeel 8, volgorde aangepast voor de deadline)

## Plaats in het geheel

Dit is PR 1 van 12. Elke volgende PR krijgt een eigen plan in
`docs/superpowers/plans/`, geschreven bij de start van die PR, omdat elke PR
voortbouwt op wat de vorige opleverde (vooral PR 2, de snelheid, verplaatst de
awardscode naar een eigen bestand). Volgorde: 1 voorspellen · 2 snelheid ·
3 telefoonbasis · 4 bottom sheet · 5 Arena op de telefoon · 6 trofeeënmuseum ·
7 beginscherm · 8 story + onthulling · 9 rivaal · 10 trofee veroverd ·
11 designronde · 12 Wrapped (later).

## Global Constraints

- Bewerk alleen `scripts/dashboard_template.html`; nooit `index.html`, `awards.html`, `scripts/state/arena.json`.
- Geen tweede `<script>`-blok; nieuwe code binnen het hoofdscript.
- Namen `AWTAB`/`data-awtab` niet hergebruiken. Nieuwe namen krijgen prefix `vs`/`VS`.
- Nul verzonnen data: score alleen uit gespeelde, niet-voorlopige duels.
- Voorspellen, teller en strook alleen als `AWALLEEN` (awards.html). De cockpit blijft ongewijzigd.
- Tikdoelen ≥ 44 px. Kleur nooit alleen: een gekozen knop krijgt ook `aria-pressed="true"` en een vinkje.
- Animatie alleen als hij iets uitlegt, met reduced-motion-pad.
- Koppen Barlow 800 cursief; kleur van een manager alleen waar hij iets betekent (de gekozen winnaar).
- Design-skills lezen vóór Task 3: frontend-design, impeccable (polish/animate), UI/UX Pro Max (lokale kopieën; scripts niet draaien). In de PR vermelden.

## Review Focus

1. Deadline verstreken terwijl de pagina openstaat → knoppen gaan op slot zonder herladen (bij de volgende tik of tellertik), keuze blijft zichtbaar.
2. `volgende.gw` ligt vóór `D.gw` (data al doorgeschoven) → die ronde telt als op slot.
3. Duel nog `voorlopig` of `gespeeld:false` → telt niet mee in de score.
4. Paar in omgekeerde volgorde in `duels` t.o.v. `volgende.paren` → zelfde voorspelling wordt gevonden.
5. localStorage geblokkeerd of corrupte JSON → pagina blijft werken, voorspellen gewoon niet bewaard.

---

### Task 1: Pure functies voor voorspellen en aftellen

**Files:**
- Modify: `scripts/dashboard_template.html` (direct boven `function awDeelkaart(`)
- Test: `tests/test_voorspellen.mjs` (nieuw, zelfde extractie als `tests/test_regels.mjs`)

**Interfaces:**
- Produces:
  - `vsPaar(a: string, b: string) -> string` — vaste sleutel, de twee entries oplopend als tekst gesorteerd, verbonden met `-`.
  - `vsOpSlot(gw: number, dGw: number, deadlineUtc: string, nuMs: number) -> boolean` — `true` als `gw < dGw`, of als `gw === dGw` en `nuMs >= Date.parse(deadlineUtc)`. `false` als `gw > dGw`.
  - `vsUitkomst(duel: {winnaar: string|null}) -> string` — `duel.winnaar` of `"g"`.
  - `vsScore(keuzes: {[paar: string]: string}, duels: Array<{a,b,winnaar,gespeeld,voorlopig}>) -> {goed: number, totaal: number}` — alleen duels met `gespeeld && !voorlopig && b` én een keuze.
  - `vsAftel(deadlineUtc: string, nuMs: number) -> string|null` — `null` als verstreken; anders `"2d 4u"` (≥ 1 dag), `"5u 12m"` (≥ 1 uur), `"12m"` (minimum `"1m"`).
  - `vsLees() -> {[gw: string]: {[paar: string]: string}}` en `vsBewaar(gw: number, paar: string, keuze: string|null)` — localStorage `awVoorsp`, try/catch, `null` wist de keuze.

- [ ] **Step 1: Schrijf de falende tests**

```js
test('paar is ongevoelig voor volgorde', ()=>{
  assert.equal(c.vsPaar('718133','217359'), c.vsPaar('217359','718133'));
});
test('op slot rond de deadline', ()=>{
  const d='2026-12-19T11:00:00+00:00', t=Date.parse(d);
  assert.equal(c.vsOpSlot(16,16,d,t-1), false);
  assert.equal(c.vsOpSlot(16,16,d,t), true);
  assert.equal(c.vsOpSlot(15,16,d,t-1e9), true);
  assert.equal(c.vsOpSlot(17,16,d,t+1e9), false);
});
test('score telt alleen gespeelde, definitieve duels', ()=>{
  const k={[c.vsPaar('1','2')]:'1',[c.vsPaar('3','4')]:'g',[c.vsPaar('5','6')]:'5',[c.vsPaar('7','8')]:'7'};
  const duels=[{a:'2',b:'1',winnaar:'1',gespeeld:true},          // omgekeerd, goed
               {a:'3',b:'4',winnaar:null,gespeeld:true},         // gelijk, goed
               {a:'5',b:'6',winnaar:'6',gespeeld:true},          // fout
               {a:'7',b:'8',winnaar:'7',gespeeld:true,voorlopig:true}]; // telt niet
  assert.deepEqual({...c.vsScore(k,duels)}, {goed:2,totaal:3});
});
test('aftellen', ()=>{
  const d='2026-12-19T11:00:00+00:00', t=Date.parse(d), u=3600e3;
  assert.equal(c.vsAftel(d,t-(52*u+5*60e3)), '2d 4u');
  assert.equal(c.vsAftel(d,t-(5*u+12*60e3)), '5u 12m');
  assert.equal(c.vsAftel(d,t-30e3), '1m');
  assert.equal(c.vsAftel(d,t), null);
});
```

- [ ] **Step 2:** `node --test tests/test_voorspellen.mjs` → FAIL (functie niet gevonden).
- [ ] **Step 3:** Implementeer de functies als top-level `function`-declaraties (afsluitend met `\n}` op kolom 0, zodat de extractie werkt). `vsLees`/`vsBewaar` niet in de vm-test (gebruiken localStorage).
- [ ] **Step 4:** `node --test tests/test_voorspellen.mjs` en `node --test tests/test_regels.mjs` → PASS.
- [ ] **Step 5:** Commit `Voorspellen: rekenfuncties en tests`.

### Task 2: Voorspellen in de kaart "Volgende ronde"

**Files:**
- Modify: `scripts/dashboard_template.html` — `arenaBlad()` (sectie `volgende`, rond `const volgende=paren.length?`), `awBind()`, CSS bij de `.ar-`-regels.

**Interfaces:**
- Consumes: Task 1.
- Produces: sectie `id="arvoorsp"`; knoppen `data-vskies="<paar>|<keuze>"` (keuze = entry of `g`); globale `VSNU()` = `Date.now()` (één plek, zodat een test de tijd kan vastzetten).

- [ ] **Step 1:** Alleen als `AWALLEEN && paren.length`: kop "Voorspel GW{V.gw}" met status `nog {vsAftel}` of `Op slot`; per paar (jouw duel bovenaan) een rij met drie knoppen `[foto+voornaam A] [Gelijk] [voornaam B+foto]`, elk ≥ 44 px, `aria-pressed`. Gekozen knop: rand en gloed in de managerkleur (`kl(e)`), vinkje. Op slot: knoppen `disabled`, keuze blijft zichtbaar, niet-gekozen gedimd.
- [ ] **Step 2:** Onder de rijen: "{n} van {paren.length} voorspeld" vóór de deadline.
- [ ] **Step 3:** In `awBind()`: klik op `[data-vskies]` → als niet `vsOpSlot(...)`: `vsBewaar` (tweede tik op dezelfde keuze wist hem), `navigator.vibrate?.(8)`, `arHerteken("vs")`, focus terug op dezelfde knop. Op slot geworden sinds tekenen: alleen opnieuw tekenen.
- [ ] **Step 4:** Bouw lokaal (zie Task 4), open awards.html op 390 px: kiezen, wissen, herladen (keuze blijft), focus en toetsenbord (Tab/Enter) werken.
- [ ] **Step 5:** Commit `Voorspellen: kiezen per duel`.

### Task 3: Score na de GW en deadline-strook

**Files:**
- Modify: `scripts/dashboard_template.html` — `arenaBlad()` (duelRij en kaart "Alle duels"), `awDeelkaart()` (strook na `${banner()}${wie}`), `awBind()`, CSS.

**Interfaces:**
- Consumes: Task 1, Task 2 (`#arvoorsp`).
- Produces: strook `.vs-strook` met knop `data-vsnaar`; één globale teller `VSTIK` (setInterval 30 s) die alleen `[data-vsaftel]`-tekst bijwerkt en zichzelf stopt als er geen element meer is.

- [ ] **Step 1:** In "Alle duels" van een gespeelde GW met keuzes: per duel jouw keuze met ✓ of ✗ (tekst + icoon, niet alleen kleur); in de kop "Jouw voorspelling: {goed} van {totaal}" en daaronder "Seizoen: {som goed} van {som totaal}" over alle GW's in `vsLees()`.
- [ ] **Step 2:** Strook onder de banner (alleen `AWALLEEN`, alleen als `vsAftel` niet `null` en `V.gw === D.gw`): "GW{gw} · deadline {dag hh:mm} · nog <span data-vsaftel>…</span>", met jouw tegenstander (foto + voornaam) als `AWWIE` gekozen is, en knop "Voorspel" (of "{n}/5 voorspeld"). Tik → `zetBlad("arena")` en scroll naar `#arvoorsp` (smooth, of auto bij reduced motion).
- [ ] **Step 3:** `VSTIK` werkt de tekst bij; bij verstrijken van de deadline één keer `awardsPaneel()`.
- [ ] **Step 4:** Commit `Voorspellen: score, seizoen en deadline-strook`.

### Task 4: Controle, PR, merge, live

- [ ] **Step 1:** Checks: `python -m py_compile scripts/*.py`; JS-syntax (scriptinhoud naar tijdelijk bestand, `node --check`); `node --test tests/test_regels.mjs tests/test_voorspellen.mjs`; `python -m unittest tests/test_arena.py`.
- [ ] **Step 2:** Lokale webbouw in een tijdelijke map: `render_web` op `data/dashboard.json` + awards-voorvoegsel zoals in `dashboard.py` (regels ~2058–2065), `img/` en `data/` erbij, `python -m http.server`.
- [ ] **Step 3:** Playwright: 390×844 en 1440×900, licht en donker, `reduced_motion="reduce"`; aanvragen naar premierleague.com, githubusercontent, supabase en jsdelivr geblokkeerd. Controleer: `scrollWidth <= innerWidth`, geen consolefouten, knoppen ≥ 44 px in `#arvoorsp` en `.vs-strook`, index.html toont geen strook en geen voorspelknoppen. Tijd vastzetten na de deadline (`VSNU` overschrijven) → op slot.
- [ ] **Step 4:** Designronde met de drie skills; niet goed genoeg → nog een ronde.
- [ ] **Step 5:** Screenshots 390 px licht/donker naar `C:\JustInspiration\Projecten\fpl-awards-screens\pr1-*.png`.
- [ ] **Step 6:** Push branch, PR (Nederlands, skills vermeld, screenshots), merge, workflow starten (`gh api -X POST repos/justinspiration/Fpl-cockpit/actions/workflows/ververs.yml/dispatches -f ref=main`), run volgen; bij conflict op "Wegschrijven" opnieuw starten; live awards.html controleren.
