#!/usr/bin/env python3
"""Tweede mening over de eerstvolgende gameweek: Onside (onsidearena.com, CC BY 4.0).

Onside zet elke voorspelling vóór de deadline vast en publiceert ze als open data,
met de officiële FPL-id's. Getoetst over 15 gameweeks (4.928 voorspellingen):
gemiddelde kwadratische fout 8,70, tegen 7,82 voor de cockpit van toen. Hij telt daarom
niet mee, maar staat als controle naast ons eigen model. Het bestand bevat ook wat FPL
zelf verwachtte (ep_next): de tweede maatstaf in het scorebord.

Gebruik:  python3 onside_ophalen.py
"""
import csv
import io
import json
import os
import sys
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


def historie(tekst):
    """{gameweek: {speler-id: [Onside, FPL zelf]}}, alles van voor de deadline vastgezet."""
    getal = lambda v: round(float(v), 2) if v not in ("", None) else None
    uit = {}
    for r in csv.DictReader(io.StringIO(tekst)):
        uit.setdefault(r["gw"], {})[r["player_id"]] = [getal(r.get("onside_xp")), getal(r.get("fpl_ep_next"))]
    return {"bron": "Onside", "licentie": "CC BY 4.0", "url": "https://onsidearena.com/data", "per_gw": uit}


def main():
    verzoek = urllib.request.Request(URL, headers={"User-Agent": "Mozilla/5.0 (compatible; fpl-dashboard)"})
    with urllib.request.urlopen(verzoek, timeout=45) as r:
        tekst = r.read().decode("utf-8-sig")
    data = lees(tekst)
    if not data or len(data["spelers"]) < 200:
        sys.exit("Onside: te weinig spelers")
    for naam, d, opmaak in (("xp_onside.json", data, {"indent": 1}),
                            ("onside_historie.json", historie(tekst), {"separators": (",", ":")})):
        pad = os.path.join(STATE, naam)
        with open(pad + ".nieuw", "w", encoding="utf-8") as f:
            json.dump(d, f, ensure_ascii=False, **opmaak)
        os.replace(pad + ".nieuw", pad)
    print("Onside: GW%d, %d spelers, vastgezet %s" % (data["gw"], len(data["spelers"]), data["opgehaald"]))


if __name__ == "__main__":
    main()
