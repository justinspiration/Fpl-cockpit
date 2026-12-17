# Awardspagina redesign: Premier League-wereld en Arena-wereld

Datum: 2026-12-17. Opdrachtgever: Justin. Status: onderdelen goedgekeurd in gesprek; dit document legt het vast en wacht op Justins akkoord.
Mockups (echte data waar vermeld): `docs/superpowers/specs/awards-redesign-mockups/`. Productcontext: `PRODUCT.md`.

## 1. Waarom

Justin vond de pagina "simpel en lelijk": alles is dezelfde donkere kaart met een lijstje, de bannervoet was ongestructureerd, elke tab begint met drie schermen herhaling, er is geen echte league-stand, en de trofeeënkast is alleen een rijtje knopjes. Doel: de pagina die tien vrienden elke week openen en waarvan ze screenshots in de groepsapp zetten. Telefoon eerst.

## 2. Doelen, niet-doelen, anti-doelen

Doelen
- Twee herkenbare werelden: **Premier League-wereld** (FPL-punten: stand, weekwinnaar, prijzen, vorm, trofeeën) en **Arena-wereld** (duels: versus-poster, Arena-stand, voorspellen, onderling).
- Showmomenten met hoogwaardige visuals; overal duidelijke structuur.
- Elke tab begint direct met zijn eigen inhoud onder een compacte kop.

Niet-doelen
- Geen nieuwe databronnen; geen accounts; geen PL-logo, leeuw of PL-merkfont.
- Geen wijziging van de cockpit (`index.html`) behalve wat de gedeelde module automatisch meeneemt (moet daar foutloos blijven werken).

Anti-doelen (falen ook als het technisch werkt)
- Elke kaart weer identiek ("SaaS-kaartjes"); veel losse kleuren; tekst in groen/roze/teamkleur.
- Foto's die "zweven": een figuur waarvan de snijlijn niet tegen de onderrand van zijn kader staat.
- Tekst die over een gezicht valt, of die afgekapt/buiten de kaart valt.
- Beweging zonder betekenis of zonder pad voor minder beweging.

## 3. Vaste beperkingen (uit AGENTS.md en eerdere afspraken)

- Bewerk nooit `index.html` of `awards.html` zelf; die worden gebouwd door `dashboard.py` (`awards_pagina()` uit `scripts/awards_schil.html`, module `scripts/awards_module.html`).
- Voeg nooit een tweede `<script>`-blok toe na het hoofdscript.
- `AWTAB` en `data-awtab` zijn bezet (week/seizoen); gebruik die namen niet.
- Commit `scripts/state/arena.json` nooit; `scripts/state/` niet herschrijven. Geen sleutels in de repo.
- Nul verzonnen data. Lege toestanden zeggen eerlijk wat er (nog) niet is.
- Eén onderwerp per PR. Elke PR noemt de gebruikte skills (frontend-design, impeccable, ui-ux-pro-max:ui-styling, dataviz waar grafieken).
- Eindcontrole per PR: 390 en 1440 px, licht en donker, `prefers-reduced-motion`, geen horizontale scroll, geen consolefouten (Playwright met premierleague.com, githubusercontent, supabase en jsdelivr geblokkeerd), cockpit foutloos.
- Na goedkeuring: zelf mergen (`--merge`), workflow `ververs.yml` starten, Pages-build afwachten, live controleren, screenshots 390 licht+donker naar `C:\JustInspiration\Projecten\fpl-awards-screens\` en via SendUserFile, met PR-link en korte Nederlandse uitleg. Workflow opnieuw starten als hij op "Wegschrijven" faalt.

## 4. Gekozen aanpak

Overwogen:
- **A. Stap voor stap op de bestaande module** (gekozen door Justin): eerst een basis-PR met gedeelde fundamenten, daarna één PR per onderdeel in Justins prioriteitsvolgorde. Voordeel: het belangrijkste staat het eerst live, kleine reviewbare PR's. Nadeel: een paar dagen oud en nieuw naast elkaar.
- B. Nieuwe pagina naast de oude, in één keer omzetten. Afgewezen: weken niets live, één reuzenwijziging, groot risico.

Volgorde van PR's:
0. **Basis**: tokens van beide werelden, kaartdiepte, compacte kop + nieuwe paginaopbouw, fotoscript voor staande foto's, Barlow Condensed laden.
1. **Versus-poster** (§6).
2. **League-stand + Arena-stand** (§7, §8).
3. **Gameweekbanner** (§9).
4. **Prijzenwand, schandmuur, schuifvenster** (§10).
5. **Trofeeënkast: Vitrine, Eregalerij, schandkast** (§11).
6. **Arena-rest: voorspellen, vorm, onderling, puntenrace** (§12).

## 5. Systeem (geldt voor alle onderdelen)

### 5.1 Twee werelden

| | Premier League-wereld | Arena-wereld |
|---|---|---|
| Basis | `#37003C` (pl), `#22002A` (pl-2), verloop vanuit `#5a0a66`–`#6a0c78` | bijna zwart `#0c0710`, kop `#12061a`–`#2a0a33` |
| Accent | violet `#963CFF`, licht violet `#B86BFF` | groen `#00FF85` (thuis/links), roze `#FF2882` (uit/rechts) |
| Vorm | hoekige "PL-scherven": schuine violette vlakken met verloop aan de zijkant | rook onderin (SVG feTurbulence of vooraf gerenderde rooklaag), zijlicht groen/roze |
| Kenmerk | kop als "STAND" / "VORM" in Barlow Condensed 900 cursief | kop met wit schuin "VS"-blokje + "ARENA"/"VOORSPEL"/"ONDERLING" |

