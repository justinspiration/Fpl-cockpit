#!/usr/bin/env python3
"""Bookmakers en xG van dit seizoen, van football-data.co.uk (gratis, zonder sleutel).

Twee bestanden:
  fixtures.csv   de komende duels met de gemiddelde quoteringen van alle bookmakers:
                 winst, gelijk, verlies en meer of minder dan 2,5 goals.
                 Gaat naar state/odds_ruw.json; odds_verwerk.py rekent ermee verder.
  E0.csv         alle gespeelde duels van dit seizoen met xG per ploeg.
                 Gaat naar state/team_xg.json; opta.laad_teams() gebruikt het.

Getoetst op 01-01-2027 over 130 gespeelde duels (voorspelfout op doelpunten, lager
is beter): cijfers van vorig seizoen 1,508, met xG van dit seizoen 1,485,
bookmakers 1,476.

Gebruik:  python3 voetbaldata_ophalen.py [odds|xg]
"""
import csv
import io
import json
import os
import sys
import time
import urllib.request

HIER = os.path.dirname(os.path.abspath(__file__))
STATE = os.path.join(HIER, "state")
BASIS = "https://www.football-data.co.uk/"
# Zo schrijft football-data de clubs. Een onbekende naam slaan we over en melden we:
# verkeerd koppelen levert stil verkeerde cijfers op voor twee ploegen tegelijk.
CLUBS = {"Arsenal": "ARS", "Aston Villa": "AVL", "Bournemouth": "BOU", "Brentford": "BRE", "Brighton": "BHA",
         "Burnley": "BUR", "Chelsea": "CHE", "Coventry": "COV", "Crystal Palace": "CRY", "Everton": "EVE",
         "Fulham": "FUL", "Hull": "HUL", "Ipswich": "IPS", "Leeds": "LEE", "Leicester": "LEI", "Liverpool": "LIV",
         "Man City": "MCI", "Man United": "MUN", "Newcastle": "NEW", "Nott'm Forest": "NFO", "Sheffield United": "SHU",
         "Southampton": "SOU", "Sunderland": "SUN", "Tottenham": "TOT", "West Ham": "WHU", "Wolves": "WOL"}


def seizoen(nu=None):
    """'2627' voor 2026/27; het seizoen wisselt in juli."""
    t = nu or time.gmtime()
    j = t.tm_year if t.tm_mon >= 7 else t.tm_year - 1
    return "%02d%02d" % (j % 100, (j + 1) % 100)


def haal(pad):
    # De site weigert een aanroep zonder deze kopregels (HTTP 406).
    koppen = {"User-Agent": "Mozilla/5.0 (compatible; fpl-dashboard)", "X-Requested-With": "XMLHttpRequest"}
    fout = None
    for p in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(BASIS + pad, headers=koppen), timeout=30) as r:
                return r.read().decode("utf-8-sig")
        except Exception as ex:
            fout = ex
            time.sleep(3 * (p + 1))
    raise RuntimeError("%s: %s" % (pad, fout))


def rijen(tekst):
    return [r for r in csv.DictReader(io.StringIO(tekst)) if r.get("Div") == "E0"]


def _getal(r, *namen):
    for n in namen:
        try:
            v = float(r.get(n) or "")
            if v > 0:
                return v
        except ValueError:
            pass
    return None


def _clubs(r, onbekend):
    h, u = CLUBS.get(r.get("HomeTeam")), CLUBS.get(r.get("AwayTeam"))
    if not h or not u:
        onbekend.add("%s / %s" % (r.get("HomeTeam"), r.get("AwayTeam")))
        return None
    return h, u


def lees_odds(tekst):
    duels, onbekend = [], set()
    for r in rijen(tekst):
        c = _clubs(r, onbekend)
        o = {"thuis": _getal(r, "AvgH", "B365H"), "gelijk": _getal(r, "AvgD", "B365D"), "uit": _getal(r, "AvgA", "B365A")}
        if not c or not all(o.values()):
            continue
        over, onder = _getal(r, "Avg>2.5", "B365>2.5"), _getal(r, "Avg<2.5", "B365<2.5")
        if over and onder:
            o.update(over=over, onder=onder)
        duels.append({"thuis": c[0], "uit": c[1], "datum": r.get("Date"), "tijd": r.get("Time"), "odds": o})
    return duels, onbekend


def lees_xg(tekst):
    uit, onbekend, n = {}, set(), 0
    for r in rijen(tekst):
        c = _clubs(r, onbekend)
        try:
            xh, xu, gh, gu = float(r["HxG"]), float(r["AxG"]), int(r["FTHG"]), int(r["FTAG"])
        except (KeyError, ValueError, TypeError):
            continue
        if not c:
            continue
        n += 1
        uit.setdefault(c[0], []).append({"opp": c[1], "thuis": True, "datum": r["Date"], "xg": xh, "xga": xu, "g": gh, "ga": gu})
        uit.setdefault(c[1], []).append({"opp": c[0], "thuis": False, "datum": r["Date"], "xg": xu, "xga": xh, "g": gu, "ga": gh})
    return uit, onbekend, n


def schrijf(naam, data):
    pad = os.path.join(STATE, naam)
    with open(pad + ".nieuw", "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    os.replace(pad + ".nieuw", pad)


def main(wat):
    nu = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    goed = True
    if "odds" in wat:
        try:
            duels, onbekend = lees_odds(haal("fixtures.csv"))
            if onbekend:
                print("::warning::football-data: onbekende club:", "; ".join(sorted(onbekend)))
            if duels:
                schrijf("odds_ruw.json", {"_bron": "football-data.co.uk", "_url": BASIS + "matches.php",
                                          "_markt": "1X2 en meer/minder dan 2,5 goals, gemiddelde van de bookmakers",
                                          "_opgehaald": nu, "duels": duels})
                print("Bookmakers: %d duels" % len(duels))
            else:
                # Tussen twee speelronden staat er soms even niets; de vorige blijft dan staan.
                print("::warning::football-data: nog geen komende duels")
        except Exception as ex:
            goed = False
            print("::warning::bookmakers ophalen mislukt:", ex)
    if "xg" in wat:
        try:
            per_club, onbekend, n = lees_xg(haal("mmz4281/%s/E0.csv" % seizoen()))
            if onbekend:
                print("::warning::football-data: onbekende club:", "; ".join(sorted(onbekend)))
            schrijf("team_xg.json", {"bron": "football-data.co.uk", "opgehaald": nu, "seizoen": seizoen(), "duels": n,
                                     "per_club": per_club})
            print("xG per ploeg: %d gespeelde duels, %d clubs" % (n, len(per_club)))
        except Exception as ex:
            goed = False
            print("::warning::xG per ploeg ophalen mislukt:", ex)
    return 0 if goed else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:] or ["odds", "xg"]))
