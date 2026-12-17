# Awardspagina: telefoon eerst — ontwerp

Datum: 17 december 2026 (vóór de deadline van GW16, za 19 dec 12:00)
Pagina: https://justinspiration.github.io/Fpl-cockpit/awards.html

## Waarom

De league (10 vrienden) opent de awards elke week, bijna altijd op de telefoon.
De pagina moet daar het fijnste FPL-ding zijn dat ze openen: snel, met de duim
te bedienen, leuk om op te tikken en te vegen. Het moet eruitzien alsof een
professionele designer het maakte. Justin legt extra nadruk op design: elk
onderdeel dat we bouwen of al hebben (banner, winnaarskaart, matchday,
grafieken, trofeeën) moet mooi en functioneel zijn.

## Doelen

- Eerste bruikbare weergave van awards.html binnen ~1 seconde op 4G (gemeten).
- Alles wat je vaak doet zit onder de duim; tikdoelen ≥ 44 px; geen informatie
  die alleen bij hover verschijnt.
- Een paar interacties die de week leuker maken: story, voorspellen, rivaal,
  trofeeën die je echt verovert.
- Een trofeeënkast die eruitziet als een vitrine in een voetbalmuseum, waarin
  elke trofee maar bij één manager staat.

## Niet-doelen

- De cockpit (index.html) verandert niet van uiterlijk of gedrag, behalve dat de
  awards daarin dezelfde verbeteringen krijgen.
- Geen gedeelde backend voor voorspellingen in deze ronde (eerst lokaal).
- Geen PL-logo, geen PL-font.

## Anti-doelen (dan is het mislukt, ook als het technisch werkt)

- Het ziet eruit als een template of als AI-slop: generieke kaarten, willekeurige
  gradiënten, emoji als iconen, kleur zonder betekenis.
- Animaties die niets uitleggen, of die er zonder reduced-motion-pad zijn.
- awards.html laadt nog steeds de hele cockpit.
- Getallen of zinnen die niet uit de data komen (huisregel: nul verzonnen data).
- De site blijft eindeloos laden (de val met een tweede `<script>`-blok).

## Wat er nu is (bevindingen 17 dec)

- awards.html = index.html met een vlag; laadt ~330 KB HTML + ~630 KB data
  (gzip), tekent de cockpit onzichtbaar en klikt zelf door naar de awards.
  Gemeten op een snelle pc met warme cache: 3,9 s tot de awards in beeld staan.
  De awards hebben ~45 KB data nodig (`awards`, `arena`, `archief`, `league`
  plus een handvol spelers uit `db`).
- Op 375–390 px: "Wie ben jij?" vult het eerste scherm; gameweek kies je op twee
  plekken; de tabs lopen buiten beeld; 40 van 51 knoppen < 44 px; de Arena-tabel
  past alleen door verborgen kolommen; `data-tip`-uitleg is op touch onzichtbaar.
- De Arena start in GW16; stand staat nog op 0. `deadline_utc` staat in de data.
- Lichte en donkere modus bestaan (`data-theme`, `prefers-color-scheme`).
- Supabase is gekoppeld, maar alleen voor de eigen rij van een ingelogde
  gebruiker.

## Aanpakken voor de snelheid

| | Aanpak | Afweging |
|---|---|---|
| **A (gekozen)** | Awardscode naar één eigen bronbestand; `dashboard.py` voegt het bij het bouwen in het hoofdscript van de cockpit én in een kleine eigen schil voor awards.html, met eigen `data/awards.json` | Eén bron, cockpit ongewijzigd, awards.html ~10× kleiner. Regel "alles in de template" verandert voor de awards. |
| B | Eén template, awardsmodus slaat de cockpit over | Alles blijft in de template, maar 19.000 regels die bij het laden draaien achter een schakelaar zetten is foutgevoelig; pagina niet kleiner. |
| C | Alleen sneller laten lijken (cache, skelet) | Eerste bezoek blijft traag. |

Justin koos A.

## Ontwerp

### 1. Kleine, snelle awardspagina (aanpak A)

