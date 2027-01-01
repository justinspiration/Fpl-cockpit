#!/usr/bin/env python3
"""Meerweekse transferplanner: nu wisselen of wachten?

Leest data/dashboard.json (dat net door dashboard.py is gebouwd) en zoekt met
een geheeltallig model (ILP, pulp + HiGHS) het plan dat over de komende weken
de meeste verwachte punten oplevert. Het model weegt alles tegelijk:

- budget: bank plus verkoopwaarde (FPL-regel: je houdt de helft van een
  prijsstijging; zonder aankoopprijs rekenen we met de huidige prijs)
- vrije transfers: +1 per gameweek, maximaal 5 gespaard; elke extra kost 4 pt
- horizon: standaard 6 gameweeks, latere weken tellen minder (verval 0,9)
- opstelling: per week het beste elftal, aanvoerder dubbel, bank telt licht mee
- Justins vaste regels: geen keeperstransfers, João Pedro blijft zolang hij fit is, max 2
  keepers/verdedigers per club, max 3 spelers per club

Het vergelijkt het beste plan met "deze week niets doen" en schrijft het
puntenverschil weg. Alle cijfers komen uit dashboard.json; er wordt niets
verzonnen. Uitvoer: data/transferplan.json.

Gebruik: python3 transferplan.py [--horizon 6] [--max-transfers-per-week 2]
"""
import argparse
import datetime as dt
import json
import os
import sys

HIER = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HIER, "..", "data", "dashboard.json")
UIT = os.path.join(HIER, "..", "data", "transferplan.json")

VORM = {"GKP": (2, 1, 1), "DEF": (5, 3, 5), "MID": (5, 2, 5), "FWD": (3, 1, 3)}
VERVAL = 0.9
BANKGEWICHT = 0.1        # kans dat een bankspeler invalt, ruw
HIT = 4
VASTE_SPELERS = {"joão pedro"}      # blijven zolang ze fit of twijfelachtig zijn (Justin, 1 jan 2027)


# Zoveel moet wisselen minstens opleveren tegenover wachten.
DREMPEL = 1.0
_STATE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "state")
ADVIEZEN = os.path.join(_STATE, "adviezen.json")
HISTORIE = os.path.join(_STATE, "historie.json")


