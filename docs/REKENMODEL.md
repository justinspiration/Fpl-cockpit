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
tien punten of meer (`kansen()` in `scripts/model.py`). Nagerekend op GW7 tot en met GW18, 649 keuzes
die als aanvoerder in aanmerking kwamen, voor de beste vijfde groep:

| | voorspeld | werkelijk |
|---|---|---|
| goal | 31,0% | 32,5% |
| goal of assist | 39,4% | 48,5% |
| tien punten of meer | 13,0% | 18,3% |

De kans op een goal klopt dus goed. De andere twee zijn aan de voorzichtige kant; gebruik ze om
spelers te vergelijken, niet als exacte kans.

Wie een rivaal de band geeft, weten we pas na de deadline. De cockpit neemt de speler met de meeste
verwachte punten in zijn team. Dat klopte in 72% van 126 keuzes (GW5 tot en met GW18); de aanvoerder
van de vorige week herhalen klopte in 44%.