- Awards-JS en -CSS (nu verspreid over de template: o.a. rond regels 1600,
  4000–4800 voor CSS en 10741–11700 voor JS, plus `puntenrace`) gaan naar
  één bronbestand, bijvoorbeeld `scripts/awards_module.html` met een `<style>`-
  en een scriptdeel. Alleen het scriptdeel wordt *in* het bestaande hoofdscript
  geplakt: nooit een tweede `<script>`-blok (render_web sluit op de laatste
  `</script>`).
- Gedeelde hulpjes die de awards gebruiken (`$`, `esc`, `shirtKleur`,
  `spelerFoto`, `fotoAlt`, `fotoFout`, `ixLijn`, tooltip `IXTIP`, spelermenu
  `[data-sp]`) worden óf mee verhuisd naar een klein gedeeld deel, óf in de
  awardsschil in een minimale vorm geleverd. Builder kiest; de cockpit mag niet
  breken.
- `dashboard.py` schrijft naast `data/dashboard.json` een `data/awards.json`
  met alleen wat de awards nodig hebben (incl. `deadline_utc`, `gw`, en de
  spelers uit `db` die in awards/arena voorkomen: id, naam, club, code).
  De awardsschil haalt die op volgens hetzelfde patroon (eerst
  raw.githubusercontent.com, dan lokaal), met een eigen laadscherm/skelet.
- awards.html wordt uit de schil gebouwd, niet meer uit index.html.
  De workflow (`ververs.yml`, `git add`) moet `data/awards.json` meenemen.
- Meten vóór en na: Playwright met 4G-throttling (Fast 4G-profiel) en 4×
  CPU-vertraging, tijd tot de banner zichtbaar en bruikbaar is. Doel ≤ 1 s
  bij herhaald bezoek met cache; eerste bezoek zo laag mogelijk, rapporteren.
- Spelerfoto's en managerfoto's onder de vouw lazy laden.

### 2. Telefoonbasis

- **Vaste onderbalk** (≤ 768 px) met 5 tabs: Overzicht · Uitblinkers · Keuzes ·
  Pech · Arena. Elk een eigen lijnicoon (zelfde stijl als `AWICOON`) en kort
  label, ≥ 48 px hoog, `env(safe-area-inset-bottom)`. Hash `#awblad=` blijft.
  Op desktop blijven de tabs bovenaan.
- **Zwevende gameweekknop** `‹ GW15 ›` net boven de onderbalk. De
  gameweek-select bovenaan verdwijnt op de awardspagina (de cockpit houdt
  zijn kop). Vegen links/rechts op de banner wisselt ook de gameweek.
- **"Wie ben jij?" wordt één regel** (`Jij: Reijning Champion ▾`); tikken
  opent een sheet met de 10 teams. Bij een eerste bezoek zonder keuze een
  korte, rustige uitnodiging in die regel, niet het hele scherm.
- **Tikdoelen ≥ 44 px**; `data-tip` opent op touch bij tikken een klein
  popover-vak (tweede tik of tik ernaast sluit). Op desktop blijft hover.
- Trillen (`navigator.vibrate(8)`) alleen bij een geslaagde swipe-actie, als
  de browser het kent; niets hangt ervan af (iOS heeft het niet).
- Ontwerptokens voor de awards vastleggen: Barlow 800 cursief voor koppen,
  schuine vlakken, krijtstreep, typeschaal, ruimtes, managerkleuren met gloed.

### 3. Award-details als bottom sheet

- Op de telefoon opent een award uit het overzicht als sheet van onderen
  (max ~88 % hoogte, greepje bovenaan, omlaag vegen of tik op de achtergrond
  sluit, scroll binnen de sheet). Desktop houdt de dialoog in het midden.
- Focus vast in de sheet, Escape sluit, focus terug naar de knop.

### 4. Arena op de telefoon

- Stand als **kaartlijst**: per manager één rij met plek, pijl, naam en
  kleur, punten groot, W-G-V en laatste 5 klein. Tik = profiel klapt open
  (bestaand profiel). FLIP-animatie bij "speel af" blijft werken.
- **Matchday-fixtures als scroll-snap-carrousel** met zichtbaar deel van de
  volgende kaart; tikken kiest de held zoals nu.

### 5. Trofeeënmuseum (vervangt de huidige trofeeënkast)

Regel: **elke trofee staat bij precies één manager**: wie hem dit seizoen het
vaakst won. Hetzelfde voor elke pechprijs (wie hem het vaakst kreeg).