- Tekst in showmomenten is **altijd wit** (met witte transparanties voor secundair). Groen/roze/violet alleen als licht, rand of klein teken (pijlen ▲▼, gekozen voorspelling). Roze/groen pijlen alleen voor stijgen/dalen.
- De kaarten zijn altijd hun wereld (donker paars of Arena-zwart), in lichte én donkere modus. De paginaachtergrond volgt licht/donker; de kaarten zweven erop.
- Teamkleuren verdwijnen uit achtergronden; ze bestaan alleen nog op de shirts in de foto's. Vaste managerkleur-stipjes vervallen in de nieuwe onderdelen (identiteit = foto + naam).

- **Sheets en vensters** (teamkeuze, award-detailvenster, trofeevenster) krijgen dezelfde stijl als de nieuwe tegels van hun wereld: PL-paars met scherf, witte tekst, foto-avatars in plaats van kleurstipjes, jouw keuze licht violet (wens Justin tijdens PR 5). De teamkeuze gaat mee in PR 5; het award-detailvenster in de PR van de prijzenwand; het trofeevenster in de PR van de trofeeënkast.

### 5.2 Kaartdiepte ("eruitspringen")
- Donkere pagina, showmoment: `0 0 0 1px rgba(184,107,255,.35), inset 0 2px 0 rgba(255,255,255,.08), 0 36px 60px -20px rgba(0,0,0,.95), 0 26px 90px -6px rgba(150,60,255,.75), 0 0 40px rgba(150,60,255,.25)`.
- Lichte pagina, showmoment: `0 0 0 1px rgba(55,0,60,.25), 0 30px 50px -20px rgba(55,0,60,.6), 0 12px 24px -10px rgba(55,0,60,.35)`.
- Arena-kaarten: gloed links groen, rechts roze (`-14px 18px 60px -24px rgba(0,255,133,.35), 14px 18px 60px -24px rgba(255,40,130,.4)`).
- Gewone kaarten (vorm, puntenrace, tegels): dezelfde opbouw, lichter (ongeveer de helft van blur en dekking). Showmomenten liggen altijd het hoogst.
- Radius: kaarten 20px, tegels 18px, rijen/knoppen 10–12px.

### 5.3 Typografie
- Barlow 500/600/700/800 en 800/900 cursief (bestaat al) + **Barlow Condensed 800/900 cursief** (nieuw; zelfde Google Fonts-aanvraag, `display=swap`).
- Grote namen, koppen, grote getallen: Barlow Condensed 900 cursief, hoofdletters voor namen/koppen.
- Waarden in rijen: Barlow 800 cursief, tabulaire cijfers.
- Labels: Barlow 700 11–13px. Schuine witte "riem"-labels (`skewX(-14deg)`, wit vlak, donkere tekst, letterspatiëring .2em) voor MATCHDAY, WEEKWINNAAR, KAMPIOEN.

