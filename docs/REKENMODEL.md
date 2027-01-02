# Zo rekent de cockpit

Sinds 1 januari 2027 (GW20) rekent de cockpit met een eigen model, `scripts/model.py`. De
opbouw is die van de bekende FPL-sites: speeltijd, maal wat iemand per 90 minuten oplevert,
maal hoe zwaar de tegenstander is, omgerekend met de officiële puntentelling.

| Stap | Hoe | Gegevens |
|---|---|---|
| Speeltijd | kans op minstens 1 en op minstens 60 minuten, geleerd van dit seizoen (`minuten_leren.py`), voor elke week vooruit apart | FPL-data |
| Per 90 minuten | xG, xA, verdedigende acties, reddingen en bonus; recente weken tellen zwaarder (0,95 per week), weinig minuten schuift naar het gemiddelde van positie en prijs | FPL-data |
| Tegenstander | verwachte goals voor en tegen per duel (`opta.py`) | bookmakers en xG via football-data.co.uk |

Vaste regels:

- Geblesseerd, geschorst of vertrokken is 0 punten in de eerstvolgende week, en in de weken
  daarna tot de terugkeerdatum van FPL bijna niets. `controle_cijfers.py` houdt de pagina
  tegen als dat misgaat.
- Een twijfelgeval speelt nooit zekerder mee dan het percentage van FPL.
- Cijfers van andere voorspelsites tellen niet mee. De voorwaarden van FPL Copilot verbieden
  ophalen en doorgeven, dus die is eruit. Onside (CC BY 4.0) en FPL's eigen `ep_next` staan
  er alleen als maatstaf naast.

## Toets

GW7 tot en met GW18 van 2026/27, steeds met alleen wat voor de deadline bekend was. 3.450
voorspellingen voor de eerstvolgende week. Lager is beter.

| | Typische fout (RMSE) | Gemiddelde fout (MAE) | Gemiddeld te hoog of te laag |
|---|---|---|---|
| Dit model | 2,88 | 2,07 | -0,04 |
| FPL Copilot | 2,87 | 2,11 | +0,06 |
| Cockpit tot GW19 (mengsel) | 2,87 | 2,09 | +0,03 |
| Oude eigen model | 2,92 | 2,11 | -0,02 |

Vijf weken vooruit zit dit model gemiddeld 0,00 tot 0,05 naast de echte punten, Copilot 0,26
tot 0,32 te hoog. De verschillen in typische fout vallen binnen het toeval: dit model is dus
even goed als Copilot, niet aantoonbaar beter.

Wie net terug is van een blessure: korte invalbeurten in een week met een blessuremelding gelden
als opbouw, niet als verloren basisplek. Over 65 zulke gevallen speelde 72% weer een uur mee; de
eerste versie zei 54%, nu 58%. Waar de trainer meer vertelt, staat dat met bron en datum in
`state/starters.json`.

Op de dag van elke deadline loopt `nieuwsronde.py` alle twintig clubs langs. Elke club heeft een bron van
hoogstens vijf dagen oud; anders wordt de ronde geweigerd. Rust telt alleen voor die gameweek. De opstellingen
die Onside voorspelt gebruiken we niet: ze komen uit dezelfde gespeelde minuten en FPL-meldingen als de onze, en
ze vallen niet onder hun open licentie.

Speeltijd, getoetst op 7.444 regels: vaste krachten 94% voorspeld en 95% echt, twijfelgevallen
39% voorspeld en 42% echt. De bovengrens wordt in 9% van de gevallen overschreden (bedoeld 10%).

Geprobeerd zonder winst: andere gewichten voor assists, verval, vorig seizoen en krimp, een
zwaarder teammodel, en het middelen met Onside.

## Meten

`voorspellingen.py` zet elke ronde tot de deadline de verwachtingen vast en legt ze daarna
naast de uitslag. Iedereen telt mee, ook wie niet speelde. De stand staat op de datapagina.
Blijft het model over GW20 tot en met GW23 achter bij Onside of FPL zelf, dan moet het beter.

`deadline.py` zorgt dat er 3 uur, 1 uur en 20 minuten voor elke deadline een verversing start.

## Kansen voor de aanvoerder