- Telling per award over alle definitieve gameweeks (niet `voorlopig`,
  niet `gelijk`).
- Gedeelde winst telt **naar rato** (besloten door Justin): wint een award met
  z'n drieën, dan krijgt elk ⅓. Op de kaart: "3× alleen, 4× gedeeld".
  Gerekend op de data t/m GW15: 8 managers bezitten iets, geen gelijke stand
  aan kop.
- Gelijke stand in aantal: de huidige houder houdt hem (je moet hem
  overtreffen, niet evenaren). Bij de allereerste toekenning: wie dat
  aantal het eerst bereikte. *(Mijn keuze.)*
- Weergave: een museumzaal. Bovenste vitrine "Erezaal" met de 12 trofeeën op
  sokkels achter glas, spotlicht, gegraveerd naamplaatje met houder en aantal.
  Onder een aparte, rommeligere kast "De Schandkast" voor de 12 pechprijzen,
  met een eigen grappige toon (scheef bordje, roestig, afgebladderd).
  *(Mijn keuze.)*
- Bovenaan een filter: "Hele league" of één manager ("Jouw vitrine": alleen de
  trofeeën die jij nu bezit, lege sokkels met stippellijn voor de rest).
- **Hover (desktop) en tik (telefoon)** op een trofee toont een kaart: naam,
  waar hij voor is (`AWUITLEG`), houder en aantal, de nummer twee, en wat jij
  nodig hebt om hem over te nemen ("Sem 4×, jij 2× · nog 3 om hem te pakken").
  Op de telefoon opent die kaart als bottom sheet.
- **Ontwerp van de trofeeën**: 24 eigen SVG-illustraties (12 trofeeën, 12
  pechprijzen), elk met een eigen silhouet dat bij de award past (beker, schaal,
  schoen, bal, schild, sleutel …), metaal met verloop en lichtrand, één
  belichtingsrichting, werkend in licht en donker. Pechprijzen in mat, gedeukt
  of roestig materiaal. Geen emoji, geen stockafbeeldingen.
- Ook in "Jouw week"-regel en profiel: aantal trofeeën dat je *bezit*.

### 6. Op het beginscherm

- `manifest.webmanifest` (naam, korte naam "Awards", start_url awards.html,
  display standalone, thema- en achtergrondkleur), iconen 192/512 + maskable +
  `apple-touch-icon`. Icoon eigen ontwerp (geen PL-logo).
- Kleine service worker: schil en iconen uit cache, `awards.json`
  netwerk-eerst met terugval op cache.

### 7. "Jouw week in 30 seconden" (story) met onthulling

- Schermvullend, voortgangsbalkjes, tik rechts = verder, links = terug,
  vasthouden = pauze, omlaag vegen = sluiten.
- Dia's: (1) onthulling weekwinnaar — kaart vasthouden om te onthullen, korte
  animatie, daarna blijft hij open (localStorage per GW); de banner verbergt
  de top 3 tot de onthulling; (2) jouw score en plek; (3) jouw duel;
  (4) jouw award of pechprijs; (5) de verschilmaker; (6) wie je volgende week
  treft; (7) deelbare afbeelding (bestaande `awDeel`).
- Zonder gekozen team: dia's die over "jou" gaan vallen weg.

### 8. Voorspel het duel + deadline-teller

- In "Volgende ronde": per duel kies je wie wint (of gelijk). Opslag in
  localStorage per GW. Op slot na `deadline_utc`.
- Na de GW: jouw score als voorspeller (goed/totaal, seizoenstotaal).
- Deadline-teller in de kop: "GW16 · 1d 22u · jij tegen Sem", tik = naar
  voorspellen.
- Gedeeld voorspellen (later): Supabase-tabel met lezen-voor-iedereen,
  schrijven-alleen-eigen, inlog per vriend, en een slot op de server bij de
  deadline.

### 9. Rivaal-modus

- Pin één tegenstander (sheet). Strook bovenaan: seizoensrecord op
  weekscores sinds GW1 (min hits), verschil deze week, Arena-onderling, wie er
  meer trofeeën bezit. Jij en je rivaal lichten overal op (bestaande
  `licht`-functie).

### 10. Trofee veroverd

- Bij een nieuwe trofee in jouw bezit (vergelijk met localStorage): korte,
  ingetogen onthulling in de vitrine. Kwijtgeraakt: een droge melding met
  wie hem nu heeft. Pechprijs gekregen: eigen grappige toon.