### 5.4 Fotoregel (harde eis van Justin)
- Er mag **geen ruimte** zijn tussen de onderrand van het kader en het begin van de figuur: de snijlijn van een foto staat altijd tegen de onderrand van zijn fotokader (of loopt eronder door).
- Bron `img/managers/<entry>.webp` (760×1100, uitgeknipt) is ongelijk afgesneden: de figuur eindigt tussen 73,5% en 98,5% van de hoogte. Nieuw script **`scripts/staand_fotos.py`** maakt `img/staand/<entry>.webp`: alle tien op **dezelfde lichaamshoogte** afgeknipt (de laagste gemeenschappelijke snijlijn, nu y=808 van 1100), zodat de onderkant volledig dekkend is. Script faalt hard als een bron die snijlijn niet haalt. Zelfde patroon als `scripts/vs_fotos.py`.
- Gebruik: `bottom:0` in het fotokader; schaal via `height`. Tekst gaat nooit over een gezicht; zet de figuur lager of kleiner.
- Kleine avatars (rijen, plaquettes): cirkel met `background-size:~260%`, `background-position:50% 6%` op dezelfde bron.
- **Juichfoto's**: Justin levert later juichposes. Die gaan door hetzelfde script naar `img/juich/<entry>.webp` en vervangen de staande foto in Kampioen (Arena-stand) en, als hij dat wil, weekwinnaar/podium. Tot dan: staande foto. Ontbreekt een foto: terugval op initialen (bestaand `.geen`-patroon).

### 5.5 Beweging
- Alleen onder `prefers-reduced-motion: no-preference`; daarbuiten alles direct in eindtoestand.
- Eén georkestreerd opkomstmoment per showmoment bij in beeld komen (IntersectionObserver, eenmaal per sessie per item, patroon `MDGEZIEN`). Rook drijft heel langzaam. Geen fade-in op elke sectie.
- Interactie mag bewegen: schuifvenster omhoog, rij openklappen, schakelaar.

## 6. Versus-poster (Arena-wereld, mockup 1)

Vervangt de huidige hero `figure.md-hero` in de Arena-tab (en het "volgende ronde"-blok).
- Kaart 390 breed op telefoon; posterdeel ~500px hoog, daaronder de "tale of the tape".
- Achtergrond: Arena-zwart/paars met violette PL-scherven aan beide zijkanten (gedempt), groen zijlicht achter thuis (links), roze achter uit (rechts), rook onderin, vignet.
- Kop: wit riem-label "MATCHDAY" en daaronder het getal (Barlow Condensed 900, ~118px), gecentreerd bovenin, volledig zichtbaar, achter de spelers.
- Spelers: `img/vs/<entry>-r.webp` links (kijkt naar rechts), `-l` rechts. Ze staan dicht op elkaar (vuisten bijna tegen elkaar), snijlijn tegen de onderrand. Van de buitenste schouder blijft altijd een stuk zichtbaar; een klein deel mag buiten beeld vallen. Witte 1px randlijn + gloed in hun eigen licht (links groen, rechts roze). Sem staat lager (bestaande `LAGER`).
- Namen groot onderin in de rook: "SEM vs JUSTIN", wit; "vs" klein en wit 70%. Lettergrootte past zich aan zodat het langste paar binnen 16px marge blijft (`WESSEL vs RAFAEL` moet passen).
- Tale of the tape (onder de poster, zelfde kaart): teamnamen links/rechts; rijen Klassement (plek), vorige GW (punten, laagste gedimd), Arena (W–G–V); label in het midden in kleine hoofdletters; één contextregel eronder ("Ronde 1 · eerste ontmoeting", of het onderlinge record).
- Na de wedstrijd: uitslag groot tussen de namen ("SEM 89 – 52 JUSTIN"); verliezer grijs.
- Desktop (≥ ~900px): poster links, tale of the tape ernaast rechts.
- Beweging: getal slaat in (schaal), spelers schuiven naar binnen, licht flitst één keer, daarna langzaam deinen; rook drijft.
- Mini-duels van de ronde: houd ze, in dezelfde Arena-stijl (klein).

## 7. League-stand op totaalpunten (PL-wereld, mockup 2)

