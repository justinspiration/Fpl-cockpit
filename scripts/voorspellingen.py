#!/usr/bin/env python3
"""Hoe goed voorspelt ons model? Archief en afrekening per gameweek.

Elke ronde zet dashboard.py de verwachte punten in data/dashboard.json. Dit script
bewaart voor elke gameweek de laatste stand van VOOR de deadline en legt die naast de
echte punten uit de FPL-data (state/historie.json). Ernaast staan twee maatstaven van
buiten, die nooit meetellen: Onside en de verwachting van FPL zelf (ep_next).

  python3 voorspellingen.py     werk bij met de huidige dashboard.json

Uitvoer:
  state/voorspellingen.json     bevroren voorspellingen per gameweek
  state/minuten_invoer.json     wat we voor de deadline wisten (voor minuten_leren.py)
  state/bronscore.json          afrekening per bron en per gameweek

Iedereen telt mee, ook wie niet speelde: 4 punten voor een bankzitter is een echte
misser. Alleen wie volgens niemand een punt zou halen blijft eruit, anders bestaat de
score vooral uit spelers waar niemand naar kijkt. Alle bronnen worden over precies
dezelfde spelers afgerekend.
"""
import json
import os
import datetime as dt

HIER = os.path.dirname(os.path.abspath(__file__))
STATE = os.path.join(HIER, "state")
ARCHIEF = os.path.join(STATE, "voorspellingen.json")
SCORE = os.path.join(STATE, "bronscore.json")
DASH = os.path.join(HIER, "..", "data", "dashboard.json")
INVOER = os.path.join(STATE, "minuten_invoer.json")
COMBI = "gecombineerd (dashboard)"          # wat de cockpit liet zien
ONSIDE, FPL = "Onside", "FPL zelf"


def lees(pad, standaard):
    try:
        with open(pad, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return standaard


def bevries(d):
    """Voorspellingen voor de eerstvolgende gameweek uit dashboard.json. Na de deadline
    niet meer: dan is het geen voorspelling."""
    g, sg = d.get("gw"), str(d.get("gw"))
    if not g or (d.get("deadline_utc") and d["gegenereerd"] >= d["deadline_utc"]):
        return None, None
    per = {}
    for p in d.get("db") or []:
        rij = {naam: round(float(v), 2) for naam, v in
               ((COMBI, (p.get("gw") or {}).get(sg)), (ONSIDE, p.get("onside")), (FPL, p.get("epn")))
               if v is not None}
        if rij:
            per[str(p["id"])] = rij
    klasse = {str(p["id"]): [p.get("p"), p.get("c")] for p in d.get("db") or []}
    return g, {"bevroren": d.get("gegenereerd"), "eigen_model": bool(d.get("model")), "spelers": per, "klasse": klasse}


def invoer_nu(d):
    """Wat we voor de deadline over iedereen wisten, in de vorm van minuten_invoer.json."""
    uit = {}
    for p in d.get("db") or []:
        st, k = p.get("status") or "a", p.get("speelkans")
        if "niet gemeld door FPL" in (p.get("news") or ""):
            st, k = "a", 100
        uit[str(p["id"])] = [p["p"], p["c"], p.get("own") or 0, st, None if k is None else int(k), p["t"]]
    return uit


def met_maatstaven(archief, buiten):
    """Onside en FPL zelf erbij voor weken die we zelf niet met hun cijfers bewaarden."""
    for sg, per in (buiten.get("per_gw") or {}).items():
        for pid, (onside, fpl) in per.items():
            rij = ((archief.get(sg) or {}).get("spelers") or {}).get(pid)
            if rij is not None:
                for naam, v in ((ONSIDE, onside), (FPL, fpl)):
                    if v is not None:
                        rij.setdefault(naam, v)
    return archief


def afrekenen(archief, historie):
    spelers = historie.get("spelers") or {}
    voorlopig = set(historie.get("voorlopig") or [])
    uit = {"gemaakt": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
           "bron": "voorspelling: laatste dashboard.json vóór de deadline; "
                   "uitkomst: FPL API /event/{gw}/live/",
           "eigen_vanaf": min([int(g) for g, x in archief.items() if x.get("eigen_model")], default=None),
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
        tel = {}
        for rij in snap["spelers"].values():
            for bron in rij:
                tel[bron] = tel.get(bron, 0) + 1
        mee = [b for b, n in tel.items() if n >= 200]
        for pid, rij in snap["spelers"].items():
            if not mee or not all(b in rij for b in mee) or max(rij.values()) < 1:
                continue
            # Niet in de uitslagen betekent: geen minuut gespeeld, nul punten.
            echt = (spelers.get(pid) or {}).get(sg) or {}
            pt = echt.get("pt") or 0
            speelde = (echt.get("min") or 0) > 0
            for bron, v in ((b, rij[b]) for b in mee):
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
    archief, d = lees(ARCHIEF, {}), lees(DASH, None)
    g, snap = bevries(d) if d else (None, None)
    if g:
        archief[str(g)] = snap          # tot de deadline telkens de nieuwste stand
        invoer = lees(INVOER, {"per_gw": {}})
        invoer["per_gw"][str(g)] = invoer_nu(d)
        with open(INVOER, "w", encoding="utf-8") as f:
            json.dump(invoer, f, ensure_ascii=False, separators=(",", ":"))
    met_maatstaven(archief, lees(os.path.join(STATE, "onside_historie.json"), {}))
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