Dezelfde verdeling die het bereik geeft, levert ook de kans op een goal, op een goal of assist en op
tien punten of meer (`kansen()` in `scripts/model.py`). Nagerekend op de vijftien beste kandidaten van elke
week, GW7 tot en met GW18 (180 keuzes):

| | voorspeld | werkelijk |
|---|---|---|
| goal | 31,1% | 29,4% |
| goal of assist | 44,0% | 42,2% |
| assist, alleen spitsen | 14,0% | 15,7% |

Een eerdere toets op een groep van ongeveer 130 keuzes gaf 39% tegen 49% voor een goal of assist. In deze
ruimere toets komt dat verschil niet terug. Wel echt: spitsen kregen dit seizoen 60 assists bij 22 xA, in elk deel van het seizoen meer dan de xA
zegt. Ze krijgen daarom 0,12 assist per xG erbij. De fout in hun voorspelde punten bleef gelijk en het
verschil met de echte punten ging van -0,14 naar -0,03 per duel.

## De meter

`cockpit_meter.mjs` speelt op de pagina Aanvoerder de eerstvolgende gameweek 10.000 keer na, met jouw
opstelling, band en chip tegen de beste elf van je negen rivalen. De stappen zijn die van `naspelen.py`. De
rest van het seizoen komt als gemiddelde en spreiding per team uit `transferplan.py`. Zo verandert elke kans
meteen mee met je keuze: beste of laatste van de gameweek, de league winnen of onderaan eindigen.

Het gemiddelde per speler wordt gelijkgetrokken met het rekenmodel, in hele punten. Op de pagina Aanvoerder komt
'kans op 10 of meer' ook uit deze meter, zodat daar maar één getal staat.

Wie een rivaal de band geeft, weten we pas na de deadline. De kans op een speler is evenredig met
exp(2 x zijn verwachte punten). Dat past het best op 130 keuzes uit GW6 tot en met GW18: de topkeuze krijgt
gemiddeld 71%, in het echt was dat 72%.

### Transfers en chips van rivalen

Die zien we pas na de deadline. `rivaal_transfers.py` loot daarom per rivaal 24 teams waarmee hij kan starten, plus vier met een
chip als hij er nog een heeft. De naspelingen worden gelijk over die teams verdeeld. Na de deadline telt het echte team.

De kansen komen uit GW7 tot en met GW18 (115 weken van een manager zonder Wildcard of Free Hit). Het aantal transfers was 0, 1, 2
of meer in 29, 47 en 24% van de weken. Wie erin komt hangt af van de verwachte punten, het bezit en vooral hoe hard dat bezit
stijgt. Wie eruit gaat is meestal een speler die iedereen verkoopt. Chips: tien keer in ongeveer 70 weken, dus 14%.

| Nagespeeld over GW7 tot en met GW18 | Echte speler in de top 1 | top 5 | top 10 |
|---|---|---|---|
| Wie komt erin | 13% | 46% | 63% |
| Wie gaat eruit | 25% | 82% | 92% |

Als de loting 38% zegt gebeurde het in 33% van de gevallen, bij 17% in 18% en bij 8% in 8%. In de meter zelf maakt het weinig uit (120
teamweken, log loss per week): de winnaar 2,175 zonder en 2,189 met, de laatste 2,387 zonder en 2,332 met. Gokken geeft 2,303. De
verwachte punten van een rivaal kwamen dichter bij het echte gemiddelde van 58,8: van 56,9 naar 57,6. De gewichten zijn op
dezelfde weken bepaald, dus reken buiten die weken op iets minder.

Tijdens de gameweek staat dezelfde meter bij Live. Dan rekent hij met de echte teams en aanvoerders en met de
punten die er al zijn. Alleen wat nog gespeeld moet worden, wordt nagespeeld. Gebruikt een rivaal in die week
een chip, dan telt de meter de waarde die hij later mist nog niet mee.

De rest van het seizoen is in de meter een benadering. Hij wordt zo verschoven dat de kans op plek 1 bij het plan precies
die van de grote berekening is (`meter.een`). Zo geven Plan, de balk en Live hetzelfde antwoord.
De kans op de top 3 zit daarna nog hooguit een half procentpunt naast de volledige naspeling. Dat verschil trekken we recht.

### De balk: wat een wijziging doet

`cockpit_balk.js` vergelijkt het team dat klaarstaat met je team in FPL, over dezelfde naspelingen. Een verschil onder
0,3 procentpunt voor de gameweek of 0,1 voor het seizoen heet 'gelijk': dat kan toeval zijn.