Nieuw; komt op Overzicht direct onder de gameweekbanner en vervangt het weekscore-lijstje.
- Kop "STAND" + "na GW15"; schakelaar **Totaal / Deze week / Arena** (witte pil = actief). Gebruik een nieuwe naam voor deze staat (niet AWTAB).
- **Podium** voor de top 3 (2 links, 1 midden hoger met witte bovenrand, 3 rechts): staande foto die achter de sokkel zakt, nummerbolletje, naam (Barlow Condensed), team, totaal, punten deze week en pijl.
- **Plek 4–10 als tv-balken**: schuine balk (`clip-path` parallellogram), plek in een violet blok, avatar, naam + team, pijl ▲n/▼n/– (groen/roze/grijs), punten deze week (+73), groot totaal met achterstand op nr. 1 eronder (−71).
- Jouw rij: lichter violet met wit plekblok; sta je in de top 3, dan licht je podiumplek op. Chips (Free Hit e.d.) als klein omlijnd label achter de naam.
- Positiewijziging: `league.rijen[].rank` tegen `league.deelnemers[].vorige_rang` (API). Rijen koppelen aan entry via `league.deelnemers`/`arena.namen`; lukt dat niet, dan geen pijl en initialen i.p.v. foto (bouwerskeuze).
- Tik op een rij: klapt open met vorm (laatste 5 GW) en aanvoerder.
- "Deze week": zelfde layout gesorteerd op GW-punten, podium = top 3 van de week. "Arena": schakelt naar de Arena-stand (§8).

## 8. Arena-stand "Kampioen" (Arena-wereld, mockup 2b)

Vervangt de huidige "Stand"-tabel in de Arena-tab; is ook het "Arena"-standje van de schakelaar.
- Kop "VS ARENA" + "na ronde N". Bovenaan de **kampioen** (nr. 1): staande foto rechts (later juichfoto), wit riem-label KAMPIOEN, naam groot, boksrecord W–G–V groot, punten, vier vormblokjes.
- Plek 2–10 als balken: donker plekblok met krijtstreep, avatar, naam + record "2-1-1 +31" (saldo), vormblokjes (W wit gevuld, G grijs, V open), groot Arena-punten.
- Jouw rij: verloop groen→roze, wit plekblok.
- Vóór GW16 (iedereen 0): geen kampioen; toon "Ronde 1 begint in GW16" en de lijst zonder record-nadruk.
- Tiebreak zoals de bestaande Arena-regels (saldo, punten voor, onderling).

## 9. Gameweekbanner (PL-wereld, mockup 3)

Bovenaan Overzicht; vervangt de oude GW-banner, het deadlineblok en de losse "GW Winner"-kaart.
- Klein "GAMEWEEK 15" + **kopregel** (Barlow Condensed 900, ~44px, max 2–3 regels): varianten in deze volgorde:
  - gedeeld (meer winnaars): "Sem en Demio delen de week met 81" (3+: "3 managers delen de week met 81");
  - nipt (1 punt voor op nr. 2): "Sem pakt de week met 1 punt verschil";
  - ruim (≥10 punten voor op nr. 2): "Sem walst over de week met 89";
  - anders: "Sem pakt de week met 89";
  - chip van de winnaar erachter: ", met Free Hit" / "Bench Boost" / "Triple Captain" / "Wildcard".
- Winnaarsfoto rechts, onder de kopregel zodat tekst nooit over het gezicht valt; snijlijn tegen de onderrand van het fotovak.
- Linksonder riem "WEEKWINNAAR" + groot getal "89 punten".
- Strook eronder: 2e en 3e (avatar, naam, punten) en de laatste (gedimd, grijze avatar).
- Onderste regel: "Deadline GW16 · zaterdag 12:00" en groot de klok "1d 21u".
- Voorlopige data (live tijdens de GW): label "voorlopig" en geen "pakt de week"-tekst maar "Sem staat bovenaan met 89".

## 10. Prijzenwand (mockups 4, 4b)

