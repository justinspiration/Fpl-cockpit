#!/usr/bin/env python3
"""Tweede mening over de eerstvolgende gameweek: Onside (onsidearena.com, CC BY 4.0).

Onside zet elke voorspelling vóór de deadline vast en publiceert ze als open data,
met de officiële FPL-id's. Getoetst over 15 gameweeks (4.928 voorspellingen):
gemiddelde kwadratische fout 8,70, tegen 7,77 voor FPL Copilot en 7,82 voor ons
mengsel. Hij maakt het mengsel dus niet beter. Daarom telt hij alleen mee als FPL
Copilot uitvalt, en staat hij er verder als controle naast.

Gebruik:  python3 onside_ophalen.py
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
URL = "https://onsidearena.com/data/graded-predictions.csv"


def lees(tekst):
    rijen = list(csv.DictReader(io.StringIO(tekst)))
    if not rijen:
        return None
    gw = max(int(r["gw"]) for r in rijen)
    nieuw = [r for r in rijen if int(r["gw"]) == gw]
    spelers = {r["player_id"]: {"n": r["player_name"], "xp": round(float(r["onside_xp"]), 2)}
               for r in nieuw if r.get("onside_xp") not in ("", None)}
    return {"bron": "Onside", "licentie": "CC BY 4.0", "url": "https://onsidearena.com/data", "gw": gw,
            "opgehaald": max(r["captured_at"] for r in nieuw)[:19], "spelers": spelers}


def main():
    verzoek = urllib.request.Request(URL, headers={"User-Agent": "Mozilla/5.0 (compatible; fpl-dashboard)"})
    with urllib.request.urlopen(verzoek, timeout=45) as r:
        data = lees(r.read().decode("utf-8-sig"))
    if not data or len(data["spelers"]) < 200:
        sys.exit("Onside: te weinig spelers")
    pad = os.path.join(STATE, "xp_onside.json")
    with open(pad + ".nieuw", "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    os.replace(pad + ".nieuw", pad)
    print("Onside: GW%d, %d spelers, vastgezet %s" % (data["gw"], len(data["spelers"]), data["opgehaald"]))


if __name__ == "__main__":
    main()