def lees(pad, standaard):
    try:
        with open(pad, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return standaard


def laad():
    with open(DATA, encoding="utf-8") as f:
        return json.load(f)


def verwacht(p, g):
    v = (p.get("gw") or {}).get(str(g))
    return float(v) if v is not None else 0.0


def los_op(d, horizon, max_per_week, verplicht_rollen=False):
    import pulp

    gw0 = d["gw"]
    gws = [g for g in d["alle_gws"] if g >= gw0][:horizon]
    squad = {p["id"]: p for p in d["squad"]}
    bank = (d.get("budget_info") or {}).get("bank_nu")
    if bank is None:
        bank = (d.get("entry") or {}).get("bank") or 0.0
    vrij0 = (d.get("entry") or {}).get("vrij") or 1

    # kandidaten: huidig team plus de beste per positie (houdt het model klein)
    db = [p for p in d["db"] if p.get("status") not in ("u", "n")]
    kand = {p["id"]: p for p in d["squad"]}
    for pos in VORM:
        rij = sorted((p for p in db if p["p"] == pos),
                     key=lambda p: -sum(verwacht(p, g) for g in gws))
        for p in rij[:40]:
            kand.setdefault(p["id"], p)
    P = list(kand)
    prijs = {i: kand[i]["c"] for i in P}
    # verkopen gaat tegen je eigen verkoopprijs: van een stijging houd je de helft
    verkoop = {i: (squad.get(i) or {}).get("verkoop", prijs[i]) for i in P}

    m = pulp.LpProblem("transferplan", pulp.LpMaximize)
    B = pulp.LpVariable.dicts
    x = B("in_team", (P, gws), cat="Binary")
    s = B("start", (P, gws), cat="Binary")
    c = B("cap", (P, gws), cat="Binary")
    ti = B("koop", (P, gws), cat="Binary")
    to = B("verkoop", (P, gws), cat="Binary")
    fv = B("vrij", gws, lowBound=0, upBound=5, cat="Integer")
    hit = B("hits", gws, lowBound=0, cat="Integer")
    geld = B("bank", gws, lowBound=0)

    doel = []
    for k, g in enumerate(gws):
        w = VERVAL ** k
        for i in P:
            e = verwacht(kand[i], g)
            doel += [w * e * s[i][g], w * e * c[i][g],
                     w * BANKGEWICHT * e * (x[i][g] - s[i][g])]
        doel.append(-HIT * w * hit[g])
    m += pulp.lpSum(doel)

    for k, g in enumerate(gws):
        vorig = None if k == 0 else gws[k - 1]
        for i in P:
            had = (1 if i in squad else 0) if vorig is None else x[i][vorig]
            m += x[i][g] == had + ti[i][g] - to[i][g]
            m += s[i][g] <= x[i][g]
            m += c[i][g] <= s[i][g]
            if kand[i]["p"] == "GKP" or (kand[i]["n"].lower() in VASTE_SPELERS and i in squad
                                         and kand[i].get("status", "a") in ("a", "d")):
                m += ti[i][g] == 0          # geen keeperstransfers, vaste spelers blijven
                m += to[i][g] == 0
        m += pulp.lpSum(c[i][g] for i in P) == 1
        m += pulp.lpSum(s[i][g] for i in P) == 11
        for pos, (n, lo, hi) in VORM.items():
            ids = [i for i in P if kand[i]["p"] == pos]
            m += pulp.lpSum(x[i][g] for i in ids) == n
            m += pulp.lpSum(s[i][g] for i in ids) >= lo
            m += pulp.lpSum(s[i][g] for i in ids) <= hi
        for club in {kand[i]["t"] for i in P}:
            ids = [i for i in P if kand[i]["t"] == club]
            m += pulp.lpSum(x[i][g] for i in ids) <= 3
            m += pulp.lpSum(x[i][g] for i in ids if kand[i]["p"] in ("GKP", "DEF")) <= 2
        # geld: bank vorige week + verkopen - aankopen
        vorige_bank = bank if vorig is None else geld[vorig]
        m += geld[g] == vorige_bank + pulp.lpSum(
            verkoop[i] * to[i][g] - prijs[i] * ti[i][g] for i in P)
        n_tr = pulp.lpSum(ti[i][g] for i in P)
        m += n_tr <= max_per_week
        # vrije transfers: fv[g] = beschikbaar in week g
        if vorig is None:
            m += fv[g] == vrij0
        else:
            # gebruikt vorige week = n_tr(vorig); +1, max 5, min 1 (lineair: bovengrens)
            n_vorig = pulp.lpSum(ti[i][vorig] for i in P)
            m += fv[g] <= fv[vorig] - n_vorig + hit[vorig] + 1
            m += fv[g] >= 1
        m += hit[g] >= n_tr - fv[g]
        if verplicht_rollen and k == 0:
            m += n_tr == 0

    try:
        oplosser = pulp.HiGHS(msg=False, timeLimit=120)
        if not oplosser.available():
            raise RuntimeError
    except Exception:
        oplosser = pulp.PULP_CBC_CMD(msg=False, timeLimit=120)
    m.solve(oplosser)
    if pulp.LpStatus[m.status] != "Optimal":
        return None

    plan = []
    for g in gws:
        # per positie gekoppeld, zodat uit[k] en in[k] echt bij elkaar horen
        volg = {pos: k for k, pos in enumerate(VORM)}
        orde = lambda ids: sorted(ids, key=lambda i: (volg[kand[i]["p"]], -kand[i]["c"]))
        erin = orde(i for i in P if ti[i][g].value() > 0.5)
        eruit = orde(i for i in P if to[i][g].value() > 0.5)
        cap = next(i for i in P if c[i][g].value() > 0.5)
        plan.append({"gw": g, "uit": [kand[i]["n"] for i in eruit], "in": [kand[i]["n"] for i in erin],
                     "uit_id": eruit, "in_id": erin,
                     "aanvoerder": kand[cap]["n"], "aanvoerder_id": cap,
                     "hits": int(round(hit[g].value() or 0)),
                     "vrij": int(round(fv[g].value() or 0)),
                     "bank": round(geld[g].value() or 0, 1)})
    return {"waarde": round(pulp.value(m.objective), 2), "plan": plan}


def zet(d, week, horizon):
    """De transfers van één week, met de cijfers waarop het advies rust."""
    alle = {p["id"]: p for p in d["db"]}
    alle.update({p["id"]: p for p in d["squad"]})
    gws = [g for g in d["alle_gws"] if g >= d["gw"]][:horizon]
    rij = lambda i: {"id": i, "n": alle[i]["n"], "t": alle[i]["t"], "p": alle[i]["p"],
                     "xp": round(sum(verwacht(alle[i], g) for g in gws), 1)}
    return [{"uit": dict(rij(u), prijs=alle[u].get("verkoop", alle[u]["c"])),
             "in": dict(rij(i), prijs=alle[i]["c"])}
            for u, i in zip(week["uit_id"], week["in_id"])]


def bewaar_advies(state, d, uit, nu):
    """Bevries per gameweek het laatste advies van vóór de deadline."""
    dl = d.get("deadline_utc")
    if dl and nu < dt.datetime.fromisoformat(dl):
        state[str(d["gw"])] = {
            "op": uit["gemaakt"], "besluit": uit["besluit"],
            "uit": [m["uit"]["id"] for m in uit["zetten"]],
            "in": [m["in"]["id"] for m in uit["zetten"]],
            "hits": uit[uit["gekozen"]]["plan"][0]["hits"],
            "aanvoerder": uit[uit["gekozen"]]["plan"][0]["aanvoerder_id"]}
    return state


def achteraf(state, historie, weken=6):
    """Wat elk advies echt opleverde: punten van wie erin kwam min wie eruit ging.

    Alleen gameweeks die gespeeld en definitief zijn tellen mee.
    """
    sp = historie.get("spelers") or {}
    klaar = set(historie.get("gws") or []) - set(historie.get("voorlopig") or [])
    pt = lambda i, g: ((sp.get(str(i)) or {}).get(str(g)) or {}).get("pt") or 0
    rijen = []
    for g, a in sorted(state.items(), key=lambda kv: int(kv[0])):
        gws = [k for k in range(int(g), int(g) + weken) if k in klaar]
        if not gws:
            continue
        rijen.append({"gw": int(g), "besluit": a["besluit"], "uit": a["uit"], "in": a["in"],
                      "weken": len(gws),
                      "punten": sum(pt(i, k) for i in a["in"] for k in gws)
                      - sum(pt(i, k) for i in a["uit"] for k in gws) - HIT * a.get("hits", 0),
                      "aanvoerder": a["aanvoerder"], "aanvoerder_punten": pt(a["aanvoerder"], int(g))})
    return rijen


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--horizon", type=int, default=6)
    ap.add_argument("--max-transfers-per-week", type=int, default=2)
    a = ap.parse_args()
    d = laad()
    beste = los_op(d, a.horizon, a.max_transfers_per_week)
    wacht = los_op(d, a.horizon, a.max_transfers_per_week, verplicht_rollen=True)
    if not beste or not wacht:
        print("[transferplan] geen oplossing gevonden", file=sys.stderr)
        sys.exit(1)
    verschil = round(beste["waarde"] - wacht["waarde"], 2)
    eerste = beste["plan"][0]
    # Eén besluit. Levert wisselen te weinig op, dan is het plan zonder transfer
    # deze week ook het plan dat overal getoond wordt.
    besluit = "wissel" if eerste["in"] and verschil >= DREMPEL else "rol"
    gekozen = "beste" if besluit == "wissel" or not eerste["in"] else "wachten"
    if besluit == "wissel":
        advies = "Wissel nu: %s eruit, %s erin (+%.1f punten t.o.v. wachten)." % (
            ", ".join(eerste["uit"]), ", ".join(eerste["in"]), verschil)
    elif eerste["in"]:
        advies = ("Bewaar je transfer: wisselen levert nu maar %.1f punt op tegenover "
                  "wachten." % verschil)
    else:
        advies = "Bewaar je transfer: nu niets doen is het beste plan."
    echt = bool((d.get("budget_info") or {}).get("prijzen_kloppen"))
    nu = dt.datetime.now(dt.timezone.utc)
    uit = {"gemaakt": nu.isoformat(timespec="seconds"), "gw": d["gw"],
           "bron": "data/dashboard.json van %s" % d.get("gegenereerd"),
           "horizon": a.horizon, "verval": VERVAL,
           "aannames": ["je echte verkoopprijzen" if echt else "verkoopprijzen niet bevestigd door FPL",
                        "geen keeperstransfers; João Pedro blijft zolang hij fit is",
                        "max 2 keepers/verdedigers per club"],
           "besluit": besluit, "gekozen": gekozen,
           "zetten": zet(d, eerste, a.horizon) if besluit == "wissel" else [],
           "advies": advies, "verschil_vs_wachten": verschil,
           "beste": beste, "wachten": wacht}
    state = bewaar_advies(lees(ADVIEZEN, {}), d, uit, nu)
    with open(ADVIEZEN, "w", encoding="utf-8") as f:
        json.dump(state, f, ensure_ascii=False, indent=1)
    uit["achteraf"] = achteraf(state, lees(HISTORIE, {}))
    with open(UIT, "w", encoding="utf-8") as f:
        json.dump(uit, f, ensure_ascii=False, indent=1)
    print(advies)
    for r in uit[gekozen]["plan"]:
        print("  GW%d: uit %s | in %s | C %s | hits %d | bank %.1f" % (
            r["gw"], r["uit"] or "-", r["in"] or "-", r["aanvoerder"], r["hits"], r["bank"]))


if __name__ == "__main__":
    main()
