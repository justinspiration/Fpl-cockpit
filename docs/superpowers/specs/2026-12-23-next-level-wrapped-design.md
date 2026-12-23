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
- Een Wrapped die de weekwinnaar verklapt vóór het voorlaatste scherm.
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
| Week | Ingang Wrapped, jouw plek en punten, deadline, jouw duel |
| Prijzen | Prijskaarten, daaronder "Ook deze week" |
| Arena | Duel, Stand, Voorspel, Onderling |
| Seizoen | Stand, Race, Vorm, Trofeeën |

- Live is geen tab meer. Tijdens wedstrijden tonen Week en Arena de voorlopige stand met het label "voorlopig".
- Oude `#awblad=`-links blijven werken en openen de nieuwe plek.
- Het inlogformulier staat alleen onder Arena, Voorspel.

## Prijzen

| Prijs | Beeld | Wat het beeld zegt |
|---|---|---|
| Perfecte kapitein (was Verkeerde band) | Rugnaam en punten van de aanvoerder, winnaars met aanvoerdersband | Wie zijn beste speler aanwees |
| De Muur | Bakstenen | Eén steen per punt van keeper en verdedigers |
| Beste gok | Lichtbak met tien lampen | Eén brandende lamp per manager die hem had |
| Transferslag | Wisselbord | Punten eruit in rood, punten erin in groen |
| Bankdrama | Dug-out met vier stoelen | Punten per bankspeler, winnaar in zwart-wit |

- Perfecte kapitein heeft een schakelaar Week / Seizoen. Seizoen telt de weken waarin je beste basisspeler je aanvoerder was. Een week waarin iedereen goed zat, telt niet mee (zoals GW7).
- Had niemand de perfecte kapitein, dan toont de kaart wie het dichtst zat, met "Niemand zat perfect" als kop.
- De aanvoerdersband wordt vooraf in de tien juichfoto's gezet door een script, met een vaste positie per foto.
- "Ook deze week" is een korte lijst: Bonuskoning, Einzelgänger en Blanco's (was Nulliters).
- Vervallen als weekprijs: Aanvoerder, Clubverslaving, Teamwaarde. Het archief blijft ongewijzigd en de bijbehorende trofeeën blijven in de kast.
- Meer dan drie winnaars: gezichten in een raster, zelfde beeld erachter.
- Tik op een kaart: de ranglijst van die prijs schuift omhoog, jouw rij gemarkeerd.

## Gameweek Wrapped

Volgorde, elf schermen:
1. Opening met alle tien.
2. Jouw week: je score tussen negen naamloze balken en het gemiddelde.
3. Perfecte kapitein.
4. De Muur: stenen worden één voor één gelegd terwijl de teller loopt.
5. Beste gok: lampen gaan uit tot alleen de bezitters overblijven.
6. Transferslag: het bord telt op.
7. Bankdrama: de punten vallen in de stoelen.
8. Jouw Arena-duel.
9. Raad de weekwinnaar: drie gezichten.
10. De weekwinnaar, met of je goed gokte.
11. Je volgende duel, de deadline en een knop naar Voorspel.

Bediening:
- Tik rechts is verder, tik op het linker derde deel is terug. Opzij vegen werkt ook.
- Kruisje rechtsboven of omlaag vegen sluit. Laat je halverwege los, dan veert het scherm terug.
- "Hele stand" onderin opent de ranglijst. Omlaag vegen sluit eerst de ranglijst en daarna pas de Wrapped.
- Op pc: klikken, pijltjestoetsen en Escape. De Wrapped staat in telefoonformaat in het midden.
- Schermen lopen niet vanzelf door. Je leest in je eigen tempo.

Regels:
- Beschikbaar zodra de gameweek definitief is, niet bij voorlopige punten.
- De ingang op Week verklapt de winnaar niet. Nieuw is duidelijk zichtbaar; gezien wordt lokaal onthouden. Oude gameweken blijven terug te kijken.
- Het gele zinnetje is altijd over jou. Is er niemand gekozen in "Wie ben jij?", dan vervallen scherm 2, 8 en de gele zinnen, en toont scherm 11 het duel van de week.
- Een prijs zonder winnaar of met iedereen gelijk wordt overgeslagen.
- Weken vóór GW16 hebben geen Arena-duel, dus scherm 8 vervalt daar.
- Deelknop per scherm: een afbeelding van 1080 bij 1920 via het deelmenu van de telefoon. Niet in het prototype.
- Bij "minder beweging" staan alle beelden direct in de eindstand.
- Alle zinnen worden berekend uit de data. Geen verzonnen of door AI geschreven teksten.

## Volgorde

1. Vier tabs en de nieuwe Prijzenpagina, inclusief Perfecte kapitein. De dubbele lijst op Overzicht verdwijnt.
2. Gameweek Wrapped.
3. Arena en Seizoen opdelen.
4. Op het beginscherm te zetten, met een melding zodra de Wrapped klaarstaat. Dit is de opstap naar de iPhone-app.

Per stap een eigen PR, getest op 390 en 1440 pixels, licht en donker, met minder beweging, zonder consolefouten.

## Voor later: iPhone-app en klanten

- Clubshirts, logo's en sponsors zijn beschermde merken. Een openbare app heeft eigen shirts nodig.
- "Wrapped" wordt sterk met Spotify verbonden. Kies voor een openbare app een eigen naam, bijvoorbeeld "De Nabespreking".

## Aan de bouwer

Exacte maten, timing en easing binnen het gevoel van het prototype. Vaste beperkingen uit `2026-12-17-awards-redesign-design.md` §3 en §5.4 blijven gelden.
