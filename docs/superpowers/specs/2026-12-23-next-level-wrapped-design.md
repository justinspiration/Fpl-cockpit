# Awards-app next level: vier tabs, prijskaarten en Gameweek Wrapped

Datum: 2026-12-23. Opdrachtgever: Justin. Status: wacht op akkoord.
Prototype met echte uitslagen van GW16: https://claude.ai/artifact/7BmQWhEg4HNHfUyeZqviJc

## Waarom

Tien vrienden openen de app elke week. Justin wil leuke en unieke inzichten in de awards en een interactieve Arena. Het ontwerp van de Arena vindt hij sterk, de indeling niet. De prijzenlijst en de kaarten onder Keuzes geeft hij een 3: "chaotisch en simpel". Pas als de app op zijn best voelt, komt er een iPhone-app. Later misschien ook klanten.

## Doelen

- Elke prijs heeft een eigen beeld dat de uitslag van die week laat zien.
- De Wrapped is een moment waar je voor gaat zitten en dat je in de groepsapp deelt.
- Geen feit staat op meer dan één overzichtspagina.
- De Arena toont jouw duel zonder scrollen.

## Niet-doelen

- Geen native iPhone-app en geen nieuwe databronnen in deze ronde.
- De cockpit (`index.html`) houdt zijn weergave en moet foutloos blijven bouwen.

## Anti-doelen

- Druk: meer dan één beeldidee per kaart, of versiering die niets over de week zegt.
- Doen alsof de weekwinnaar een geheim is. Iedereen weet dat al; de vraag is wie de week besliste.
- Een foto waarvan de snijlijn zichtbaar in beeld zweeft.

## Aanpakken

Prijzenpagina:
- **A. Overzicht met één grote kaart en kleinere eronder.** Snel scannen, minder spanning. Gekozen door Justin.
- **B. Eén prijs per scherm.** Meer spanning, terugzoeken kost tikken. Justin wil dit als Gameweek Wrapped.

Bouwen van de Wrapped (keuze van Claude):
- **In de bestaande awardsmodule.** Gekozen: zelfde data, zelfde foto's, werkt meteen op telefoon en pc.
- Als video per week. Afgevallen: niet persoonlijk en niet interactief.
- Meteen native in Swift. Afgevallen: dan zien vrienden zonder iPhone niets, en het ontwerp ligt nog niet vast.

## Navigatie

Vier tabs onderin (telefoon) en bovenin (pc):

| Tab | Inhoud |
|---|---|
| Week | Ingang Wrapped, stemmelding, jouw plek en punten, deadline, jouw duel |
| Prijzen | Prijskaarten, daaronder "Ook deze week" |
| Arena | Duel, Stand, Voorspel, Beker |
| Seizoen | Stand, Race, Vorm, Records, Trofeeën |

- Live is geen tab meer. Tijdens wedstrijden tonen Week en Arena de voorlopige stand met het label "voorlopig".
- Oude `#awblad=`-links blijven werken en openen de nieuwe plek.
- Het inlogformulier staat alleen onder Arena, Voorspel.

## Prijzen

| Prijs | Beeld | Wat het beeld zegt |
|---|---|---|
| Perfecte kapitein (was Verkeerde band) | Rugnaam en punten van de aanvoerder, winnaars met aanvoerdersband | Wie zijn beste speler aanwees |
| De Muur | Bakstenen | Eén steen per punt van keeper en verdedigers |
| Klimmer (nieuw) | Trap met plekken | Wie de meeste plekken steeg in de totaalstand |
| Perfecte opstelling (nieuw, eerst Bondscoach) | Veld met de punten per basisspeler | Punten die je liet liggen doordat de verkeerde speler op je bank zat |
| Beste gok | Lichtbak met tien lampen, alle winnaars samen in beeld | Eén brandende lamp per manager die hem had |
| Transferslag | Wisselbord | Punten eruit in rood, punten erin in groen |
| Bankdrama | Dug-out met vier stoelen | Punten per bankspeler, winnaar in zwart-wit |
| Spijttransfer (nieuw) | Shirt in de kleedkamer | Punten van een speler die je in de laatste drie weken verkocht |
| Teamwaarde | Tien stapels geld | Groei van elke selectie sinds £100m |
| Elftal van de league (nieuw) | Veld met elf spelers | Het beste elftal uit alle selecties samen, en wie er de meeste van had |