Voor de tabs Uitblinkers, Keuzes en Pech en profiel (groepering blijft `AWGROEP`).
- Raster 2 kolommen, tegels ~250px hoog; bij oneven aantal wordt de laatste tegel breed.
- Tegel: prijsnaam linksboven (Barlow Condensed), foto van de winnaar onderaan tegen de rand, naam + groot getal + eenheid onderin over een zachte donkere gloed (niet zo dekkend dat de figuur lijkt te stoppen).
- Gedeelde winst: 2 naast elkaar, 3 als groepje (midden voor), 4+ als raster van gezichtjes met "9 managers".
- **Uitblinkers en Keuzes**: PL-paars. **Pech en profiel**: donkere schandmuur (`#0f0b13`–`#2b2230`):
  - echte pech (**Bankdrama, Nulliters**): de pechvogel (de `verliezer`-kant: meeste bankpunten, meeste nulliters) in zwart-wit, roze gloed en rand;
  - profiel (**Clubverslaving, Einzelgänger, Teamwaarde**): in kleur met neutrale rand; tonen de opvallende houder (Clubverslaving: meeste uit één club; Einzelgänger: winnaar; Teamwaarde: hoogste waarde).
- Tik op tegel → **schuifvenster** (bestaande `dialog`/sheet-patroon) met de grote kaart (gecentreerde foto, naam, groot getal, detailregel), één zin uitleg (uit `uitleg`/`detail`, niet verzonnen), "Slechtste: …" en de hele stand. Swipen tussen prijzen binnen het venster ("1 / 5").

## 11. Trofeeënkast (mockup 5)

Vervangt het huidige knoppen-blok "Trofeeënkast" in de Arena-tab en de "Bekijk je kast"-link wijst hiernaartoe.
- **Trofeemodel (Justin, na de bouwerscheck): 12 + 12 met de bestaande namen uit `AWTROFEE`.** Elke prijs heeft een winnaarstrofee en een pechtrofee (Weekkoning / De Rode Lantaarn, De Bandmeester / Bandloos, De Gouden Gok / Kuddedier, Bonusbaron / Bonusloos, Betonmixer / Gatenkaas, Scherpschutter / Het Verkeerde Paard, Gouden Handel / Miskoop van de Week, Kale Bank / Bankzitter, Altijd Raak / Nul Nada Niks, De Spreider / Clubtrui, Eenzame Wolf / Meeloper, Geldwolf / Krentenkakker).
- **Houder**: winnaarstrofee = manager met de meeste naar-rato-keren aan de `winnaar`-kant over alle definitieve GW's (gedeelde winst telt 1/n); pechtrofee = idem aan de `verliezer`-kant. Bij gelijkstand: wie hem het laatst pakte. Prijs zonder houder (nooit uitgereikt): leeg vak "nog niet uitgereikt".
- Kop "TROFEEËNKAST" + "seizoen · na GWn" + één verhaalzin, berekend ("Roy houdt 5 van de 12 trofeeën vast. Jij hebt er 1: Scherpschutter."; zonder gekozen manager zonder de jij-zin).
- Schakelaar **Vitrine / Eregalerij** (Vitrine standaard).
- **Vitrine**: de 12 winnaarstrofeeën in glazen vakken, 3 kolommen, spotje van boven, zilveren SVG-trofee per prijs (eigen vorm per prijs), sokkel, trofeenaam, plaquette met avatar + houder + aantal ("4½×"). Jouw vak licht violet op. Tik → wie hem houdt, wie er vlak achter zit, in welke GW's gewonnen.
- **Schandkast** onder de Vitrine: de 12 pechtrofeeën, kleiner (3–4 kolommen), zwart-wit met roze gloed, zelfde plaquette en tik-gedrag.
- **Eregalerij**: per manager een plank met zijn winnaarstrofeeën (en daaronder klein zijn pechtrofeeën), gesorteerd op aantal winnaarstrofeeën; onderaan "Nog geen trofee: …".
- Aantallen: halven tonen als "½"; andere breuken afronden op halven.

## 12. Arena-rest (mockup 6)

- **Voorspellen** (Arena-wereld): per duel drie tikvlakken thuis / Gelijk / uit met avatars; gekozen thuis = groene rand+gloed, uit = roze, gelijk = wit. Kop: "n van 5 voorspeld" en "sluit over …". Opslag blijft lokaal zoals nu. Na de ronde: goed/fout per duel op je eigen telefoon. **Geen voorspellersstand**: voorspellingen staan alleen lokaal (`awVoorsp`), dus een stand van tien vrienden kan niet zonder gedeelde opslag (bouwerskeuze; de tiptekst in mockup 6 vervalt).
- **Vorm** (PL-wereld): lijngrafiek laatste N GW (3/5/10/Alles); alleen jij (violet, punten) en de koploper (wit) gemarkeerd met naam aan het lijneinde, anderen vaag als context; geen legenda nodig. Tik op een naam in de lijst licht die lijn op. Vormstand eronder met avatar, mini-sparkline en gemiddelde. Grafiek volgt de dataviz-skill (één as, tooltip/hover, dunne lijnen).
- **Onderling** (Arena-wereld): twee staande foto's tegenover elkaar in groen/roze licht, naam-knop eronder om te kiezen; vergelijking in tale-of-the-tape-rijen (gewonnen, gelijk, klassement, laatste GW, record). Nog niet tegen elkaar gespeeld: dat zeggen.
- **Puntenrace**: grafiek blijft, in Vorm-stijl; het 2×5-rooster eronder vervalt.