Een transfer telt deze week mee via de naspeling en daarna via `waardeLater()`. De volledige berekening (`planner.py`, acht
weken vooruit met alle transfers) duurt ongeveer negen seconden per team, dus de pagina gebruikt een vuistregel: 0,73 keer de
beste elf van elke komende week, waarbij elke week verder 26% minder telt, plus 0,72 punt per miljoen op de bank en
1,31 punt per bewaarde transfer (boven de drie nog 0,72). Die getallen komen uit 130 willekeurige teams die wel helemaal zijn
doorgerekend. Op 40 andere teams (nul tot twee wissels, `tests/gegevens_later.json`) is de samenhang 0,88 en zit hij
gemiddeld 0,8 punt over het hele seizoen ernaast. Dat is ongeveer 0,1 procentpunt kans op de league.

Wat de balk niet weet: wat een Wildcard voor de league oplevert. Bij een
Wildcard staat daar daarom een streepje.

### Data, Kansen: iedereen naast elkaar

Dezelfde naspelingen, maar dan voor alle tien de teams (`alle()` in `cockpit_meter.mjs`): de gameweek winnen of als laatste
eindigen, de league winnen of onderaan eindigen. De kans op de league van elk team schuiven we naar die uit de volledige
naspeling, zodat Plan en Data hetzelfde zeggen. Tijdens de gameweek loopt de tabel live mee met de echte teams.

## Het ene plan

`transferplan.py` maakt na elke verversing één plan: transfers, chip en aanvoerder. Elke pagina toont
datzelfde plan en `controle_cijfers.py` houdt de publicatie tegen als iets elkaar tegenspreekt.

1. `planner.py` zoekt met een exacte optimalisatie het beste plan voor de komende acht weken, met een
   spaarwaarde voor vrije transfers en chips. Een paar varianten komen erbij: wachten, afwijken van de
   rivalen, een klein beetje afwijken, juist dekken, en de Wildcard in verschillende weken. Bij een klein beetje
   afwijken telt een speler die geen rivaal boven je heeft 4% zwaarder, en een speler die ze allemaal hebben 4%
   lichter. Op 2 januari 2027 gaf dat vier keer de hoogste kans op de top 3 (20 tot 23% tegen 18 tot 20%).
2. `rivalen.py` speelt jouw team en de negen echte rivalenteams door tot GW38, ook met hun chips.
3. `naspelen.py` speelt de rest van het seizoen 32.000 keer na: goals, clean sheets, speelminuten,
   automatische wissels en aanvoerders. Spelers in hetzelfde duel hangen samen. Dat gebeurt in acht rondes
   met telkens andere keuzes van de rivalen, want die wegen zwaarder dan het toeval binnen één ronde.
4. Het doel is minimaal de top 3. Een riskanter plan wint alleen als de kans op de top 3 minstens een procentpunt
   stijgt, dat over de rondes heen duidelijk meer is dan toeval (2,5 keer de standaardfout), de kans op plek 1
   hoogstens een procentpunt daalt en het plan over het hele seizoen hoogstens een punt kost. Die laatste eis
   komt uit een toets op GW7 tot en met GW18 met alle tien de teams: elke week blind een beetje afwijken gaf 0,1
   punt per week minder (zonder geluk 0,6 minder, plus of min 0,5). Afwijken levert dus zelf geen punten op, en
   mag alleen als het niets kost. Daarna moet het dat in acht nieuwe
   rondes nog eens laten zien. Is een week wachten net zo goed, dan wachten we. Een bestaand plan blijft
   staan, tenzij het nieuwe duidelijk beter is.
5. Een bewaarde Wildcard krijgt tot 9,9 punten extra, omdat je hem later met vers nieuws invult. Gemeten op
   GW7 tot en met GW18: een Wildcard met kennis van 1, 2 en 3 weken oud scoort 1,3, 2,4 en 3,3 punten per
   week minder dan een met verse kennis (40, 36 en 34 teams). Jij en de rivalen krijgen dezelfde waarde.

Vaste regels: geen keeperstransfer buiten Wildcard of Free Hit, hoogstens twee keepers of verdedigers per
club, en wie net gekocht is blijft vier weken, tenzij hij uitvalt of de winst duidelijk is.

