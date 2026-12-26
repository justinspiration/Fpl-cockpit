#!/usr/bin/env python3
"""Hoe goed voorspelt elke bron? Archief + afrekening per gameweek.

Elk uur zet dashboard.py per speler en per gameweek de voorspelling van elke
bron in data/dashboard.json (`gwbron`), plus de gecombineerde voorspelling
(`gw`). Dit script bevriest voor elke gameweek de LAATSTE stand van vóór de
deadline en legt die naast de echte punten uit /event/{gw}/live/
(scripts/state/historie.json). Zo zien we zwart op wit welke bron het best
voorspelt, en of een bron structureel te hoog of te laag zit.

Twee standen:
  python3 voorspellingen.py               werk bij met de huidige dashboard.json
  python3 voorspellingen.py --terugvullen  lees de hele git-geschiedenis van
                                           data/dashboard.json (eenmalig)

Uitvoer:
  scripts/state/voorspellingen.json   bevroren voorspellingen per gameweek
  scripts/state/bronscore.json        afrekening per bron en per gameweek

Niets wordt verzonnen: een bron die voor een speler geen getal had, telt voor
die speler niet mee. Spelers zonder minuten tellen wél mee (een voorspelling
van 4 voor een bankzitter is een echte misser), behalve als niemand iets
voorspelde.
"""
import json
import os
import subprocess
import sys
import datetime as dt

HIER = os.path.dirname(os.path.abspath(__file__))
STATE = os.path.join(HIER, "state")
ARCHIEF = os.path.join(STATE, "voorspellingen.json")
SCORE = os.path.join(STATE, "bronscore.json")
DASH = os.path.join(HIER, "..", "data", "dashboard.json")
COMBI = "gecombineerd (dashboard)"