## 13. Paginaopbouw

- **Compacte kop** op elke tab, plakt bovenin bij scrollen: wit schuin "GW15"-blok, jouw avatar + "8e van 10", klok "GW16 over 1d 21u".
- **Overzicht**: gameweekbanner → Jouw week (compact) → league-stand → versus-poster van jouw duel → kort naar de tabs.
- Andere tabs: compacte kop → direct de inhoud (prijzenwand / Arena-onderdelen). Het oude bovenblok (banner, deadline, Jij-regel, Jouw week, kast) verschijnt niet meer op elke tab.
- Onderbalk en GW-knop uit PR 3 blijven.

## 14. Keuzes uit de bouwerscheck (door Claude gemaakt, Justin kan ze omgooien)

- **Alleen awards.html krijgt het nieuwe ontwerp.** Alles nieuw hangt aan een klasse op `<body>` van de awardspagina (patroon `AWALLEEN`); de cockpit (`index.html`) houdt zijn huidige weergave en moet foutloos blijven bouwen en draaien.
- **Niemand gekozen of "Verberg mij" aan:** compacte kop toont alleen GW-blok en deadlineklok (geen avatar/plek); Overzicht toont het **duel van de week** (anders het eerste paar); geen rij gemarkeerd; Vorm markeert alleen de koploper; Onderling start met nr. 1 tegen nr. 2 van de stand.
- **Versus-poster tijdens een lopende GW:** voorlopige scores tussen de namen met een klein label "LIVE · voorlopig"; niemand grijs. Pas als de GW definitief is (niet `voorlopig`) wordt de verliezer grijs.
- **Arena-data is tot GW16 leeg:** bouwen tegen de vorm uit `scripts/arena.py`; testen met een nep-arena in de test-fixture, live alleen lege toestanden tot na GW16.

## 15. Aan de bouwer gelaten

- Exacte pixelmaten, breakpoints voor desktop-layouts (behalve de genoemde), animatieduur/easing binnen §5.5.
- SVG-vormen van de trofeeën (zilver verloop, herkenbaar per prijs).
- Hoe de rook technisch gemaakt wordt (filter of vooraf gerenderde laag), zolang hij licht en snel is.
- Toegankelijkheidsdetails: knoppen ≥44px, focus zichtbaar, `aria`-labels, kleur nooit als enige drager (pijlen hebben ook ▲▼ + getal; vormblokjes hebben letters).
- Opsplitsing van de module in logische delen binnen `awards_module.html`.

## 16. Afronding: huisstijlblad, grafiekstijl en takenverdeling (17 december, ronde 2)

Na PR 5–8 voelde de pagina half oud, half nieuw. Doel van deze ronde: **alles op awards.html in het nieuwe ontwerp, als één geheel**. Mockup 7 (`7-huisstijlblad.jpg`) is goedgekeurd.

