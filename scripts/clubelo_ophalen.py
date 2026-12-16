#!/usr/bin/env python3
"""Haalt de Elo-rating van de twintig Premier League-clubs op bij ClubElo.

Waarom: GoalIQ (de derde bron voor teamsterkte) is sinds september dood; het
domein bestaat niet meer. ClubElo is gratis, bestaat sinds 2010 en publiceert
elke dag een rating per club, berekend uit alle uitslagen (ook Europees). Een
verschil van 100 Elo-punten is ongeveer 64% winstkans voor de sterkste ploeg.
Daarmee rekenen we de moeilijkheid van een wedstrijd onafhankelijk van FPL's
eigen FDR (die maar vijf standen kent en zelden wordt bijgewerkt).

Bron: http://api.clubelo.com/YYYY-MM-DD  (CSV: Rank,Club,Country,Level,Elo,From,To)
Uitvoer: scripts/state/clubelo.json  {opgehaald, bron, per_club: {ARS: 1987.3, ...}}
"""
import csv
import datetime as dt
import io
import json
import os
import time
import urllib.request

HIER = os.path.dirname(os.path.abspath(__file__))
UIT = os.path.join(HIER, "state", "clubelo.json")

# ClubElo-naam (zonder spaties, kleine letters) -> FPL-afkorting
NAMEN = {
    "arsenal": "ARS", "astonvilla": "AVL", "bournemouth": "BOU", "brentford": "BRE",
    "brighton": "BHA", "chelsea": "CHE", "coventry": "COV", "crystalpalace": "CRY",
    "everton": "EVE", "fulham": "FUL", "hull": "HUL", "ipswich": "IPS",
    "leeds": "LEE", "liverpool": "LIV", "mancity": "MCI", "manunited": "MUN",
    "newcastle": "NEW", "forest": "NFO", "nottinghamforest": "NFO",
    "tottenham": "TOT", "sunderland": "SUN", "westham": "WHU", "wolves": "WOL",
    "burnley": "BUR", "leicester": "LEI", "southampton": "SOU", "sheffieldunited": "SHU",
    "luton": "LUT", "middlesbrough": "MID", "norwich": "NOR", "watford": "WAT",
    "westbrom": "WBA", "stoke": "STK", "swansea": "SWA", "cardiff": "CAR",
}


def haal(datum, pogingen=2):
    # Per poging kort wachten: de stap krijgt in de workflow 2 minuten, en 3 keer
    # 45 seconden paste daar nooit in. Eerst https, dan het gewone http-adres.
    fout = None
    for p in range(1, pogingen + 1):
        for schema in ("https", "http"):
            url = "%s://api.clubelo.com/%s" % (schema, datum)
            try:
                with urllib.request.urlopen(url, timeout=20) as r:
                    return r.read().decode("utf-8", "replace"), url
            except Exception as ex:
                fout = ex
                print("[clubelo] poging %d via %s mislukt: %s" % (p, schema, ex))
        time.sleep(3 * p)
    raise SystemExit("[clubelo] MISLUKT: %s" % fout)


def main():
    vandaag = dt.date.today().isoformat()
    tekst, url = haal(vandaag)
    per_club, onbekend = {}, []
    for r in csv.DictReader(io.StringIO(tekst)):
        if r.get("Country") != "ENG" or r.get("Level") != "1":
            continue
        sleutel = (r.get("Club") or "").replace(" ", "").lower()
        code = NAMEN.get(sleutel)
        if not code:
            onbekend.append(r.get("Club"))
            continue
        per_club[code] = round(float(r["Elo"]), 1)
    if len(per_club) != 20:
        raise SystemExit("[clubelo] MISLUKT: %d clubs gekoppeld, verwacht 20 (onbekend: %s)"
                         % (len(per_club), ", ".join(onbekend) or "-"))
    uit = {"opgehaald": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
           "bron": url, "per_club": per_club,
           "uitleg": "Elo-rating per club; 100 punten verschil is ongeveer 64% winstkans."}
    with open(UIT, "w", encoding="utf-8") as f:
        json.dump(uit, f, ensure_ascii=False, indent=1)
    print("[clubelo] %d clubs: %s" % (len(per_club),
          ", ".join("%s %.0f" % kv for kv in sorted(per_club.items(), key=lambda kv: -kv[1]))))


if __name__ == "__main__":
    main()