### Paren: beste tegenover slechtste

De beste staat links in kleur, de slechtste rechts gedempt. Twee halve kaarten raken elkaar en vormen zo één geheel.

| Groep | Links | Rechts |
|---|---|---|
| De stand | Klimmer | Daler |
| De opstelling | Perfecte kapitein, met een strook "Verste mis" eronder | |
| | Perfecte opstelling | Bankdrama (onder elkaar, tegen elkaar aan) |
| De verdediging | De Muur | Het Vergiet: slechtste verdediging, met de bal in het net |
| De transfers | Transferslag | Miskoop |
| | Spijttransfer, volle breedte | |
| Eigen koers | Beste gok, volle breedte | |
| | Einzelgänger | Meeloper |
| De hele league | Teamwaarde en Elftal van de league, volle breedte | |

- Eigen doelpunt vervalt als losse prijs. Die speler zit al in Het Vergiet of Miskoop.
- Beide helften van een paar openen dezelfde ranglijst.
- Ontbreekt één kant (wel een klimmer, geen daler), dan wordt de andere kaart volle breedte. Ontbreken beide, dan vervalt de groep met zijn kop. In GW2 t/m GW16 was er elke week een klimmer en een daler.
- Winnen of verliezen er meer dan twee, dan staan er twee gezichten en "+n".
- Kaarten bouwen één keer op als je ze in beeld scrolt: treden, geldstapels, shirts en de bal.

Rekenregels, getest op GW1 t/m GW16:
- Beste gok: per manager telt zijn beste basisspeler met minstens 6 punten die hooguit 3 van de 10 hadden. De hoogste punten winnen en gelijk is delen. De oude regel koos eerst de zeldzaamste speler, waardoor Rafael in GW16 Cash kreeg in plaats van Barnes. De nieuwe regel geldt ook voor eerdere weken en kan daar oude winnaars en de trofeeënkast veranderen.
- Klimmer: vergelijkt de totaalstand van deze week met die van vorige week. Vervalt als niemand steeg.
- Perfecte opstelling: vergelijkt je elf met de beste geldige elf uit je 15, zonder aanvoerdersbonus. Nul is foutloos. De ranglijst noemt de speler die zat en de speler die in zijn plaats speelde. Weken met Bench Boost tellen voor die manager niet mee.
- Spijttransfer: transfers van een Free Hit tellen niet mee. Vervalt als niemand een speler met punten verkocht.
- Miskoop: het laagste saldo van Transferslag, alleen onder nul. Managers zonder transfer doen niet mee.

- Perfecte kapitein heeft een schakelaar Week / Seizoen. Seizoen telt de weken waarin je beste basisspeler je aanvoerder was. Een week waarin iedereen goed zat, telt niet mee (zoals GW7).
- Had niemand de perfecte kapitein, dan toont de kaart wie het dichtst zat, met "Niemand zat perfect" als kop.
- De aanvoerdersband wordt vooraf in de tien juichfoto's gezet door een script, met een vaste positie per foto.
- "Ook deze week" is een korte lijst: Bonuskoning, Tweeling (meeste gelijke spelers) en Blanco's (was Nulliters). Pech in de Arena verschijnt alleen als iemand zijn duel verloor met meer punten dan een winnaar van een ander duel. In GW16 was dat niet zo.
- Vervallen als weekprijs: Aanvoerder en Clubverslaving. Het archief blijft ongewijzigd en de bijbehorende trofeeën blijven in de kast.
- Meer dan drie winnaars: gezichten in een raster, zelfde beeld erachter.
- Tik op een kaart: de ranglijst van die prijs schuift omhoog, jouw rij gemarkeerd.

## Gameweek Wrapped

