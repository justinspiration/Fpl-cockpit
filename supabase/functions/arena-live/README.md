# Arena live

Publiceer de functie arena-live vóór de website. Gebruik de drie bestanden index.ts, feed.mjs en wissels.mjs. Dat laatste staat ook in arena-melding; houd ze gelijk.
De functie verwerkt alleen openbare wedstrijdgegevens van de vaste league. De aanroep
bevat geen account, e-mailadres of sessie. Gebruik de bestaande publieke browserconfiguratie.

De gatewayoptie verify_jwt moet voor deze functie uit staan omdat de browser een
publishable key gebruikt. De functie controleert zelf de apikey-header tegen
SUPABASE_PUBLISHABLE_KEYS. Dit identificeert de client en is geen gebruikersauthenticatie.
Gebruik dit endpoint uitsluitend voor openbare gegevens. De toegestane browserorigin is
https://justinspiration.github.io. Geen databasewijzigingen nodig.

Controleer na publicatie dat een GET zonder apikey 401 geeft en de Arena via de
bestaande browserconfiguratie een geldige GW en ophaaltijd ontvangt. Buiten de
gameweek kan de lijst leeg zijn. Bij fouten toont de browser geen verzonnen stand.

Tijdens wedstrijden vraagt een zichtbaar Arena-tabblad elke minuut om een stand.
Buiten wedstrijden is het interval maximaal vijf minuten. Gelijktijdige verzoeken
delen één cache per warme functie-instantie. Na een koude start of vanuit een andere
regio kan FPL opnieuw worden bevraagd. Voorlopige scores gebruiken uitsluitend
FPL-multipliers en total_points, min transferstraf. De officiële awards blijven apart.

Met `?gw=16` geeft de functie een eerdere gameweek, voor de teamsheets bij een oud duel.
Het antwoord bevat naast de stand ook `ploegen` (selecties), `spelers` (punten, opbouw en
voorlopige bonus) en `wedstrijden`. De voorlopige bonus telt nergens in mee.

Test lokaal met node --test tests/test_arena_live.mjs.
