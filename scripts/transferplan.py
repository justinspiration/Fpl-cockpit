#!/usr/bin/env python3
"""Het plan om de league te winnen: transfers, chips en aanvoerder in één advies.

Leest data/dashboard.json en data/simulatie.json (die dashboard.py net heeft gemaakt) en:

1. planner.py zoekt sterke plannen voor de komende acht gameweeks: het meeste punten, deze
   week niets doen, de Wildcard in een bepaalde week, en plannen die meer of minder afwijken
   van de managers boven Justin. Alles binnen de regels en zijn budget;
2. rivalen.py speelt elk plan door tot GW38 en doet hetzelfde voor de negen rivalen, vanaf het
   team dat zij nu echt hebben en met de chips die zij nog over hebben;
3. naspelen.py speelt alle wedstrijden duizenden keren na. Per plan tellen we hoe vaak Justin
   eerste wordt;
4. het plan met de grootste kans wint. Wijkt het af van het plan met de meeste punten, dan
   alleen als het verschil groter is dan het toeval van het naspelen.

Uitvoer: data/transferplan.json. Elke pagina van de cockpit toont dit ene advies. Uitleg en
toetsen: docs/REKENMODEL.md.
"""
import datetime as dt
import json
import os
import sys
import time
from multiprocessing import Pool

import bekers as B
import opta
import planner as P
import rivaal_transfers as V

HIER = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HIER, "..", "data", "dashboard.json")
SIM = os.path.join(HIER, "..", "data", "simulatie.json")
UIT = os.path.join(HIER, "..", "data", "transferplan.json")
_STATE = os.path.join(HIER, "state")
ADVIEZEN = os.path.join(_STATE, "adviezen.json")
HISTORIE = os.path.join(_STATE, "historie.json")

HIT = P.HIT
LAATSTE = 38
HORIZON = 8               # zo veel weken rekent de planner exact
VASTHOUDEN = 1.5          # zoveel punten moet een nieuw plan beter zijn dan dat van de vorige verversing
DREMPEL = 1.0             # zoveel moet wisselen minstens opleveren tegenover wachten
NASPELEN = 32000          # aantal keer dat we de rest van het seizoen naspelen
RONDES = 8                # verdeeld over zoveel rondes, elk met andere keuzes van de rivalen
KENNIS = 3.3              # een Wildcard met kennis van drie weken oud scoort 3,3 per week minder (GW7-18, 34 teams)
WINST_MIN = 0.01          # zoveel moet de kans op de top 3 minstens stijgen voor een riskanter plan
TITEL_MAX = 0.01          # zoveel mag de kans op plek 1 daarbij hoogstens dalen
PUNT_MAX = 1.0            # en zoveel punten over het seizoen: in GW7-18 leverde afwijken zelf geen punten op
GELIJK = 0.3              # minder verschil in verwachte punten tussen twee aanvoerders is geen verschil
LICHT = 0.08              # zoveel zwaarder telt een speler die geen enkele rivaal boven Justin heeft (de helft ervan)
KIJK = 4                  # verschillende manieren waarop elke rivaal het seizoen kan uitspelen
RUIS = 0.08               # zo ver wijken rivalen van onze verwachting af; dan scoren ze in GW7-18 wat ze echt scoorden
RUIS_MANAGER = 1.0        # punten per week die een manager structureel beter of slechter kan zijn
NAAM = {"wildcard": "Wildcard", "freehit": "Free Hit", "bboost": "Bench Boost", "3xc": "Triple Captain"}
# Uitkomst van het terugspelen (docs/REKENMODEL.md). Opnieuw meten als planner.py of naspelen.py verandert.
TOETS = ("We speelden GW7 tot en met GW18 terug met alleen de kennis van toen, vanaf de teams die jullie in GW6 hadden. "
         "In echte punten scoorde het plan voor jou 1,5 punt per week minder dan je eigen keuzes, en voor alle tien "
         "samen 2,7 minder. Haal je het geluk bij goals en assists eruit, dan was het voor jou 1,5 per week beter en "
         "voor alle tien samen gelijk. Twaalf weken is te kort om te bewijzen wie beter is. De voorspelde verschillen "
         "tussen twee teams klopten wel: over zes weken gemiddeld 34 punten, in het echt 33.")
SPREIDING = {"bboost": 7.0, "3xc": 8.0, "freehit": 10.0}   # hoe wisselvallig een chip uitpakt