### 11. Designronde bestaande onderdelen

- Banner, winnaarskaart, matchday-kaarten, vormgrafiek en saldo-grafiek
  nalopen op telefoon en desktop, licht en donker; verbeteren waar ze niet op
  het niveau van de rest zitten.

### 12. Later: Wrapped van het halve seizoen (rond GW19)

- Hergebruikt de story. Beste week, slechtste aanvoerder, meest gekochte
  speler, aartsrivaal, punten op de bank. Pas na 7.

## Volgorde van de PR's (één onderwerp per PR)

1 snelheid · 2 telefoonbasis · 3 bottom sheet · 4 Arena · 5 trofeeënmuseum ·
6 beginscherm · 7 story · 8 voorspellen · 9 rivaal · 10 trofee veroverd ·
11 designronde · 12 Wrapped (later).

## Werkwijze per PR

- Design-skills lezen en toepassen bij elke UI-stap: frontend-design,
  impeccable (animate en polish), UI/UX Pro Max. Lokale kopieën op deze pc;
  scripts niet draaien. Per PR vermelden welke.
- Checks: `py_compile`, `node --check` op het hoofdscript (en het awardsdeel),
  `node --test tests/test_regels.mjs`, `python -m unittest tests/test_arena.py`.
- Testen met Playwright op 390 en 1440 px, licht en donker, reduced motion;
  geen horizontale scroll, geen consolefouten; zowel index.html als
  awards.html. Externe verzoeken (premierleague.com, githubusercontent,
  supabase, jsdelivr) blokkeren.
- Nooit `index.html`, `awards.html` of `scripts/state/arena.json` met de hand
  committen.
- Niet goed genoeg: nog een ronde. Goed: zelf mergen, workflow starten,
  na de run live controleren, screenshots (390 px licht en donker) in
  `C:\JustInspiration\Projecten\fpl-awards-screens\` en in het gesprek.

## Wat waar verschijnt *(mijn keuze)*

- **Alleen op awards.html:** onderbalk, zwevende GW-knop, "Wie ben jij?"-regel,
  story en onthulling, voorspellen, deadline-teller, rivaal-modus. De cockpit
  heeft al vaste knoppen in de hoeken (`.stuur`, `.chatknop`) en een eigen kop,
  en daar is "jij" altijd de eigenaar (`x.ik`).
- **Ook in de cockpit:** trofeeënmuseum, bottom sheet op smalle schermen,
  tik-tooltips, Arena-kaartlijst, designverbeteringen.
- De module krijgt één vlag (`AWALLEEN`, bestaat al) om dit te scheiden.

## Data laden *(mijn keuze)*

- awards.html haalt `data/awards.json` eerst van de eigen site (GitHub Pages
  publiceert bij elke push van de workflow, dus even vers), daarna
  raw.githubusercontent.com als terugval. De service worker doet netwerk-eerst
  met de cache als terugval. Zo is de seconde haalbaar en meetbaar met de
  lokale server.

## Onthulling *(mijn keuze)*

- Per gameweek is de winnaar verborgen tot je hem onthult, op telefoon en
  desktop. Onthullen kan op de banner zelf (vasthouden) of als eerste dia van
  de story; wie de story overslaat, ziet op de banner "Houd vast om te
  onthullen". Daarna blijft hij open (localStorage per GW). Winnaarskaart volgt
  dezelfde staat. De deelbare afbeelding toont de winnaar altijd. Oudere
  gameweeks zijn altijd open. Alleen op awards.html.

## Volgorde aangepast voor de deadline *(mijn keuze)*

- Voorspellen (onderdeel 8, eenvoudige versie met deadline-teller) wordt
  PR 1 op de huidige pagina, zodat GW16 nog te voorspellen is vóór
  za 19 dec 12:00. Daarna snelheid (onderdeel 1) en de rest in volgorde.

## Aan de bouwer

- Precieze opbouw van `awards.json`, de schil en het gedeelde hulpdeel.
- Animatiedetails, binnen: alleen als het iets uitlegt, ≤ ~400 ms voor
  interface, altijd reduced-motion-pad.
- Exacte illustraties van de trofeeën, binnen de regels hierboven.