Lege en dubbele weken zijn een kans, geen feit (`scripts/bekers.py`). Een club in de finale van de EFL Cup
(GW30) speelt zijn competitieduel op een ander moment. De kans op die finale volgt uit de ploegsterktes. De
week van het inhaalduel is een eigen schatting op basis van de bronnen in `state/dubbele_weken.json`. In het
plan gaat dat deel van de punten van GW30 naar de inhaalweek, voor 90 procent omdat een tweede duel rust
kost. De waarde van een bewaarde chip komt uit 60 lotingen van beide bekers: per loting de beste week.
Staat een verplaatst duel in het programma van FPL, dan telt alleen dat nog.

### Chipkompas

Transfers, Plan laat per chip zien wat elke week oplevert (`chipkompas()` in transferplan.py). Triple Captain en
Bench Boost komen uit 60 lotingen van hoe de bekers kunnen lopen, de Free Hit uit 20. Het percentage is hoe vaak die
week in de lotingen de beste was. Twee chips kunnen niet in dezelfde week, dus een week met iets meer punten kan naar
een andere chip gaan. De Wildcard is doorgespeeld bovenop het gekozen plan, gemiddeld over vijf kijken op de spelers,
want één keer doorspelen scheelt al tien punten door toeval. Een week heet pas zeker dubbel als FPL het duel heeft
verplaatst.

### Voor de curve

Vijf spelers die hoogstens twee rivalen hebben, waarvan het bezit niet daalt, met minstens 3,5 verwachte punten
per week en de meeste punten boven wat hun prijs doet verwachten. Nagerekend op GW7 tot en met GW14, veertig
keuzes, telkens de vier weken daarna: 4,5 punt per week tegen 3,1 voor alle spelers met een vaste plek (verschil
1,4, standaardfout 0,3). Gemiddeld 1,3 manager uit de league stapte binnen vier weken in, en de prijs steeg 0,2
miljoen. We vergeleken twaalf van zulke regels, dus een deel van de winst kan geluk zijn.

### Bewust niet gedaan

Blessures die weken duren zitten niet apart in het naspelen. Ze zouden de verschillen tussen teams groter maken,
en die zijn over twaalf weken al iets te groot.

### Toets van het plan

GW7 tot en met GW18 teruggespeeld met alleen de kennis van toen, vanaf de echte teams van GW6. Verschil
in punten per week met wat de tien managers zelf kozen (min is slechter):

| | Echte punten | Geluk eruit gehaald |
|---|---|---|
| Plan, alle tien | -2,7 | +0,4 (toevalsmarge 1,2) |
| Plan, alleen Reijning Champion | -1,5 | +1,5 |
| Niets doen | | -3,1 (toevalsmarge 1,1) |

Het plan is dus beter dan niets doen en ongeveer even goed als eigen keuzes. Beter dan de managers is
niet bewezen. Andere instellingen voor strafpunten, verval of bezit gaven niets.

### Toets van de kansen

| Weken vooruit | Verschil tussen twee teams, voorspeld | Werkelijk |
|---|---|---|
| 1 | 13,5 | 14,2 |
| 3 | 23,6 | 24,0 |
| 6 | 33,9 | 33,2 |
| 12 | 49,4 | 42,5 |

Het verschil bij twaalf weken zegt weinig: het is één periode met tien teams, en zo'n meting kan zomaar 40 procent
afwijken. Over alle reeksen van twaalf weken uit GW1 tot en met GW18 was het echte verschil 61 punten. Er is dus
geen reden om de naspeling minder toeval te geven, en dat doen we ook niet.

`scripts/state/adviezen.json` bewaart het advies van elke deadline. Zodra de punten definitief zijn, staat
op de pagina Plan wat het advies had gescoord naast wat er echt gescoord is.

## Bookmakers

football-data.co.uk geeft zonder sleutel de gemiddelde quoteringen van de eerstvolgende duels. the-odds-api.com (met sleutel,
`odds_api_ophalen.py`) is verser en kent ook de gameweek erna; `odds_verwerk.py` legt die eroverheen. Per speler bewaart
`scripts/state/odds_spelers.json` wat bookmakers betalen voor een goal of assist. Dat telt nog niet mee: eerst vier
gameweeks ernaast, daarna alleen als de voorspelling er beter van wordt.