### 16.1 Bouwstenen (gelden voor elk onderdeel, beide werelden)
Eén set, zelfde vormen en maten in PL- en Arena-wereld; alleen de achtergrond verschilt (§5.1).
- **Kaartkop**: Barlow Condensed 900 cursief, hoofdletters, 34px, met subregel Barlow 600 13px op 60% wit. Arena-koppen krijgen het witte schuine "VS"-blokje ervoor. Sectiekop binnen een kaart: zelfde letter, 22px.
- **Schakelaar**: donkere pil-baan (`rgba(0,0,0,.3)` + 1px binnenrand 8% wit), items Barlow 800 13,5px ≥36px hoog; actief = witte pil met tekst in de wereldkleur (`--pl` / `--ar`).
- **Knoppen** (≥44px): primair wit met tekst in de wereldkleur; secundair 10% wit met 1px binnenrand 20% wit; rond icoonknop 44px. Geen andere knopvormen meer.
- **Labels**: schuin wit label (`MATCHDAY`, `LIVE`), omlijnde chip (`FH`), stijg/daal-pijl ▲▼ + getal in groen/roze. Groen en roze alleen voor stijgen/dalen en Arena-licht, nooit als vlak.
- **Lijstrij** (één patroon voor standen, prijslijsten, "hele stand"): 52px, schuin plekblok (violet / in Arena 12% wit), avatar 34px (§5.4-uitsnede), naam Barlow 700 15px + subregel 12px, getal Barlow 800 cursief rechts met eenheid/verschil eronder. Jouw rij: violet verloop + 1,5px binnenrand 55% wit, plekblok wit (Arena: wit verloop + witte rand).
- **Tik-uitleg**: witte ballon, tekst in wereldkleur Barlow 600 13px, eerste woorden vet, pijltje naar het doel.
- **Lege toestand**: donker vak met binnenrand 10% wit, gedempt icoon (35%), vette regel + één uitlegzin.
- **Uitklapvenster** (alle sheets en vensters): greep bovenaan, achtergrond van de wereld (PL: radiaal paars; Arena: donker met groen/roze licht), kop als sectiekop, inhoud in lijstrijen.
- **Getallen** altijd met gelijke cijferbreedte (`tabular-nums`).
- Oude losse stijlen (grijze `.ar-kaart`-kaders, uitklaplijstjes, stippenbalkjes, gekleurde puntjes-legenda's) verdwijnen van awards.html.

### 16.2 Grafiekstijl: de racebaan (Justin koos variant C)
Vervangt de lijngrafiek van **Puntenrace** én **Vorm** (§12 wordt hierdoor aangepast).
- Per manager een baan (rij 36px, om en om 3,5% wit), naam links, waarde rechts (Barlow 800 cursief), gesorteerd op huidige stand.
- **Puntenrace**: de avatar (26px) staat op zijn achterstand tot de koploper; finishlijn (geblokt, 50%) rechts bij de leider ("leider"). Schaal: 0 rechts, links de grootste achterstand + marge.
- **Staart**: een dun spoor met spookstip toont waar iemand **5 GW eerder** stond, zodat je ziet wie inloopt en wie wegzakt.
- **Vorm**: zelfde baan; de avatar staat op het gemiddelde (weekscore min hits) over de gekozen periode (3/5/10/Alles), staart = gemiddelde over de periode daarvoor. Schakelaar volgens 16.1.
- **Jij**: naam en waarde in `--vi-2`, avatar met violette ring en gloed, staart violet. Niemand gekozen: geen markering.
- **Tik een baan**: tik-uitleg met "GW10 −80 → nu −111" (Vorm: "vorige periode 48,2 → nu 51,8").
- **Beweging** (alleen `no-preference`): bij in beeld komen schuiven de avatars één keer van hun spookstip naar hun plek (≈800ms, ease-out, licht verspringend per rij). Daarna stil.
- Het 2×5-rooster onder de Puntenrace en de oude lijngrafieken vervallen; de cockpit houdt zijn eigen grafieken.

### 16.3 Takenverdeling Claude ↔ Codex
Alles zit in `scripts/awards_module.html`; daarom werkt elk een eigen branch op een eigen onderdeel, en controleert de ander elke PR vóór de merge (Claude coördineert, stuurt Codex aan en merget).
1. Claude: dit huisstijlblad als gedeelde CSS-bouwstenen (`aw-`-klassen) in de module — eerst, want de rest leunt erop.
2. Codex: gameweekbanner #46 afmaken op de bouwstenen en mergen; daarna prijzenwand, schandmuur en award-venster (§10).
3. Claude (tegelijk met 2): trofeeënkast — Vitrine, schandkast, Eregalerij, trofeesheet (§11).
4. Claude: Puntenrace en Vorm als racebaan (16.2). Codex (tegelijk): Arena Voorspel en Onderling (§12).
5. Claude: Overzicht-rest (Jouw week, oude awardlijsten, schakelaar Seizoensoverzicht, voettekst) en één eindcontrole over alle tabs in licht en donker, 390 en 1440, beperkte beweging.
