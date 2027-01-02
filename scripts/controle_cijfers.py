#!/usr/bin/env python3
"""Controle voor publicatie: klopt wat het cockpit gaat tonen?

Draait na de laatste bouw. Een FOUT betekent dat er iets onmogelijks in staat;
dan blijft het vorige cockpit online (zie ververs.yml). Een let-op is alleen
een regel in het logboek. De awards staan hier los van en gaan gewoon door.
"""
import json
import math
import os
import sys

HIER = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HIER, "..", "data", "dashboard.json")
VASTE_SPELERS = set()


def fpl_bezig(d):
    """Gaf FPL je team niet vrij? Dat gebeurt tijdens hun update na elke deadline.

    Zonder die gegevens kent het advies je vrije transfers en bank niet en rekent het
    met een gok. Dan is het vorige cockpit beter dan dit.
    """
    return bool(d.get("squad")) and not d.get("entry")


def controleer(d):
    """Geeft (fouten, let_op)."""
    fout, let_op = [], []
    g = str(d["gw"])
    db = {p["id"]: p for p in d["db"]}
    squad = d.get("squad") or []
    mijn = {p["id"]: p for p in squad}
    speelt = {t["team"] for t in d.get("ticker") or [] if (t.get("cellen") or {}).get(g)}

    # 1. verwachte punten moeten getallen zijn die kunnen
    raar = [p["n"] for p in db.values() for v in (p.get("gw") or {}).values()
            if v is not None and (not isinstance(v, (int, float)) or not math.isfinite(v) or v < -2 or v > 25)]
    if raar:
        fout.append("onmogelijke verwachte punten bij %s" % ", ".join(sorted(set(raar))[:8]))

    # 2. fitte vaste spelers op nul: zo zagen de oude blessurelijsten eruit
    gespeeld = max([p.get("min") or 0 for p in db.values()] or [0])
    nul = [p for p in db.values() if p.get("status") == "a" and p.get("t") in speelt
           and gespeeld >= 360 and (p.get("min") or 0) >= 0.6 * gespeeld
           and ((p.get("gw") or {}).get(g) or 0) < 0.05]
    if nul:
        namen = ", ".join(p["n"] for p in nul[:8])
        zwaar = len(nul) > 3 or any(p["id"] in mijn or (p.get("own") or 0) >= 5 for p in nul)
        (fout if zwaar else let_op).append("fitte basisspelers op 0 punten: " + namen)

    # fit volgens FPL, maar wij zeggen dat hij niet speelt
    tegen = [p for p in db.values() if p.get("status") == "a" and p.get("speelkans") == 0
             and (p.get("min") or 0) >= 0.3 * gespeeld > 0]
    if tegen:
        (fout if len(tegen) > 3 or any(p["id"] in mijn for p in tegen) else let_op).append(
            "fit, maar met 0%% speelkans: %s" % ", ".join(p["n"] for p in tegen[:8]))

    # 3. omgekeerd: wie er niet bij is, krijgt die week geen punten
    weg = [p["n"] for p in db.values() if p.get("status") in ("i", "s", "u", "n")
           and ((p.get("gw") or {}).get(g) or 0) > 0]
    if weg:
        fout.append("niet beschikbaar maar toch punten: " + ", ".join(weg[:8]))

    # 4. je team is compleet
    if squad:
        per = {}
        for p in squad:
            per[p["p"]] = per.get(p["p"], 0) + 1
        if len(mijn) != 15 or per != {"GKP": 2, "DEF": 5, "MID": 5, "FWD": 3}:
            fout.append("je team telt %d spelers (%s)" % (len(mijn), per))

    # 5. verkoopprijzen
    b = d.get("budget_info") or {}
    if squad and not b.get("prijzen_kloppen"):
        let_op.append("verkoopprijzen niet bevestigd: bank uit transfers %s, FPL %s"
                      % (b.get("bank_som"), b.get("bank")))
    if any(p.get("verkoop") is not None and p["verkoop"] > p["c"] + 0.001 for p in squad):
        fout.append("een verkoopprijs ligt boven de huidige prijs")

    # 6. het transferadvies volgt de regels en gaat over deze gameweek
    tp = d.get("transferplan") or {}
    if tp.get("gw") != d["gw"]:
        let_op.append("transferadvies is niet van deze gameweek en wordt niet getoond")
    elif squad and tp.get("zetten"):
        bank = b.get("bank_nu", b.get("bank")) or 0
        na = dict(mijn)
        for z in tp["zetten"]:
            u, i = z["uit"]["id"], z["in"]["id"]
            if u not in na or i in na or i not in db:
                fout.append("advies klopt niet met je team: %s eruit, %s erin" % (z["uit"]["n"], z["in"]["n"]))
                continue
            if na[u]["p"] == "GKP" or (na[u]["n"].lower() in VASTE_SPELERS and (db.get(u) or {}).get("status", "a") in ("a", "d")):
                fout.append("advies verkoopt een vaste speler: " + na[u]["n"])
            if na[u]["p"] != db[i]["p"]:
                fout.append("advies ruilt verschillende posities: %s, %s" % (na[u]["n"], db[i]["n"]))
            if db[i].get("status") in ("i", "s", "u", "n"):
                fout.append("advies haalt iemand die niet kan spelen: " + db[i]["n"])
            bank += na[u].get("verkoop", na[u]["c"]) - db[i]["c"]
            del na[u]
            na[i] = db[i]
        if bank < -0.001:
            fout.append("advies kost £%.1fm meer dan je hebt" % -bank)
        for club in {p["t"] for p in na.values()}:
            ploeg = [p for p in na.values() if p["t"] == club]
            if len(ploeg) > 3:
                fout.append("advies geeft meer dan 3 spelers van " + club)
    # 7. het plan spreekt zichzelf nergens tegen: zelfde transfer, chip en aanvoerder op elke pagina
    if squad and tp.get("gw") == d["gw"] and tp.get("nu"):
        r, gekozen = tp["beste"]["plan"][0], tp[tp["gekozen"]]["plan"][0]
        if (r["uit_id"], r["in_id"], r["aanvoerder_id"], r["chip"]) != \
                (gekozen["uit_id"], gekozen["in_id"], gekozen["aanvoerder_id"], gekozen["chip"]):
            fout.append("het plan en het advies van deze week verschillen")
        if [(z["uit"]["id"], z["in"]["id"]) for z in tp["zetten"]] != list(zip(r["uit_id"], r["in_id"])):
            fout.append("de transfers in het advies zijn niet die van het plan")
        if tp["nu"]["aanvoerder"]["id"] != r["aanvoerder_id"]:
            fout.append("twee verschillende aanvoerders in het advies")
        if r["aanvoerder_id"] not in r["elf"] or (db.get(r["aanvoerder_id"]) or {}).get("status") in ("i", "s", "u", "n"):
            fout.append("het plan kiest een aanvoerder die niet kan spelen")
        gehad = {c["naam"] for c in d.get("chips_gebruikt") or [] if (c.get("gw") or 0) > 19}
        chips = [x["chip"] for x in tp["beste"]["plan"] if x.get("chip")]
        if len(chips) != len(set(chips)) or gehad & set(chips):
            fout.append("het plan speelt een chip die er niet meer is")
        kans = [x["een"] for x in tp["kans"]["alle"]]
        if len(kans) != len((d.get("league") or {}).get("rijen") or []) or not 95 <= sum(kans) <= 105:
            fout.append("de kansen op plek 1 tellen niet op tot 100%")
    return fout, let_op


def main():
    with open(sys.argv[1] if len(sys.argv) > 1 else DATA, encoding="utf-8") as f:
        d = json.load(f)
    fout, let_op = controleer(d)
    for x in let_op:
        print("::warning::cijfers, let op: " + x)
    for x in fout:
        print("::error::cijfers, FOUT: " + x)
    print("Controle cijfers: %d fouten, %d keer let op" % (len(fout), len(let_op)))
    if not fout and fpl_bezig(d):
        print("::warning::FPL gaf je team niet vrij (update na de deadline): het vorige cockpit blijft staan")
        sys.exit(3)
    sys.exit(1 if fout else 0)


if __name__ == "__main__":
    main()