def lees(pad, standaard):
    try:
        with open(pad, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return standaard


def bevries(d):
    """Voorspellingen voor de eerstvolgende gameweek uit één dashboard.json."""
    g = d.get("gw")
    if not g:
        return None, None
    sg = str(g)
    per = {}
    for p in d.get("db") or []:
        rij = {}
        v = (p.get("gw") or {}).get(sg)
        if v is not None:
            rij[COMBI] = round(float(v), 2)
        for bron, w in ((p.get("gwbron") or {}).get(sg) or {}).items():
            if w is not None:
                rij[bron] = round(float(w), 2)
        if rij:
            per[str(p["id"])] = rij
    klasse = {str(p["id"]): [p.get("p"), p.get("c")] for p in d.get("db") or []}
    return g, {"bevroren": d.get("gegenereerd"), "spelers": per, "klasse": klasse}


def terugvullen(archief):
    os.chdir(os.path.join(HIER, ".."))
    commits = subprocess.run(
        ["git", "log", "--reverse", "--format=%H", "--", "data/dashboard.json"],
        capture_output=True, text=True, check=True).stdout.split()
    print("  %d versies in de geschiedenis" % len(commits))
    laatste = {}
    for i, c in enumerate(commits):
        try:
            ruw = subprocess.run(["git", "show", "%s:data/dashboard.json" % c],
                                 capture_output=True, check=True).stdout
            d = json.loads(ruw)
        except (subprocess.CalledProcessError, ValueError):
            continue
        g, snap = bevries(d)
        if g:
            laatste[g] = snap
        if i % 100 == 0:
            print("  ... %d/%d" % (i, len(commits)))
    for g, snap in laatste.items():
        archief.setdefault(str(g), snap)
    return archief


def afrekenen(archief, historie):
    spelers = historie.get("spelers") or {}
    voorlopig = set(historie.get("voorlopig") or [])
    uit = {"gemaakt": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
           "bron": "voorspelling: laatste dashboard.json vóór de deadline; "
                   "uitkomst: FPL API /event/{gw}/live/",
           "per_gw": {}, "totaal": {}}
    tot = {}
    groepen = {}
    # Oude voorspellingen hebben geen metadata. Koppel uitsluitend exacte
    # tijdstippen uit de versiegeschiedenis van data/dashboard.json.
    oud = lees(os.path.join(os.path.dirname(DASH), "bronklassen.json"), {})
    for sg, snap in sorted(archief.items(), key=lambda kv: int(kv[0])):
        g = int(sg)
        if g in voorlopig or not any(sg in (spelers.get(pid) or {}) for pid in list(spelers)[:50]):
            continue
        per_bron = {}
        meta = snap.get("klasse", {})
        if not meta and snap.get("bevroren") == oud.get(sg, {}).get("bevroren"):
            meta = oud.get(sg, {}).get("klasse", {})
        groep_week = {}
        for pid, rij in snap["spelers"].items():
            echt = (spelers.get(pid) or {}).get(sg)
            if echt is None:
                continue
            pt = echt.get("pt")
            if pt is None:
                continue
            speelde = (echt.get("min") or 0) > 0
            for bron, v in rij.items():
                b = per_bron.setdefault(bron, {"n": 0, "fout": 0.0, "bias": 0.0,
                                               "ns": 0, "fouts": 0.0, "paren": []})
                positie, prijs = meta.get(pid, (None, None))
                labels = [positie] if positie in ("GKP", "DEF", "MID", "FWD") else []
                if isinstance(prijs, (int, float)) and prijs > 0:
                    labels.append("< £5m" if prijs < 5 else "£5–<7m" if prijs < 7
                                  else "£7–<9m" if prijs < 9 else "≥ £9m")
                for label in labels:
                    groep_week.setdefault((label, bron), []).append(v - pt)
                b["n"] += 1
                b["fout"] += abs(v - pt)
                b["bias"] += v - pt
                b["paren"].append((v, pt))
                if speelde:
                    b["ns"] += 1
                    b["fouts"] += abs(v - pt)
        rij_gw = {}
        for bron, b in per_bron.items():
            if b["n"] < 50:
                continue
            # trefkans top 20: hoeveel van de 20 hoogst voorspelde spelers zaten
            # bij de 20 hoogst scorende? Dat is wat telt voor transfers.
            paren = b["paren"]
            top_v = set(sorted(range(len(paren)), key=lambda i: -paren[i][0])[:20])
            top_e = set(sorted(range(len(paren)), key=lambda i: -paren[i][1])[:20])
            r = {"n": b["n"], "mae": round(b["fout"] / b["n"], 3),
                 "bias": round(b["bias"] / b["n"], 3),
                 "mae_speelde": round(b["fouts"] / b["ns"], 3) if b["ns"] else None,
                 "top20": len(top_v & top_e)}
            rij_gw[bron] = r
            for (label, naam), fouten in groep_week.items():
                if naam == bron:
                    groepen.setdefault(label, {}).setdefault(naam, []).extend(fouten)
            t = tot.setdefault(bron, {"n": 0, "fout": 0.0, "bias": 0.0, "top20": 0, "gws": 0,
                                       "ns": 0, "fouts": 0.0})
            t["n"] += b["n"]; t["fout"] += b["fout"]; t["bias"] += b["bias"]
            t["top20"] += r["top20"]; t["gws"] += 1
            t["ns"] += b["ns"]; t["fouts"] += b["fouts"]
        if rij_gw:
            uit["per_gw"][sg] = rij_gw
    for bron, t in tot.items():
        uit["totaal"][bron] = {"n": t["n"], "gws": t["gws"],
                               "mae": round(t["fout"] / t["n"], 3),
                               "bias": round(t["bias"] / t["n"], 3),
                               "mae_speelde": round(t["fouts"] / t["ns"], 3) if t["ns"] else None,
                               "top20_gem": round(t["top20"] / t["gws"], 1)}
    uit["groepen"] = {
        label: {naam: {"n": len(fouten),
                       "mae": round(sum(map(abs, fouten))/len(fouten), 3),
                       "bias": round(sum(fouten)/len(fouten), 3)}
                for naam, fouten in bronnen.items()}
        for label, bronnen in groepen.items()
    }
    return uit


def main():
    archief = lees(ARCHIEF, {})
    if "--terugvullen" in sys.argv:
        archief = terugvullen(archief)
    d = lees(DASH, None)
    if d:
        g, snap = bevries(d)
        if g:
            archief[str(g)] = snap      # tot de deadline telkens de nieuwste stand
    with open(ARCHIEF, "w", encoding="utf-8") as f:
        json.dump(archief, f, ensure_ascii=False, separators=(",", ":"))
    score = afrekenen(archief, lees(os.path.join(STATE, "historie.json"), {}))
    with open(SCORE, "w", encoding="utf-8") as f:
        json.dump(score, f, ensure_ascii=False, indent=1)
    for bron, t in sorted(score["totaal"].items(), key=lambda kv: kv[1]["mae"]):
        print("  %-26s MAE %.2f  (spelers met minuten %.2f)  bias %+.2f  top-20 %.1f  (%d GW's)"
              % (bron, t["mae"], t["mae_speelde"] or 0, t["bias"], t["top20_gem"], t["gws"]))


if __name__ == "__main__":
    main()