Volgorde, dertien schermen:
1. Opening met alle tien.
2. Jouw week: je score tussen negen naamloze balken en het gemiddelde.
3. Perfecte kapitein.
4. Perfecte opstelling.
5. De Muur: stenen worden één voor één gelegd terwijl de teller loopt.
6. Beste gok: lampen gaan uit tot alleen de bezitters overblijven.
7. Transferslag: het bord telt op.
8. Bankdrama: de punten vallen in de stoelen.
9. Elftal van de league.
10. Jouw Arena-duel. Winnaar juicht en is groot, verliezer baalt en is kleiner en grijs. Ieder staat in zijn eigen vlak, zodat niets overlapt.
11. Wie besliste de week? De winnaar staat er gewoon bij. Je kiest uit drie shirts welke speler het verschil maakte.
12. Het antwoord: de winnaar zakt in de stand naar zijn plek zonder die speler. De beslisser is de speler met de meeste punten die nummer 2 en 3 niet in de basis hadden.
13. Je volgende duel in vechthouding. De vuisten blijven aan weerszijden van het midden, de buitenste schouder valt buiten beeld. Met een knop naar Voorspel zolang je niet klaar bent.

Bediening:
- Tik rechts is verder, tik op het linker derde deel is terug. Opzij vegen werkt ook.
- Kruisje rechtsboven of omlaag vegen sluit. Laat je halverwege los, dan veert het scherm terug.
- "Hele stand" onderin opent de ranglijst. Omlaag vegen sluit eerst de ranglijst en daarna pas de Wrapped.
- Op pc: klikken, pijltjestoetsen en Escape. De Wrapped staat in telefoonformaat in het midden.
- Schermen lopen niet vanzelf door. Je leest in je eigen tempo.

Regels:
- Beschikbaar zodra de gameweek definitief is, niet bij voorlopige punten.
- Nieuw is duidelijk zichtbaar; gezien wordt lokaal onthouden. Oude gameweken blijven terug te kijken.
- Het gele zinnetje is altijd over jou. Is er niemand gekozen in "Wie ben jij?", dan vervallen scherm 2, 10 en de gele zinnen, en toont scherm 13 het duel van de week.
- Een prijs zonder winnaar of met iedereen gelijk wordt overgeslagen.
- Weken vóór GW16 hebben geen Arena-duel, dus scherm 10 vervalt daar.
- Deelknop per scherm: een afbeelding van 1080 bij 1920 via het deelmenu van de telefoon. Niet in het prototype.
- Bij "minder beweging" staan alle beelden direct in de eindstand.
- Alle zinnen worden berekend uit de data. Geen verzonnen of door AI geschreven teksten.

## Stemmelding op Week

- Staat direct onder de Wrapped. Nog geen stem: "Je hebt nog niet gestemd". Een deel gedaan: "Nog 2 duels te gaan". De vier duels staan er als gezichten, gestemde duels met een vinkje.
- Tik opent Arena, Voorspel. Het aantal openstaande duels staat ook op de Arena-tab.
- Weg zodra alle duels zijn ingevuld, en ook na de deadline. Je eigen duel telt niet mee, want daar kun je niet op stemmen.
- Ingelogd tellen de stemmen uit de database. Zonder inlog tellen de stemmen op dit toestel.
- Zonder keuze in "Wie ben jij?" vraagt de melding eerst wie je bent.

## Arena

### Duel, samengevoegd met Onderling

Eén pagina voor elk paar. Tik op een naam in de poster om iemand anders te kiezen, of tik een duel van deze ronde aan in de strook eronder. Hoort het paar niet bij deze ronde, dan staat er "Onderling" in plaats van "Matchday 17". Het scheve VS-blokje van de oude pagina vervalt.