def lees(pad, standaard):
    try:
        with open(pad, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return standaard


# ── wat we weten ────────────────────────────────────────────────────────────
def spelers_van(d, sim):
    """Alle spelers met prijs, punten per gameweek en wat het naspelen nodig heeft."""
    uit = {}
    for p in d["db"]:
        s = (sim.get("spelers") or {}).get(str(p["id"])) or {}
        uit[p["id"]] = {"n": p["n"], "t": p["t"], "p": p["p"], "c": p["c"], "status": p.get("status", "a"),
                        "gw": {int(g): float(v or 0) for g, v in (p.get("gw") or {}).items()},
                        "p90": s.get("p90"), "vol": s.get("vol"), "basis": s.get("basis"),
                        "duels": {int(g): v for g, v in (s.get("duels") or {}).items()}}
    for p in d["squad"]:
        if p["id"] in uit and p.get("verkoop") is not None:
            uit[p["id"]]["verkoop"] = p["verkoop"]
    return uit


def chips_over(gebruikt):
    """Welke chips van de tweede helft (vanaf GW20) nog over zijn. gebruikt: [(chip, gw)]."""
    weg = {c for c, g in gebruikt if g and int(g) > 19}
    return [c for c in P.CHIPS if c not in weg]


def vrije_transfers(weken):
    """weken: [(transfers, chip)] vanaf GW2. Wat iemand voor de volgende deadline over heeft."""
    v = 1
    for n, chip in weken:
        if chip not in ("wildcard", "freehit"):
            v = min(P.MAX_VRIJ, max(0, v - (n or 0)) + 1)
    return v


def managers(d, archief, spelers):
    """De tien teams zoals ze nu echt zijn: selectie, bank, vrije transfers, chips en stand.

    Speelde iemand vorige week een Free Hit, dan keert het team van de week ervoor terug."""
    weken = {int(g): w["managers"] for g, w in (archief.get("gameweeks") or {}).items()}
    lg = d.get("league") or {}
    nu = {x["team"]: x for x in lg.get("deelnemers") or []}
    gw_nu, uit = lg.get("awards_gw"), []
    for r in lg.get("rijen") or []:
        eigen = {g: next((m for m in w if m["entry"] == r["entry"]), None) for g, w in weken.items()}
        eigen = {g: m for g, m in eigen.items() if m and g < d["gw"]}
        rij = [(g, m.get("transfers"), m.get("chip")) for g, m in sorted(eigen.items()) if g > 1]
        a, x = eigen.get(max(eigen)) if eigen else None, nu.get(r["team"])
        ids, bank = ([p["id"] for p in a["picks"]], a.get("bank") or 0) if a else ([], 0)
        elf = cap = vice = None
        if x and gw_nu and gw_nu not in eigen and gw_nu < d["gw"]:
            rij.append((gw_nu, x.get("transfers"), x.get("chip")))
            op_naam = {spelers[i]["n"]: i for i in x["alle15"] if i in spelers}
            elf, cap, vice = x["xi"], op_naam.get(x["cap"]), op_naam.get(x["vice"])
            if x.get("chip") != "freehit":
                ids, bank = list(x["alle15"]), x.get("opDeBank") or 0
        elif rij and rij[-1][2] == "freehit" and max(eigen) - 1 in eigen:
            b = eigen[max(eigen) - 1]
            ids, bank = [p["id"] for p in b["picks"]], b.get("bank") or 0
        voor = eigen.get(d["gw"] - 3) or (eigen.get(min(eigen)) if eigen else None)
        ik = bool(r.get("ik"))
        if ik:
            ids, bank = [p["id"] for p in d["squad"]], _bank(d)
        vers = [i for i in ids if voor and i not in {p["id"] for p in voor["picks"]}
                and (spelers.get(i) or {}).get("status", "a") in ("a", "d")] if voor and voor.get("chip") != "freehit" else []
        uit.append({"entry": r["entry"], "vers": vers, "team": r["team"], "ik": ik, "totaal": r["totaal"], "squad": ids, "bank": bank,
                    "vrij": ((d.get("entry") or {}).get("vrij") if ik else None) or vrije_transfers([t[1:] for t in rij]),
                    "chips": chips_over([(t[2], t[0]) for t in rij if t[2]]),
                    "elf": elf, "cap": cap, "vice": vice, "chip_nu": (x or {}).get("chip")})
    return uit


def _bank(d):
    b = (d.get("budget_info") or {}).get("bank_nu")
    return float(b if b is not None else (d.get("entry") or {}).get("bank") or 0.0)


# ── wat een chip later waard is ─────────────────────────────────────────────
def latere_waarde(spelers, squad, bank, gws, loting, rng, keer=60, zeker=0.9, kompas=None):
    """Wat elke chip oplevert als je hem bewaart: {chip: (punten, gameweek)}.

    loting(rng) geeft één manier waarop de bekers kunnen lopen: [(club, van, naar)]. Per loting zoeken we voor
    elke chip de beste week, want tegen die tijd weet je welke clubs het trof. De week die we noemen is de week
    die het vaakst de beste was. Hoe de rest loopt weten we niet, daarom telt het voor 90 procent; de andere
    10 procent is wat de chip in een gewone week waard is.

    In kompas (een dict) komt op verzoek wat elke week gemiddeld oplevert en hoe vaak die week de beste was."""
    import collections
    import numpy as np
    import rivalen as R
    gws = [g for g in gws if g <= LAATSTE]
    if not gws:
        return {}
    xp = {i: s["gw"] for i, s in spelers.items()}
    t = R.tabel(spelers, xp, gws, [set(squad)])
    E, pos, team = t["E"], t["pos"], [t["nr"][i] for i in squad if i in t["nr"]]
    nr_club = {s["t"]: t["club"][t["nr"][i]] for i, s in spelers.items() if i in t["nr"]}
    bank_van = lambda e: sum(sorted((e[i] for i in team if i not in R.beste_elf(e, pos, team)[1] and pos[i] > 0), reverse=True))
    zelf = [float(bank_van(E[:, w])) for w in range(len(gws))]
    punten, weken, alles = collections.defaultdict(list), collections.defaultdict(list), collections.defaultdict(list)

    def onthoud(k, v, w):
        punten[k].append(float(v[w]))
        alles[k].append([float(x) for x in v])
        weken[k].append(gws[w])
    for n in range(keer):
        e, twee = E.copy(), {}
        lot = loting(rng)
        for club, van, naar in lot:
            if van in gws and club in nr_club:
                c = t["club"] == nr_club[club]
                w, x = gws.index(van), E[:, gws.index(van)]
                e[c, w] -= x[c]
                if naar in gws:
                    e[c, gws.index(naar)] += B.TWEEDE * x[c]
                    twee.setdefault(gws.index(naar), np.zeros(len(pos), bool))[c] = True
        e = np.maximum(e, 0)
        bb = list(zelf)
        for w, c in twee.items():
            # op de bank wat zijn team nu heeft, met twee spelers die hij op de dubbele week koopt
            per = sorted((float(x) for x in e[c & (pos > 0) & (t["koop"] <= 6.0), w]), reverse=True)
            bb[w] = max(bb[w], sum(per[4:6]) + zelf[w] * 0.5)
        tc = e[pos > 0].max(axis=0)
        samen = tc[:, None] + np.array(bb)[None, :]                # één chip per week: zoek het beste tweetal weken
        if len(gws) > 1:
            np.fill_diagonal(samen, -1)
        a, b = np.unravel_index(int(samen.argmax()), samen.shape)
        onthoud("3xc", tc, a)
        onthoud("bboost", bb, b)
        if n < 20:
            fh = [0.0] * len(gws)
            for w in {gws.index(g) for x in lot for g in x[1:] if g in gws} - {int(a), int(b)}:
                nieuw, _b = R._bouw(dict(t, E=e[:, w][:, None], gws=[gws[w]]), team, bank, 0, 1)
                fh[w] = _elf(e[:, w], pos, nieuw) - _elf(e[:, w], pos, team)
            onthoud("freehit", fh, int(np.argmax(fh)))
    if kompas is not None:
        for k, v in alles.items():
            kompas[k] = {"punten": [round(float(x), 1) for x in np.mean(v, axis=0)],
                         "zeker": [round(100 * weken[k].count(g) / len(weken[k])) if max(punten[k]) > 0 else 0 for g in gws]}
    gewoon = {"3xc": float(E[pos > 0].max()), "bboost": max(zelf), "freehit": 0.0}
    return {k: (round(zeker * float(np.mean(punten[k])) + (1 - zeker) * gewoon[k], 1),
                collections.Counter(weken[k]).most_common(1)[0][0] if max(punten[k]) > 0 else None) for k in ("3xc", "bboost", "freehit")}


def _elf(e, pos, team):
    import rivalen as R
    som, elf = R.beste_elf(e, pos, team)
    return float(som + max(e[i] for i in elf))


# ── plannen maken ───────────────────────────────────────────────────────────
def _los(a):
    naam, args, kw = a
    t = time.time()
    try:
        r = P.los(*args, **kw)
    except Exception as ex:                       # een plan dat niet lukt mag het advies niet stoppen
        print("  plan %s mislukt: %s" % (naam, str(ex)[:120]), file=sys.stderr)
        r = None
    return naam, r, time.time() - t


def _vrij(a):
    return a[2], P.vrij_team(*a)


def nadruk_op(spelers, rivalen, mijn, factor):
    """Spelers die de managers boven Justin niet hebben tellen zwaarder (of lichter)."""
    boven = [m for m in rivalen if m["totaal"] >= mijn["totaal"]] or rivalen
    return {i: 1 + factor * (0.5 - sum(i in m["squad"] for m in boven) / len(boven)) for i in spelers}


def maak_plannen(spelers, ik, gws, later, rivalen, workers=4, tijd=45):
    """Kandidaten voor de komende weken: {naam: {waarde, plan}}."""
    xp = {i: s["gw"] for i, s in spelers.items()}
    mee = {i: s for i, s in spelers.items() if s["status"] not in ("u", "n") or i in ik["squad"]}
    budget = round(ik["bank"] + sum(spelers[i].get("verkoop", spelers[i]["c"]) for i in ik["squad"]), 1)
    with Pool(workers) as pool:
        vrij = {}
        if "freehit" in ik["chips"]:
            vrij = {g: v for g, v in pool.map(_vrij, [(mee, xp, g, budget) for g in gws]) if v}
        args = (mee, xp, set(ik["squad"]), ik["bank"], ik["vrij"], gws)
        import rivalen as R
        basis = dict(niet_weg={i: R.VERS for i in ik.get("vers") or []}, chips=ik["chips"], vrijteams=vrij, later={k: v[0] for k, v in later.items()}, tijd=tijd, gat=0.001)
        licht = nadruk_op(mee, rivalen, ik, LICHT)
        taken = [("punten", args, basis), ("wachten", args, dict(basis, rollen=True)),
                 ("afwijken", args, dict(basis, nadruk=nadruk_op(mee, rivalen, ik, 0.15))),
                 ("licht", args, dict(basis, nadruk=licht)),
                 ("dekken", args, dict(basis, nadruk=nadruk_op(mee, rivalen, ik, -0.15)))]
        if "wildcard" in ik["chips"]:
            taken += [("wildcard%d" % g, args, dict(basis, vast={"wildcard": g})) for g in gws[:6]]
            taken += [("licht_wildcard%d" % g, args, dict(basis, nadruk=licht, vast={"wildcard": g})) for g in gws[2:6]]
            taken.append(("geen_wildcard", args, dict(basis, vast={"wildcard": 99})))
        uit = {}
        for naam, r, t in pool.imap_unordered(_los, taken, chunksize=1):
            if r:
                uit[naam] = dict(r, tijd=round(t, 1))
    return uit, {t[0]: t for t in taken}


def doorspelen(spelers, plan, ik, gws_alle, wildcard=None, ruis=None):
    """Vult een plan van de planner aan tot GW38 met het gewone beleid uit rivalen.py."""
    import rivalen as R
    rest = [g for g in gws_alle if g > plan[-1]["gw"]] if plan else gws_alle
    if not rest:
        return list(plan)
    xp = {i: s["gw"] for i, s in spelers.items()}
    laatste = plan[-1] if plan else None
    squad = laatste["team"] if laatste else ik["squad"]
    sp = dict(spelers)
    for r in plan:
        for i in r["in_id"]:
            sp[i] = dict(sp[i], verkoop=sp[i]["c"])
    vrij = ik["vrij"]
    if laatste:
        over = laatste["vrij"] - (0 if laatste["chip"] == "wildcard" else len(laatste["in_id"])) + laatste["hits"]
        vrij = laatste["vrij"] if laatste["chip"] in ("wildcard", "freehit") else min(P.MAX_VRIJ, max(0, over) + 1)
    t = R.tabel(sp, xp, rest, [set(squad)], ruis)
    vers = [i for r in plan[-3:] for i in r["in_id"]] if plan else ik.get("vers") or []
    return list(plan) + R.beleid(t, squad, laatste["bank"] if laatste else ik["bank"], vrij, wildcard=wildcard, vers=vers)


# ── naspelen ────────────────────────────────────────────────────────────────
def wildcardweken(spelers, ik, gws, plan, zaad=20, keer=5):
    """Wat een Wildcard per week oplevert bovenop het gekozen plan, gemiddeld over een paar kijken op de spelers.

    Eén keer doorspelen geeft grillige getallen: of een wissel net wel of net niet kan, scheelt al tien punten.
    De eigen kijk stuurt alleen de keuzes; de punten tellen we met onze gewone verwachting."""
    import numpy as np
    rng, vast = np.random.default_rng(zaad), []
    for r in plan[:HORIZON]:
        if r["chip"] == "wildcard":
            break
        vast.append(r)
    e = lambda i, g: spelers[i]["gw"].get(g, 0.0)
    som = lambda p: sum(sum(e(i, r["gw"]) for i in r["elf"]) + e(r["cap"], r["gw"]) - HIT * r["hits"] for r in p) + verse_kennis(p)
    per = []
    for n in range(keer):
        ruis = {i: float(f) for i, f in zip(sorted(spelers), np.exp(rng.normal(0, RUIS / 2, len(spelers))))} if n else None
        zonder = som(doorspelen(spelers, vast, ik, gws, ruis=ruis))
        per.append([som(doorspelen(spelers, [r for r in vast if r["gw"] < g], ik, gws, wildcard=g, ruis=ruis)) - zonder for g in gws[1:]])
    return {"punten": [round(max(0.0, float(x)), 1) for x in np.mean(per, axis=0)], "zeker": None}


def chipkompas(chips, per, gws, fx, beker, teams, keer=200, zaad=20):
    """Per chip en per week wat hij oplevert, met de lege en dubbele weken erbij.

    vast = al door FPL in het programma gezet, kans = hoe vaak die week bij ons dubbel of leeg uitvalt."""
    import numpy as np
    rng, n = np.random.default_rng(zaad), {g: [0, 0] for g in gws}
    for _ in range(keer):
        lot = B.loot(rng, beker, fx, teams, gws)
        for soort, k in ((1, 2), (0, 1)):
            for g in {x[k] for x in lot} & set(n):
                n[g][1 - soort] += 1
    aantal = lambda c, g: len((fx.get(c) or {}).get(str(g)) or [])
    vast = lambda g, test: sorted(c for c in fx if test(aantal(c, g)))
    return {"weken": [{"gw": g, "dubbel": vast(g, lambda x: x > 1), "leeg": vast(g, lambda x: x == 0),
                       "kans_dubbel": round(100 * n[g][0] / keer), "kans_leeg": round(100 * n[g][1] / keer)} for g in gws],
            "chips": {k: per[k] for k in P.CHIPS if k in chips and k in per}}


def rest_gw(d, teams, spelers, prog, n, rng, nu):
    """Wat er in de lopende gameweek nog bij kan komen: alleen duels die nog moeten beginnen."""
    import numpy as np
    lop = d.get("lopend") or {}
    xp = {int(i): v for i, v in (lop.get("xp") or {}).items()}
    begint = lambda s: [c for c in prog.get(s["t"]) or [] if c[2] and dt.datetime.fromisoformat(c[2].replace("Z", "+00:00")) > nu]
    loot, uit = {}, {}
    for m in teams:
        tot = np.zeros(n)
        for i in m["elf"] or []:
            s = spelers.get(i)
            if s and xp.get(i) and begint(s):
                if i not in loot:
                    loot[i] = np.maximum(-1, xp[i] + (rng.gamma(1.0, 3.0, n) - 3.0) * min(1.0, xp[i] / 4))
                tot += loot[i] * (1 + (i == m["cap"]) * (2 if m.get("chip_nu") == "3xc" else 1))
        uit[m["entry"]] = tot
    return uit


def vorig_plan(spelers, ik, oud, gws):
    """Het plan van de vorige verversing, opnieuw uitgerekend met de cijfers van nu. None als het niet
    meer past, bijvoorbeeld omdat Justin iets anders deed of omdat een prijs veranderde.

    Zo verspringt het advies niet bij elke verversing tussen plannen die vrijwel gelijk zijn."""
    rij = {r["gw"]: r for r in oud or []}
    if not gws or any(g not in rij for g in gws):
        return None
    xp = {i: s["gw"] for i, s in spelers.items()}
    team, bank, vrij, uit, kocht = list(ik["squad"]), ik["bank"], ik["vrij"], [], {}
    for g in gws:
        r = rij[g]
        if r["chip"] == "freehit" or any(i not in spelers for i in r["in_id"] + r["uit_id"]) \
                or not set(r["uit_id"]) <= set(team) or set(r["in_id"]) & set(team):
            return None
        for i in r["uit_id"]:
            bank += kocht.get(i, spelers[i].get("verkoop", spelers[i]["c"]))
            team.remove(i)
        for i in r["in_id"]:
            if spelers[i]["status"] in ("i", "s", "u", "n") and g == gws[0]:
                return None
            bank -= spelers[i]["c"]
            kocht[i] = spelers[i]["c"]
            team.append(i)
        bank = round(bank, 1)
        hits = 0 if r["chip"] == "wildcard" else max(0, len(r["in_id"]) - vrij)
        nieuw = {"gw": g, "chip": r["chip"], "uit_id": list(r["uit_id"]), "in_id": list(r["in_id"]), "hits": hits,
                 "vrij": vrij, "bank": bank, "team": list(team)}
        nieuw.update(P.opstelling(spelers, xp, team, g))
        uit.append(nieuw)
        if r["chip"] != "wildcard":
            vrij = min(P.MAX_VRIJ, max(0, vrij - len(r["in_id"])) + 1)
    return None if klopt(spelers, ik, uit) else uit


def chippunten(chips, plan, later, n, rng):
    """Punten van chips die nog gespeeld worden na de weken die de planner exact rekent."""
    import numpy as np
    gespeeld = {r["chip"] for r in plan if r["chip"]}
    tot = np.zeros(n)
    for k in ("bboost", "3xc", "freehit"):
        if k in chips and k not in gespeeld and k in later:
            tot += np.maximum(-2, rng.normal(later[k][0], SPREIDING[k], n))
    return tot


def rivaal_paden(a):
    """Eén rivaal, een paar keer uitgespeeld met steeds een iets andere kijk op de spelers."""
    import numpy as np
    spelers, m, gws, zaad = a
    rng = np.random.default_rng(zaad)
    paden = []
    for _ in range(KIJK):
        ruis = {i: float(f) for i, f in zip(sorted(spelers), np.exp(rng.normal(0, RUIS, len(spelers))))}
        kan = [g for g in gws if 22 <= g <= 35] or gws[:1]
        wc = int(rng.choice(kan)) if "wildcard" in m["chips"] else None
        paden.append(doorspelen(spelers, [], m, gws, wildcard=wc, ruis=ruis))
    return m["entry"], paden


def tussen(totalen, n, k):
    return [slice(j * n // k, (j + 1) * n // k) for j in range(k)]


def verse_kennis(plan):
    """Een Wildcard die je bewaart, vul je later in met nieuws dat we nu nog niet hebben: blessures, vorm,
    wie speelt. Het doorspelen kent alleen de verwachting van vandaag, dus dat voordeel tellen we apart
    mee: over drie weken, per week bewaren een derde erbij. Nooit meer, ook niet voor wie lang wacht."""
    return next((3 * KENNIS * min(3, r["gw"] - plan[0]["gw"]) / 3 for r in plan if r["chip"] == "wildcard"), 0.0)


def _ronde(args):
    """Eén ronde: elk plan tegen dezelfde rivalen in dezelfde wedstrijden."""
    d, sim, spelers, teams, plannen, later, prog, nu, n, zaad = args
    import numpy as np
    import naspelen as N
    gws = [g for g in d["alle_gws"] if g >= d["gw"]]
    ik = next(m for m in teams if m["ik"])
    rivalen = [m for m in teams if not m["ik"]]
    paden = dict(rivaal_paden((spelers, m, gws, zaad + k)) for k, m in enumerate(rivalen))
    nodig = {i for plan in list(plannen.values()) + [p for l in paden.values() for p in l]
             for r in plan for i in r["elf"] + r["bank_ids"]}
    mee = {i: spelers[i] for i in nodig if spelers.get(i) and spelers[i]["p90"]}
    fx = {c: {int(g): [{"opp": x[0], "thuis": bool(x[1]), "xg": x[2], "xga": x[3]} for x in rij] for g, rij in per.items()}
          for c, per in sim["fx"].items()}
    s = N.speel(mee, fx, gws, n, zaad)
    rng = np.random.default_rng(zaad + 1)
    extra = rest_gw(d, teams, spelers, prog, n, rng, nu)
    vorm = {m["entry"]: rng.normal(0, RUIS_MANAGER, n) * len(gws) for m in teams}      # ook Justin: het plan is geen zekerheid
    nu_gw = {m["entry"]: np.zeros(n) for m in teams}
    tot, geluk = {}, {m["entry"]: rng.integers(1 << 30) for m in teams}
    for m in rivalen:
        T = np.zeros(n)
        for deel, pad in zip(tussen(None, n, KIJK), paden[m["entry"]]):
            weken = N.weekscores(s, spelers, pad)[deel]
            T[deel], nu_gw[m["entry"]][deel] = weken.sum(axis=1) + verse_kennis(pad), weken[:, 0]
        T += chippunten(m["chips"], paden[m["entry"]][0], later, n, np.random.default_rng(geluk[m["entry"]]))
        tot[m["entry"]] = T + m["totaal"] + extra[m["entry"]] + vorm[m["entry"]]
    uit, eerste, rest = {}, {}, None
    for naam, plan in plannen.items():
        chips = [] if naam == "niets" else ik["chips"]
        weken = N.weekscores(s, spelers, plan)
        mijn = (weken.sum(axis=1) + verse_kennis(plan) + ik["totaal"] + extra[ik["entry"]] + vorm[ik["entry"]]
                + chippunten(chips, plan, later, n, np.random.default_rng(geluk[ik["entry"]])))
        alle = {**tot, ik["entry"]: mijn}
        uit[naam] = N.plekken(alle)
        eerste[naam] = tuple(uit[naam][ik["entry"]][k] for k in ("een", "drie", "punten"))
        if naam == "plan":                           # alles behalve deze gameweek, voor de meter
            nu_gw[ik["entry"]] = weken[:, 0]
            rest = np.stack([alle[m["entry"]] - nu_gw[m["entry"]] for m in teams], axis=1)
    return uit, eerste, s["controle"], rest


def reken_kansen(d, sim, spelers, teams, plannen, later, prog, nu, n=NASPELEN, zaad=20, rondes=RONDES, workers=4):
    """Kans op plek 1 en op de top 3 per plan. Wat rivalen kiezen weegt zwaarder dan het toeval binnen één ronde,
    daarom meerdere rondes met andere keuzes. `eerste` geeft per plan (plek 1, top 3, punten) in elke ronde."""
    import numpy as np
    with Pool(workers) as pool:
        r = pool.map(_ronde, [(d, sim, spelers, teams, plannen, later, prog, nu, n // rondes, zaad + 100 * k)
                              for k in range(rondes)], chunksize=1)
    uit = {naam: {e: {v: float(np.mean([x[0][naam][e][v] for x in r])) for v in r[0][0][naam][e]}
                  for e in r[0][0][naam]} for naam in plannen}
    controle = dict(r[0][2])
    if r[0][3] is not None:
        R = np.concatenate([x[3] for x in r])
        controle["rest"] = {"m": [round(float(v), 1) for v in R.mean(axis=0)],
                            "c": [[round(float(v), 1) for v in rij] for rij in np.cov(R.T)]}
    return uit, {naam: np.array([x[1][naam] for x in r]) for naam in plannen}, controle


def kies(plannen, eerste, basis="punten"):
    """Het plan met de grootste kans op de top 3. Van de basis wijken we alleen af als de winst minstens een
    procentpunt is, over de rondes heen duidelijk groter dan het toeval, en het plan hoogstens een punt
    kans op de titel en een punt in de stand kost."""
    import numpy as np
    best, winst = basis, 0.0
    for naam in plannen:
        if naam in (basis, "niets"):
            continue
        titel, v, punten = (eerste[naam] - eerste[basis]).T
        fout = float(v.std(ddof=1)) / np.sqrt(len(v))
        if v.mean() >= max(WINST_MIN, 2.5 * fout) and v.mean() > winst and titel.mean() >= -TITEL_MAX and punten.mean() >= -PUNT_MAX:
            best, winst = naam, float(v.mean())
    return best, winst


# ── voor de curve ───────────────────────────────────────────────────────────
def voor_de_curve(d, spelers, teams, plan, invoer, aantal=5):
    """Spelers die jij en bijna alle rivalen nog niet hebben, maar die voor hun prijs het meest opleveren.

    Nagerekend op GW7 tot en met GW14, veertig keuzes: de vijf beste van elke week scoorden daarna vier weken
    lang 4,5 punt per week, tegen 3,1 voor alle spelers met een vaste plek. Binnen vier weken had gemiddeld
    1,3 manager uit de league erbij de speler ook gekocht en was hij 0,2 miljoen duurder."""
    import numpy as np
    gw, ik = d["gw"], next(m for m in teams if m["ik"])
    weken = [g for g in d["alle_gws"] if gw <= g < gw + 4]
    vorig = (invoer.get("per_gw") or {}).get(str(gw - 1)) or {}
    bezit = {p["id"]: p.get("own") or 0.0 for p in d["db"]}
    rij = []
    for i, s in spelers.items():
        x = sum(s["gw"].get(g, 0.0) for g in weken) / max(1, len(weken))
        if s["p"] != "GKP" and s["status"] == "a" and x >= 2.5:
            rij.append((i, x))
    if len(rij) < 20:
        return []
    lijn = np.polyfit([spelers[i]["c"] for i, _x in rij], [x for _i, x in rij], 1)
    uit = []
    for i, x in rij:
        heeft = sum(i in m["squad"] for m in teams if not m["ik"])
        groei = bezit.get(i, 0) - (vorig.get(str(i)) or [0, 0, bezit.get(i, 0)])[2]
        if i in ik["squad"] or heeft > 2 or x < 3.5 or groei < 0:
            continue
        erin = next((r["gw"] for r in plan if i in r["in_id"] and r["chip"] not in ("wildcard", "freehit")), None)
        uit.append({"id": i, "xp": round(x, 1), "boven": round(x - float(np.polyval(lijn, spelers[i]["c"])), 2), "heeft": heeft,
                    "bezit": round(bezit.get(i, 0), 1), "groei": round(groei, 1), "erin": erin})
    return sorted(uit, key=lambda r: -r["boven"])[:aantal]


def chip_nu(spelers, ik, plan, plannen):
    """Hetzelfde plan, maar met een van je chips al in deze gameweek: {chip: plan}."""
    gw, uit = plan[0]["gw"], {}
    if plan[0]["chip"]:
        return uit
    zonder = lambda k: plan[1:] if not any(r["chip"] == k for r in plan[1:]) else None
    for k in ("3xc", "bboost"):
        if k in ik["chips"] and zonder(k) is not None:
            uit[k] = [dict(plan[0], chip=k)] + plan[1:]
    if "freehit" in ik["chips"] and zonder("freehit") is not None and not plan[0]["in_id"]:
        xp = {i: s["gw"] for i, s in spelers.items()}
        mee = {i: s for i, s in spelers.items() if s["status"] not in ("u", "n") and s["p90"]}
        geld = round(ik["bank"] + sum(spelers[i].get("verkoop", spelers[i]["c"]) for i in ik["squad"]), 1)
        v = P.vrij_team(mee, xp, gw, geld)
        if v:
            o = P.opstelling(spelers, xp, v[1], gw)
            uit["freehit"] = [dict(plan[0], chip="freehit", elf=o["elf"], bank_ids=o["bank_ids"], cap=o["cap"], vice=o["vice"])] + plan[1:]
    if "wildcard" in ik["chips"] and "wildcard%d" % gw in plannen:
        uit["wildcard"] = plannen["wildcard%d" % gw]
    return uit


# ── de meter ────────────────────────────────────────────────────────────────
def meter_data(d, sim, spelers, teams, plan, rest, kans=None, later=None):
    """Alles waarmee de pagina zelf deze gameweek kan naspelen (cockpit_meter.mjs), zodat de kansen meteen
    meebewegen met de aanvoerder, opstelling of chip die je kiest.

    Wie een rivaal de band geeft is een gok. De kans op een speler is evenredig met exp(2 x zijn verwachte
    punten). Dat past het best op 130 keuzes uit GW6 tot en met GW18: de topkeuze krijgt gemiddeld 71
    procent, in het echt kreeg die in 72 procent van de gevallen de band."""
    import numpy as np
    gw, xp = d["gw"], {i: s["gw"] for i, s in spelers.items()}
    # Wat rivalen deze week nog doen weten we niet; dat loten we (rivaal_transfers.py).
    vorige = ((lees(os.path.join(_STATE, "minuten_invoer.json"), {}) or {}).get("per_gw") or {}).get(str(gw - 1)) or {}
    K = V.kenmerken(spelers, gw, {p["id"]: p.get("own") for p in d["db"]}, {int(i): v[2] for i, v in vorige.items()})
    rng, gws = np.random.default_rng(gw), [g for g in d["alle_gws"] if g >= gw]
    riv = [m for m in teams if not m["ik"]] if later is not None else []
    gok = {m["entry"]: {"kans": V.kansen(rng, m, spelers, K), "scen": V.scenarios(rng, m, spelers, K, gws, later)} for m in riv}
    teamleden = {i for m in teams for i in m["squad"]} | set(plan[0]["elf"] + plan[0]["bank_ids"])
    teamleden |= {i for x in gok.values() for s in x["scen"] for i in s["elf"] + s["bank"]}
    wie = [i for i, s in spelers.items() if s["p90"] and (i in teamleden or s["gw"].get(gw, 0) >= 1)]
    r = lambda x, n=3: round(float(x), n)
    fx = {c: [[x[0], int(x[1]), r(x[2]), r(x[3])] for x in per.get(str(gw)) or []] for c, per in sim["fx"].items()}
    uit = {"gw": gw, "fx": fx, "rest": rest, "een": kans and r(kans[next(m["entry"] for m in teams if m["ik"])]["een"], 4), "spelers": {}, "teams": []}
    for i in wie:
        s = spelers[i]
        uit["spelers"][str(i)] = [s["t"], s["p"], [r(s["p90"][k], 4) for k in ("xg", "xa", "dc", "bo", "sv")], r(s["vol"], 1),
                                  r(s["basis"] or 0), r(s["gw"].get(gw, 0), 2),
                                  [[x[0], int(x[1]), r(x[2]), r(x[3])] for x in s["duels"].get(gw) or s["duels"].get(str(gw)) or []]]
    for m in teams:
        o = plan[0] if m["ik"] else P.opstelling(spelers, xp, m["squad"], gw)
        uit["teams"].append({"entry": m["entry"], "ik": m["ik"], "team": m["team"], "elf": o["elf"], "bank": o["bank_ids"],
                             "cap": o["cap"], "vice": o["vice"], "chips": sorted(m["chips"]), "vrij": m["vrij"], "geld": r(m["bank"], 1)})
        if m["entry"] in gok:
            inn, weg = gok[m["entry"]]["kans"]
            top = lambda x: [[i, r(k, 2)] for i, k in list(x.items())[:4] if k >= 0.05]
            uit["teams"][-1].update(erin=top(inn), eruit=top(weg), scen=gok[m["entry"]]["scen"])
        if kans:                                 # de volledige naspeling: kans op de titel, de eerste drie, en waar hij uitkomt
            k = kans[m["entry"]]
            uit["teams"][-1].update(een=r(k["een"], 4), drie=r(k["drie"]), punten=round(k["punten"]))
        if m["ik"]:                              # waar de kansen van het plan bij horen
            uit["teams"][-1].update(chip=plan[0]["chip"], hits=plan[0]["hits"])
    return uit


def lopende_meter(d, oud):
    """Na de deadline gaat het plan over de volgende week. De meter van de lopende week blijft bewaard,
    zodat de kansen tijdens de wedstrijden kunnen meelopen."""
    loopt = (d.get("lopend") or {}).get("gw")
    for m in (oud.get("meter"), oud.get("meter_live")):
        if m and m.get("rest") and m.get("gw") == loopt and loopt != d["gw"]:
            return m
    return None


# ── het advies ──────────────────────────────────────────────────────────────
def namen(spelers, ids):
    n = [spelers[i]["n"] for i in ids]
    return n[0] if len(n) == 1 else ", ".join(n[:-1]) + " en " + n[-1] if n else ""


def rijen(spelers, plan):
    """Een plan met namen erbij, zoals de pagina het leest."""
    return [{"gw": r["gw"], "chip": r["chip"], "uit": [spelers[i]["n"] for i in r["uit_id"]],
             "in": [spelers[i]["n"] for i in r["in_id"]], "uit_id": r["uit_id"], "in_id": r["in_id"],
             "aanvoerder": spelers[r["cap"]]["n"], "aanvoerder_id": r["cap"], "vice_id": r["vice"],
             "elf": r["elf"], "bank_ids": r["bank_ids"], "hits": r["hits"], "vrij": r["vrij"],
             "bank": r["bank"], "punten": round(r["punten"], 1)} for r in plan]


def zet(spelers, week, gws):
    """De transfers van één week, met de cijfers waarop het advies rust."""
    som = lambda i: round(sum(spelers[i]["gw"].get(g, 0.0) for g in gws), 1)
    rij = lambda i: {"id": i, "n": spelers[i]["n"], "t": spelers[i]["t"], "p": spelers[i]["p"], "xp": som(i)}
    return [{"uit": dict(rij(u), prijs=spelers[u].get("verkoop", spelers[u]["c"])),
             "in": dict(rij(i), prijs=spelers[i]["c"])} for u, i in zip(week["uit_id"], week["in_id"])]


def klopt(spelers, ik, plan):
    """Rekent elke week na: geld, clubs, posities, vrije transfers en chips. Geeft de fouten."""
    fout, team, bank, vrij, gehad = [], list(ik["squad"]), ik["bank"], ik["vrij"], set()
    kocht = {}
    for r in plan:
        g = r["gw"]
        if r["chip"]:
            if r["chip"] not in ik["chips"] or r["chip"] in gehad:
                fout.append("GW%d: %s is er niet meer" % (g, NAAM[r["chip"]]))
            gehad.add(r["chip"])
        for i in r["uit_id"]:
            if i not in team:
                fout.append("GW%d: %s zit niet in het team" % (g, spelers[i]["n"]))
                continue
            team.remove(i)
            bank += kocht.get(i, spelers[i].get("verkoop", spelers[i]["c"]))
        for i in r["in_id"]:
            team.append(i)
            kocht[i] = spelers[i]["c"]
            bank -= spelers[i]["c"]
        if bank < -0.05:
            fout.append("GW%d: %.1f miljoen te kort" % (g, -bank))
        per = [sum(spelers[i]["p"] == p for i in team) for p in P.VORM]
        if per != [v[0] for v in P.VORM.values()] or len(set(team)) != 15:
            fout.append("GW%d: geen geldige selectie %s" % (g, per))
        clubs = [spelers[i]["t"] for i in team]
        eigen = [spelers[i]["t"] for i in ik["squad"]]
        if any(clubs.count(c) > max(3, eigen.count(c) if not r["in_id"] else 3) for c in set(clubs)):
            fout.append("GW%d: meer dan drie spelers van een club" % g)
        if r["chip"] != "wildcard":
            if any(spelers[i]["p"] == "GKP" for i in r["in_id"]):
                fout.append("GW%d: keeperstransfer" % g)
            if len(r["in_id"]) > vrij + r["hits"]:
                fout.append("GW%d: te weinig vrije transfers" % g)
        if r["chip"] not in ("wildcard", "freehit"):
            vrij = min(P.MAX_VRIJ, max(0, vrij - len(r["in_id"])) + 1)
        veld = r.get("vrijteam") or team
        elf = [sum(spelers[i]["p"] == p for i in r["elf"]) for p in P.VORM]
        if len(set(r["elf"])) != 11 or not set(r["elf"]) <= set(veld) \
                or any(not lo <= n <= hi for n, (_t, lo, hi) in zip(elf, P.VORM.values())):
            fout.append("GW%d: geen geldige opstelling" % g)
        if r["cap"] not in r["elf"] or r["vice"] not in r["elf"] or r["cap"] == r["vice"]:
            fout.append("GW%d: aanvoerder of reserve staat niet in de basis" % g)
    return fout


def bewaar_advies(state, d, uit, nu):
    """Bevries per gameweek het laatste advies van vóór de deadline."""
    dl = d.get("deadline_utc")
    if dl and nu < dt.datetime.fromisoformat(dl):
        eerste = uit[uit["gekozen"]]["plan"][0]
        state[str(d["gw"])] = {
            "op": uit["gemaakt"], "besluit": uit["besluit"],
            "uit": [m["uit"]["id"] for m in uit["zetten"]],
            "in": [m["in"]["id"] for m in uit["zetten"]],
            "hits": eerste["hits"], "aanvoerder": eerste["aanvoerder_id"]}
        for k, v in (("chip", eerste.get("chip")), ("vice", eerste.get("vice_id")), ("elf", eerste.get("elf")),
                     ("bank", eerste.get("bank_ids")), ("pos", uit.get("pos")), ("kans", (uit.get("kans") or {}).get("een")), ("top3", (uit.get("kans") or {}).get("drie"))):
            if v is not None:
                state[str(d["gw"])][k] = v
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


def terugblik(state, historie, archief):
    """Per gespeelde gameweek: de punten van het advies naast die van Justin, en waar het verschil zat.

    Het adviesteam krijgt dezelfde behandeling als bij FPL: automatische wissels, de reserve-
    aanvoerder, de chip en strafpunten. Alleen weken waarin het hele team bewaard is."""
    sp = historie.get("spelers") or {}
    klaar = set(historie.get("gws") or []) - set(historie.get("voorlopig") or [])
    veld = lambda i, g, k: ((sp.get(str(i)) or {}).get(str(g)) or {}).get(k) or 0
    uit = []
    for g, a in sorted(state.items(), key=lambda kv: int(kv[0])):
        ik = next((m for m in ((archief.get("gameweeks") or {}).get(g) or {}).get("managers", []) if m.get("ik")), None)
        if int(g) not in klaar or not ik or not a.get("elf") or not a.get("pos"):
            continue
        g, pos, elf = int(g), a["pos"], list(a["elf"])
        if a.get("chip") == "bboost":
            elf += a["bank"]
        else:
            for weg in [i for i in elf if not veld(i, g, "min")]:
                for b in a["bank"]:
                    if b in elf or not veld(b, g, "min"):
                        continue
                    nieuw = [b if x == weg else x for x in elf]
                    tel = [sum(pos[str(i)] == p for i in nieuw) for p in P.VORM]
                    if all(lo <= n <= hi for n, (_t, lo, hi) in zip(tel, P.VORM.values())):
                        elf = nieuw
                        break
        band = a["aanvoerder"] if veld(a["aanvoerder"], g, "min") else a.get("vice")
        keer = 2 if a.get("chip") == "3xc" else 1
        zijn = {i: veld(i, g, "pt") * (1 + keer * (i == band)) for i in elf}
        mijn = {p["id"]: (p.get("pt") or 0) * 1 for p in ik["picks"] if p["basis"] or ik.get("chip") == "bboost"}
        cap = next((p["id"] for p in ik["picks"] if p.get("cap")), None)
        if cap in mijn:
            mijn[cap] *= 3 if ik.get("chip") == "3xc" else 2
        advies = sum(zijn.values()) - HIT * a.get("hits", 0)
        jij = ik["punten"] - (ik.get("straf") or 0)
        verschil = {i: zijn.get(i, 0) - mijn.get(i, 0) for i in set(zijn) | set(mijn)}
        groot = max(verschil, key=lambda i: abs(verschil[i])) if verschil else None
        uit.append({"gw": g, "advies": advies, "jij": jij, "verschil": advies - jij,
                    "door": groot if groot and verschil[groot] else None,
                    "waardoor": None if not groot or not verschil[groot] else
                    "aanvoerder" if groot in (a["aanvoerder"], cap) and a["aanvoerder"] != cap else
                    "transfer" if groot in a["in"] + a["uit"] else "opstelling"})
    return uit


def chipweken(chips, plan, later, gw):
    """Wanneer elke chip die nog over is gespeeld wordt: in het plan, of in de week die we verwachten."""
    uit = []
    for k in P.CHIPS:
        if k not in chips:
            continue
        r = next((r for r in plan if r["chip"] == k), None)
        g = r["gw"] if r else (later.get(k) or (0, None))[1]
        uit.append({"chip": k, "naam": NAAM[k], "gw": g, "vast": bool(r) and g < gw + HORIZON,
                    "waarde": None if r else (later.get(k) or (None,))[0]})
    return sorted(uit, key=lambda c: (c["gw"] is None, c["gw"] or 0))


def nu_tekst(spelers, ik, plan, later, verschil, chips, kansen=None):
    """De drie regels bovenaan: transfer, chip en aanvoerder, elk met de reden erbij.

    kansen: (zonder, met) kans op de top 3 in hele procenten, als het plan om die kans gekozen is."""
    r, g = plan[0], plan[0]["gw"]
    e = lambda i: spelers[i]["gw"].get(g, 0.0)
    pt = lambda x: ("%.1f" % x).replace(".", ",")
    if r["chip"] == "wildcard":
        tr = {"titel": "%d wissels met je Wildcard" % len(r["in_id"]),
              "tekst": "Je nieuwe team staat hieronder. Het kost je geen punten."}
    elif r["in_id"]:
        tr = {"titel": "%s eruit, %s erin" % (namen(spelers, r["uit_id"]), namen(spelers, r["in_id"])),
              "tekst": "Dat levert over de komende %d weken naar verwachting %s punten meer op dan wachten%s." % (
                  HORIZON, pt(verschil), ", na aftrek van %d strafpunten" % (4 * r["hits"]) if r["hits"] else "")}
        if kansen and verschil < DREMPEL:
            tr["tekst"] = ("In punten maakt het weinig uit, maar je wijkt hiermee af van je rivalen." if kansen[0] == kansen[1] else
                           "In punten maakt het weinig uit, maar met dit plan gaat je kans op de top 3 van %d%% naar %d%%." % kansen)
    else:
        eerst = next((x for x in plan[1:HORIZON] if x["in_id"]), None)
        tr = {"titel": "Bewaar je transfer",
              "tekst": "Geen enkele wissel levert nu genoeg op." if not eerst else
              "Wachten is beter: in GW%d heb je er %d om te gebruiken." % (eerst["gw"], eerst["vrij"])}
    if r["chip"]:
        ch = {"titel": "Speel je %s" % NAAM[r["chip"]], "tekst": "Later levert deze chip naar verwachting minder op."}
    else:
        volg = next((c for c in chips if c["gw"]), None)
        ch = {"titel": "Geen chip", "tekst": "Je houdt alles over." if not volg else
              "Je eerstvolgende is de %s, %s GW%d." % (volg["naam"], "in" if volg["vast"] else "waarschijnlijk in", volg["gw"])}
    rest = sorted((i for i in r["elf"] if i != r["cap"] and spelers[i]["p"] != "GKP"), key=lambda i: -e(i))
    tweede = rest[0]
    v = e(r["cap"]) - e(tweede)
    ca = {"titel": spelers[r["cap"]]["n"], "id": r["cap"], "vice": r["vice"],
          "tekst": "Verwacht %s punten, %s. Reserve: %s." % (
              pt(e(r["cap"])), "%s meer dan %s" % (pt(v), spelers[tweede]["n"]) if v >= GELIJK else
              "minder dan %s, maar hij geeft je meer kans op de top 3" % spelers[tweede]["n"] if v <= -GELIJK else
              "vrijwel gelijk aan %s met %s" % (spelers[tweede]["n"], pt(e(tweede))), spelers[r["vice"]]["n"])}
    return {"transfer": tr, "chip": ch, "aanvoerder": ca}


def main():
    import numpy as np
    t0 = time.time()
    d, sim = lees(DATA, None), lees(SIM, None)
    if not d or not sim or sim.get("gw") != d["gw"]:
        sys.exit("[transferplan] dashboard.json of simulatie.json ontbreekt of gaat over een andere gameweek")
    archief, verwacht = lees(os.path.join(_STATE, "league_archief.json"), {}), lees(os.path.join(_STATE, "dubbele_weken.json"), {})
    nu, gw = dt.datetime.now(dt.timezone.utc), d["gw"]
    gws = [g for g in d["alle_gws"] if g >= gw]
    kort, lang = gws[:HORIZON], gws[HORIZON:]
    sterkte = opta.laad_teams()
    spelers = B.verwacht(spelers_van(d, sim), verwacht, sim["fx"], sterkte)
    teams = managers(d, archief, spelers)
    ik = next(m for m in teams if m["ik"])
    rivalen = [m for m in teams if not m["ik"]]
    # Voor een bewaarde chip tellen alle weken na deze: pas later weten we welke clubs dubbel spelen. De loting
    # begint bij het programma zelf, niet bij de verwachting waar de kans al in zit.
    per_week = {}
    later = latere_waarde(spelers_van(d, sim), ik["squad"], ik["bank"], gws[1:],
                          lambda rng: B.loot(rng, verwacht, sim["fx"], sterkte, gws[1:]), np.random.default_rng(gw), kompas=per_week)
    bezet = {later[k][1] for k in later}
    wcs = [g for g in lang if g not in bezet and g <= LAATSTE - 3]
    door = lambda plan, wc: doorspelen(spelers, plan, ik, gws, wildcard=wc)
    som = lambda plan: sum(r["punten"] - HIT * r["hits"] for r in plan) + verse_kennis(plan)
    if "wildcard" in ik["chips"] and wcs:
        zonder = som(door([], None))
        v, g = max((som(door([], g)) - zonder, g) for g in wcs)
        later["wildcard"] = (round(max(0.0, v), 1), g)
    print("  chips later:", later)
    ruw, taken = maak_plannen(spelers, ik, kort, {k: v for k, v in later.items() if k in ik["chips"]}, rivalen)
    if "punten" not in ruw or "wachten" not in ruw:
        sys.exit("[transferplan] geen oplossing gevonden")
    print("  [%3.0fs] %d plannen: %s" % (time.time() - t0, len(ruw), {k: v["tijd"] for k, v in ruw.items()}))
    def tot_het_eind(r):
        open_ = "wildcard" in ik["chips"] and not any(x["chip"] == "wildcard" for x in r["plan"])
        return max((door(r["plan"], g) for g in (wcs if open_ and wcs else [None])), key=som)
    plannen = {naam: tot_het_eind(r) for naam, r in ruw.items()}
    plannen["stap_voor_stap"] = max((door([], g) for g in ((gws[:6] + wcs) if "wildcard" in ik["chips"] else [None])), key=som)
    oud = vorig_plan(spelers, ik, ((lees(UIT, {}) or {}).get("beste") or {}).get("plan"), kort)
    if oud:
        open_ = "wildcard" in ik["chips"] and not any(x["chip"] == "wildcard" for x in oud)
        plannen["vorig"] = max((door(oud, g) for g in (wcs if open_ and wcs else [None])), key=som)
    prog = (lees(os.path.join(_STATE, "verwacht.json"), {}).get(str((d.get("lopend") or {}).get("gw"))) or {}).get("prog") or {}
    reken = lambda pl, zaad=20: reken_kansen(d, sim, spelers, teams, pl, later, prog, nu, zaad=zaad)
    kans, eerste, ijk = reken(plannen)
    # Nu wisselen moet genoeg opleveren; anders is het plan zonder transfer deze week de basis.
    verschil = round(ruw["punten"]["waarde"] - ruw["wachten"]["waarde"], 2)
    basis = "punten" if verschil >= DREMPEL or plannen["punten"][0]["chip"] else "wachten"
    chipwaarde = lambda pl: sum(later[k][0] for k in later if k in ik["chips"] and k not in {r["chip"] for r in pl[:HORIZON]})
    acht = lambda pl: som(pl[:HORIZON]) + chipwaarde(pl)
    if oud and acht(plannen["vorig"]) >= acht(plannen[basis]) - VASTHOUDEN:
        basis = "vorig"
    naam, winst = kies(plannen, eerste, basis)
    # Nu wisselen kan niet meer terug. Is hetzelfde plan zonder transfer deze week net zo goed, dan wachten we.
    if naam in taken and naam != basis and plannen[naam][0]["in_id"] and plannen[naam][0]["chip"] != "wildcard":
        straks, (_n, args, kw) = naam + "_later", taken[naam]
        _n, r, _t = _los((straks, args, dict(kw, rollen=True)))
        if r:
            plannen[straks] = tot_het_eind(r)
            k, e, _c = reken({straks: plannen[straks]})
            kans.update(k)
            eerste.update(e)
            if kies({naam: 1}, eerste, straks)[0] == straks:
                naam = straks
    elif naam != basis and plannen[naam][0]["in_id"] and naam != "vorig":
        # wildcard nu, of stap voor stap: de versie die wacht staat al in de lijst
        straks = "wildcard%d" % kort[1] if plannen[naam][0]["chip"] == "wildcard" and len(kort) > 1 else "wachten"
        if straks in plannen and not plannen[straks][0]["in_id"] and kies({naam: 1}, eerste, straks)[0] == straks:
            naam = straks
    if oud and naam not in ("vorig", basis) and kies({"vorig": 1}, eerste, basis)[0] == "vorig" \
            and kies({naam: 1}, eerste, "vorig")[0] == "vorig":
        naam = "vorig"                                # het nieuwe plan is niet duidelijk beter: blijf erbij
    for k in sorted(kans, key=lambda k: -kans[k][ik["entry"]]["drie"]):
        x = kans[k][ik["entry"]]
        print("  %-14s plek 1 %4.1f%%  top 3 %4.1f%%  punten %.0f%s" % (k, 100 * x["een"], 100 * x["drie"], x["punten"], "  <" if k == naam else ""))
    # Uit elf plannen wint er altijd wel een door geluk. Een riskanter plan moet het daarom nog eens waarmaken
    # in acht nieuwe rondes. De aanvoerders in de buurt van de beste krijgen daar ook een eigen naspeling.
    e0 = lambda i: spelers[i]["gw"].get(gw, 0.0)
    for naam in dict.fromkeys((naam, basis)):
        plan = plannen[naam]
        keus = {"plan": plan, "basis": plannen[basis], "wachten": plannen["wachten"], "niets": niets(spelers, ik, gws)}
        for i in plan[0]["elf"]:
            if i != plan[0]["cap"] and spelers[i]["p"] != "GKP" and e0(i) >= 0.8 * e0(plan[0]["cap"]):
                keus["c%d" % i] = [dict(plan[0], cap=i, vice=plan[0]["cap"], punten=plan[0]["punten"] - e0(plan[0]["cap"]) + e0(i))] + plan[1:]
        keus.update({"nu_" + k: v for k, v in chip_nu(spelers, ik, plan, plannen).items()})
        kans2, eerste2, ijk2 = reken(keus, 10020)
        if naam == basis or kies({"plan": 1}, eerste2, "basis")[0] == "plan":
            break
        print("  %s hield geen stand in nieuwe rondes: %.1f%% tegen %.1f%%" % (naam, 100 * eerste2["plan"][:, 1].mean(), 100 * eerste2["basis"][:, 1].mean()))
    band, _w = kies({k: v for k, v in keus.items() if k[0] == "c"}, eerste2, "plan")
    plan = keus[band]
    fouten = klopt(spelers, ik, plan)
    if fouten:
        sys.exit("[transferplan] het plan klopt niet: " + "; ".join(fouten))
    hier, r0 = kans2[band], plan[0]
    if "wildcard" in ik["chips"]:
        per_week["wildcard"] = wildcardweken(spelers, ik, gws, plan)
    chips = chipweken(ik["chips"], plan, later, gw)
    for c in chips:                                  # wat als je hem nu al speelt?
        x = kans2.get("nu_" + c["chip"])
        if x:
            basis_, x = kans2["plan"][ik["entry"]], x[ik["entry"]]
            c["nu"] = {"een": round(100 * x["een"], 1), "plan": round(100 * basis_["een"], 1),
                       "drie": round(100 * x["drie"], 1), "plan_drie": round(100 * basis_["drie"], 1), "punten": round(x["punten"] - basis_["punten"], 1)}
        c["rivalen"] = sum(c["chip"] in m["chips"] for m in rivalen)
    if naam != "wachten" and r0["in_id"]:
        verschil = round(ruw[naam]["waarde"] - ruw["wachten"]["waarde"], 2) if naam in ruw and not naam.startswith(("afwijken", "licht", "dekken")) else \
            round(acht(plan) - acht(plannen["wachten"]), 2)
    teksten = nu_tekst(spelers, ik, plan, later, verschil, chips,
                      None if naam == basis else tuple(round(100 * kans2[k][ik["entry"]]["drie"]) for k in ("basis", band)))
    besluit = "wissel" if r0["in_id"] else "rol"
    if r0["chip"] == "wildcard":
        advies = "Speel je Wildcard: %d wissels." % len(r0["in_id"])
    elif r0["in_id"]:
        advies = "Wissel nu: %s eruit, %s erin." % (namen(spelers, r0["uit_id"]), namen(spelers, r0["in_id"]))
    else:
        advies = "Bewaar je transfer."
    pct = lambda x: round(100 * x)
    alle = sorted(({"entry": m["entry"], "team": m["team"], "ik": m["ik"], "een": pct(hier[m["entry"]]["een"]),
                    "drie": pct(hier[m["entry"]]["drie"]), "punten": round(hier[m["entry"]]["punten"])} for m in teams),
                  key=lambda x: -hier[x["entry"]]["een"])
    uit = {"gemaakt": nu.isoformat(timespec="seconds"), "gw": gw, "bron": "data/dashboard.json van %s" % d.get("gegenereerd"),
           "horizon": HORIZON, "verval": P.VERVAL,
           "aannames": ["je echte verkoopprijzen" if (d.get("budget_info") or {}).get("prijzen_kloppen") else "verkoopprijzen niet bevestigd door FPL",
                        "geen keeperstransfers, behalve met een Wildcard of Free Hit", "max 2 keepers/verdedigers per club"],
           "besluit": besluit, "gekozen": "beste" if besluit == "wissel" else "wachten",
           "zetten": zet(spelers, r0, kort[:6]), "advies": advies, "verschil_vs_wachten": verschil if besluit == "wissel" else 0.0,
           "pos": {str(i): spelers[i]["p"] for i in r0["elf"] + r0["bank_ids"]},
           "nu": teksten, "chips": chips, "strategie": naam, "toets": TOETS,
           "kompas": chipkompas(ik["chips"], per_week, gws[1:], sim["fx"], verwacht, sterkte),
           "curve": voor_de_curve(d, spelers, teams, plan[:HORIZON], lees(os.path.join(_STATE, "minuten_invoer.json"), {})),
           "meter": meter_data(d, sim, spelers, teams, plan, ijk2.get("rest"), hier, later),
           "kans": {"een": pct(hier[ik["entry"]]["een"]), "drie": pct(hier[ik["entry"]]["drie"]),
                    "plek": round(hier[ik["entry"]]["plek"], 1), "niets": pct(kans2["niets"][ik["entry"]]["een"]), "niets_drie": pct(kans2["niets"][ik["entry"]]["drie"]),
                    "punten": round(hier[ik["entry"]]["punten"]), "punten_niets": round(kans2["niets"][ik["entry"]]["punten"]),
                    "alle": alle, "keren": NASPELEN, "ijk": ijk},
           "aanvoerders": sorted(({"id": x[0]["cap"], "n": spelers[x[0]["cap"]]["n"], "xp": round(e0(x[0]["cap"]), 1),
                                   "een": round(100 * kans2[k][ik["entry"]]["een"], 1), "drie": round(100 * kans2[k][ik["entry"]]["drie"], 1)}
                                  for k, x in keus.items() if k == "plan" or k[0] == "c"), key=lambda x: -x["xp"]),
           "varianten": [{"naam": k, "een": round(100 * v[ik["entry"]]["een"], 1), "drie": round(100 * v[ik["entry"]]["drie"], 1), "punten": round(v[ik["entry"]]["punten"])}
                         for k, v in kans.items()],
           "dubbel": dict({k: verwacht.get(k) for k in ("dubbel", "leeg", "bevestigd", "gezien_op", "bronnen", "finale_gw")},
                          finale={c: pct(k) for c, k in B.finale(verwacht, sterkte).items()}),
           "beste": {"waarde": ruw.get(naam, ruw["punten"])["waarde"], "plan": rijen(spelers, plan)},
           "wachten": {"waarde": ruw["wachten"]["waarde"], "plan": rijen(spelers, plan if besluit == "rol" else plannen["wachten"])}}
    uit["meter_live"] = lopende_meter(d, lees(UIT, {}) or {})
    state = bewaar_advies(lees(ADVIEZEN, {}), d, uit, nu)
    with open(ADVIEZEN, "w", encoding="utf-8") as f:
        json.dump(state, f, ensure_ascii=False, indent=1)
    uit["achteraf"] = achteraf(state, lees(HISTORIE, {}))
    uit["opgeleverd"] = terugblik(state, lees(HISTORIE, {}), archief)
    with open(UIT, "w", encoding="utf-8") as f:
        json.dump(uit, f, ensure_ascii=False, indent=1)
    print("  [%3.0fs] %s Kans op de top 3: %d%% (niets doen %d%%), op plek 1: %d%%" % (time.time() - t0, advies, uit["kans"]["drie"], uit["kans"]["niets_drie"], uit["kans"]["een"]))
    for r in uit["beste"]["plan"][:HORIZON]:
        print("  GW%d: uit %s | in %s | %s | C %s | hits %d | bank %.1f | vrij %d" % (
            r["gw"], r["uit"] or "-", r["in"] or "-", r["chip"] or "geen chip", r["aanvoerder"], r["hits"], r["bank"], r["vrij"]))


def niets(spelers, ik, gws):
    """Geen transfers en geen chips meer: alleen elke week de beste elf."""
    import rivalen as R
    t = R.tabel(spelers, {i: s["gw"] for i, s in spelers.items()}, gws, [set(ik["squad"])])
    return R.beleid(t, ik["squad"], ik["bank"], ik["vrij"], drempel=1e9)


if __name__ == "__main__":
    main()