Volgorde, zonder dubbele cijfers:
1. **Poster en cijfers:** totaalstand, gemiddelde, laatste week, beste week en Arena-stand. "Totaal" vervalt, want de plek in de stand zegt hetzelfde.
2. **Linies:** punten van de laatste vijf weken achterin, op het middenveld, voorin en van de band (alleen de extra punten van de aanvoerder). De kop telt de gewonnen linies. Zo heeft de lagere manager ook een verhaal: Justin (8e) staat 2-2 tegen Roy (1e).
3. **Verschilspelers:** alleen spelers die in de laatste gameweek bij precies één van de twee in de basis stonden. Hun punten tellen alleen in de weken dat die manager ze echt opstelde, hooguit vier weken terug, met het aantal weken erbij. Bankspelers en punten van vóór de aankoop tellen dus niet mee. Hooguit vier namen per kant, daarna "en nog n".
4. **Weekgrafiek:** wie per week meer scoorde. Tik op een week voor de scores en de aanvoerders. Dit vervangt de uitklaptabel.
5. **Zo win jij:** de linie waarin winst het sterkst samenhing met een gewonnen week. Beide groepen weken moeten minstens drie weken tellen, anders vervalt het blok. Zit jij niet in het paar, dan gaat het over de laagste van de twee.

Op Week staat alleen de poster van jouw duel, met de andere duels eronder als knoppen. Elke knop opent Arena, Duel met dat paar. Met een muis staan de knoppen onder elkaar in plaats van in een schuifstrook.

### Joker

- Eén per gameweek, op een duel dat je al hebt voorspeld. Goed is +2, fout is -2. Zonder joker is goed +1 en fout 0. Inzetten hoeft niet.
- Op slot bij de deadline. De voorspelstand telt deze punten op.
- Vraagt een kolom in de database en een aanpassing van `arena_stemmen`. De server bewaakt één joker per week.

### Arena-beker

- Knock-out met tien managers: voorronde GW20 (nummers 7 t/m 10), kwartfinale GW23, halve finale GW26, finale GW30.
- Plaatsing volgens de totaalstand na GW19. 7 speelt tegen 10, 8 tegen 9. 1 treft de winnaar van 8-9, 2 die van 7-10, 3 speelt tegen 6 en 4 tegen 5.
- Op de pagina staat waarom er een voorronde is: in een kwartfinale passen er acht, dus de onderste vier spelen om twee plekken. Eronder jouw mogelijke tegenstanders per ronde en een uitklapbare uitleg.
- De weekscore na strafpunten beslist. Gelijk: eerst de meeste punten van de aanvoerder, dan de hoogste plaatsing.

## Uitleg op elke pagina

Wat je nodig hebt om een pagina te snappen staat zichtbaar in één of twee zinnen. Spelregels staan onderaan in een uitklapper: "Hoe werkt de Arena?", "Hoe werkt de beker?" en "Hoe win je een trofee?". De uitleg van een prijs staat boven zijn ranglijst.

## Records

- Recordmuur van dit seizoen: hoogste en laagste weekscore, beste muur, beste band, volste bank (zonder Bench Boost), grootste verschil en meeste weekzeges. Een verbroken record licht die week op. Bijna geraakt krijgt een label.
- Aartsrivaal: wie het vaakst een hogere weekscore had dan jij. Gelijk is delen.
- Blinde liefde: de speler die je het vaakst opstelde terwijl hij 2 punten of minder pakte. Bij gelijk telt het laagste gemiddelde.

## Volgorde

1. Vier tabs, de stemmelding en de nieuwe Prijzenpagina, inclusief Perfecte kapitein en de nieuwe prijzen. De dubbele lijst op Overzicht verdwijnt.
2. Gameweek Wrapped.
3. Arena en Seizoen opdelen, met voorbeschouwing en Records.
4. Joker en Arena-beker, klaar vóór GW20.
5. Op het beginscherm te zetten, met een melding zodra de Wrapped klaarstaat. Dit is de opstap naar de iPhone-app.

Per stap een eigen PR, getest op 390 en 1440 pixels, licht en donker, met minder beweging, zonder consolefouten.

## Voor later: iPhone-app en klanten

- Clubshirts, logo's en sponsors zijn beschermde merken. Een openbare app heeft eigen shirts nodig.
- "Wrapped" wordt sterk met Spotify verbonden. Kies voor een openbare app een eigen naam, bijvoorbeeld "De Nabespreking".

## Aan de bouwer

Exacte maten, timing en easing binnen het gevoel van het prototype. Vaste beperkingen uit `2026-12-17-awards-redesign-design.md` §3 en §5.4 blijven gelden.
