#!/usr/bin/env python3
"""De FPL-Arena: een duelcompetitie naast de gewone stand.

Hoe het werkt
-------------
Elke gameweek speelt elke manager één duel tegen een andere manager uit de
league. Zijn echte weekscore (punten min strafpunten) is zijn score in dat
duel. Winst is 3 punten, gelijk 1, verlies 0.

Het schema is een round-robin: met tien managers heeft na negen rondes
iedereen iedereen één keer gehad. Daarna begint een nieuwe cyclus met een
andere, maar vaste volgorde. Vast betekent: wie dit script vandaag of over
een maand draait, krijgt hetzelfde schema. De volgorde hangt alleen af van
het cyclusnummer en de entry-id's, nooit van het toeval of van de klok.

De Arena begint in GW16 (START_GW, besluit van Justin, 17 dec 2026): de
stand start op nul en het schema begint daar met ronde 1. Eerdere weken
tellen niet mee en krijgen geen duels.

Bij een stand gelijk op punten beslist eerst het doelsaldo (punten voor min
punten tegen), dan de punten voor, dan het onderlinge resultaat en als
laatste de teamnaam, zodat de volgorde nooit willekeurig wisselt.

Alles komt uit state/league_archief.json. Niets wordt geschat.
"""
import hashlib, json, os, sys, time
from collections import defaultdict

HIER = os.path.dirname(os.path.abspath(__file__))
STATE = os.path.join(HIER, "state")
ARCHIEF = os.path.join(STATE, "league_archief.json")
PAD = os.path.join(STATE, "arena.json")

WINST, GELIJK, VERLIES = 3, 1, 0
REEKS_VANAF = 3          # een reeks krijgt pas een label vanaf drie op rij
VORM_LENGTE = 5          # de blokjes achter elke naam in de tabel
START_GW = 16            # eerste speelronde van de Arena; daarvoor telt niets


# ── schema ──────────────────────────────────────────────────────────────────

def volgorde(entries, cyclus):
    """Vaste volgorde voor één cyclus: sorteren op een hash van cyclus en entry.

    Elke cyclus krijgt zo een andere volgorde, en dus andere tegenstanders per
    ronde, terwijl de uitkomst voor iedereen en altijd hetzelfde is.
    """
    def sleutel(e):
        return hashlib.sha256(("arena:%d:%s" % (cyclus, e)).encode()).hexdigest()
    return sorted((str(e) for e in entries), key=sleutel)


def rondes(entries, cyclus=0):
    """Round-robin volgens de cirkelmethode.

    Geeft een lijst rondes; elke ronde is een lijst paren (a, b). Bij een
    oneven aantal managers is er per ronde één vrij: die staat als (a, None).
    """
    rij = volgorde(entries, cyclus)
    if len(rij) < 2:
        return []
    if len(rij) % 2:
        rij.append(None)
    n = len(rij)
    uit = []
    for _ in range(n - 1):
        paren = []
        for i in range(n // 2):
            a, b = rij[i], rij[n - 1 - i]
            if a is None:
                a, b = b, None
            paren.append((a, b))
        uit.append(paren)
        rij = [rij[0], rij[-1]] + rij[1:-1]   # de eerste blijft staan, de rest draait
    return uit


def paren_voor(gw, entries, start=1):
    """De duels van gameweek `gw` (1-based). Ronde 1 valt op gameweek `start`."""
    per = rondes(entries, 0)
    if not per:
        return []
    lengte = len(per)
    if gw < start:
        return []
    cyclus, ronde = divmod(gw - start, lengte)
    return rondes(entries, cyclus)[ronde]


# ── scores ──────────────────────────────────────────────────────────────────

def score(m):
    """Duelscore: de weekscore min strafpunten voor extra transfers."""
    return (m.get("punten") or 0) - (m.get("straf") or 0)


def bijdragen(m):
    """Wat elke speler deze week aan de score van deze manager bijdroeg.

    Basisspelers tellen, invallers die erin kwamen ook, wie eruit ging niet.
    De aanvoerder telt dubbel (Triple Captain driedubbel), en met Bench Boost
    telt de hele selectie.
    """
    chip = m.get("chip")
    uit = set(m.get("autosub_uit") or [])
    erin = set(m.get("autosub_in") or [])
    b = {}
    for p in m.get("picks") or []:
        speelt = chip == "bboost" or (p.get("basis") and p["id"] not in uit) or p["id"] in erin
        if not speelt:
            continue
        keer = (3 if chip == "3xc" else 2) if p.get("cap") else 1
        b[p["id"]] = ((p.get("pt") or 0) * keer, p)
    return b


def verschilmaker(winnaar, verliezer):
    """De speler die het duel het meest naar de winnaar trok.

    Per speler: wat hij de winnaar opleverde min wat hij de verliezer
    opleverde. Een speler die beiden hadden telt dus alleen voor zover de
    winnaar meer aan hem had, bijvoorbeeld als aanvoerder.
    """
    bw, bv = bijdragen(winnaar), bijdragen(verliezer)
    beste = None
    for pid, (pt, p) in bw.items():
        verschil = pt - bv.get(pid, (0, None))[0]
        if verschil > 0 and (beste is None or verschil > beste[0]):
            beste = (verschil, p, pt)
    if not beste:
        return None
    verschil, p, pt = beste
    return {"id": p["id"], "n": p.get("n"), "t": p.get("t"), "pt": pt,
            "verschil": verschil, "cap": bool(p.get("cap"))}


# ── competitie ──────────────────────────────────────────────────────────────

def _leeg():
    return {"gespeeld": 0, "w": 0, "g": 0, "v": 0, "voor": 0, "tegen": 0, "punten": 0, "uitslagen": []}


def _volgorde_tabel(rijen, onderling):
    """Sorteer op punten, saldo, punten voor, onderling, naam."""
    def basis(r):
        return (-r["punten"], -(r["voor"] - r["tegen"]), -r["voor"])
    rijen = sorted(rijen, key=lambda r: basis(r) + (r["team"].lower(),))
    # onderling alleen binnen groepen die op de eerste drie criteria gelijk staan
    uit, i = [], 0
    while i < len(rijen):
        j = i
        while j + 1 < len(rijen) and basis(rijen[j + 1]) == basis(rijen[i]):
            j += 1
        groep = rijen[i:j + 1]
        if len(groep) > 1:
            ids = {r["entry"] for r in groep}
            def h2h(r):
                tot = 0
                for t, u in onderling.get(r["entry"], {}).items():
                    if t in ids:
                        tot += u["w"] * WINST + u["g"] * GELIJK
                return -tot
            groep.sort(key=lambda r: (h2h(r), r["team"].lower()))
        uit.extend(groep)
        i = j + 1
    return uit


def bereken(archief, start=1):
    """Rekent de Arena door vanaf gameweek `start`. Geeft het blok voor state/arena.json."""
    gws = archief.get("gameweeks") or {}
    nummers = sorted(int(g) for g, b in gws.items() if (b.get("managers") or []))
    namen, mensen = {}, {}
    for g in nummers:
        for m in gws[str(g)]["managers"]:
            namen[str(m["entry"])] = m.get("team") or str(m["entry"])
            mensen[str(m["entry"])] = m.get("manager") or ""
    entries = sorted(namen, key=int)
    if len(entries) < 2:
        return {"entries": entries, "tabel": [], "duels": {}, "start_gw": start}

    stand = {e: _leeg() for e in entries}
    onderling = {e: defaultdict(lambda: {"w": 0, "g": 0, "v": 0, "voor": 0, "tegen": 0}) for e in entries}
    duels, plekken = {}, {}
    laatste_klaar = 0

    for g in (g for g in nummers if g >= start):
        blok = gws[str(g)]
        voorlopig = bool(blok.get("voorlopig"))
        per = {str(m["entry"]): m for m in blok["managers"]}
        lijst = []
        for a, b in paren_voor(g, entries, start):
            if b is None or a not in per or b not in per:
                # vrij, of een van beiden heeft deze week (nog) geen team: geen duel
                lijst.append({"a": a, "b": b, "gespeeld": False})
                continue
            sa, sb = score(per[a]), score(per[b])
            d = {"a": a, "b": b, "sa": sa, "sb": sb, "gespeeld": True, "voorlopig": voorlopig}
            if sa != sb:
                w, v = (a, b) if sa > sb else (b, a)
                d["winnaar"] = w
                d["verschilmaker"] = verschilmaker(per[w], per[v])
            lijst.append(d)
            if voorlopig:
                continue                       # een lopende week telt nog niet mee
            for x, y, sx, sy in ((a, b, sa, sb), (b, a, sb, sa)):
                r, o = stand[x], onderling[x][y]
                r["gespeeld"] += 1
                r["voor"] += sx
                r["tegen"] += sy
                o["voor"] += sx
                o["tegen"] += sy
                if sx > sy:
                    r["w"] += 1; o["w"] += 1; r["punten"] += WINST; u = "W"
                elif sx == sy:
                    r["g"] += 1; o["g"] += 1; r["punten"] += GELIJK; u = "G"
                else:
                    r["v"] += 1; o["v"] += 1; u = "V"
                r["uitslagen"].append({"gw": g, "u": u, "tegen": y, "voor": sx, "tegenscore": sy})
        duels[str(g)] = lijst
        if not voorlopig:
            laatste_klaar = g
            rij = _volgorde_tabel([dict(stand[e], entry=e, team=namen[e]) for e in entries], onderling)
            plekken[g] = {r["entry"]: i + 1 for i, r in enumerate(rij)}

    tabel = _volgorde_tabel([dict(stand[e], entry=e, team=namen[e]) for e in entries], onderling)
    vorige = plekken.get(max((g for g in plekken if g < laatste_klaar), default=0), {})
    for i, r in enumerate(tabel):
        r["manager"] = mensen.get(r["entry"], "")
        r["plek"] = i + 1
        r["plek_vorige"] = vorige.get(r["entry"])
        r["saldo"] = r["voor"] - r["tegen"]
        r["vorm"] = [u["u"] for u in r["uitslagen"][-VORM_LENGTE:]]
        r["reeks"] = reeks(r["uitslagen"])
        del r["uitslagen"]

    volgende_gw = (max(nummers) + 1) if not any(gws[str(g)].get("voorlopig") for g in nummers) else max(nummers)
    if laatste_klaar and volgende_gw == laatste_klaar:
        volgende_gw += 1
    volgende_gw = max(volgende_gw, start)
    volgende = [{"a": a, "b": b} for a, b in paren_voor(volgende_gw, entries, start)] if volgende_gw <= 38 else []

    return {
        "entries": entries,
        "namen": namen,
        "laatste_gw": laatste_klaar,
        "start_gw": start,
        "cyclus_lengte": len(rondes(entries, 0)),
        "tabel": tabel,
        "duels": duels,
        "duel_vd_week": duel_van_de_week(duels.get(str(laatste_klaar)) or [], plekken.get(laatste_klaar - 1, {}),
                                         laatste_klaar),
        "volgende": {"gw": volgende_gw, "paren": volgende},
        "onderling": {e: {t: dict(u) for t, u in o.items()} for e, o in onderling.items()},
        "plekken": {str(g): p for g, p in plekken.items()},
    }


def reeks(uitslagen):
    """De lopende reeks: drie of meer keer op rij hetzelfde, of ongeslagen/zonder winst."""
    if not uitslagen:
        return None
    rij = [u["u"] for u in uitslagen]
    laatste, n = rij[-1], 0
    for u in reversed(rij):
        if u != laatste:
            break
        n += 1
    if n >= REEKS_VANAF:
        return {"soort": laatste, "lengte": n}
    # ongeslagen of zonder winst telt ook, als dat langer loopt
    for soort, telt in (("ongeslagen", lambda u: u != "V"), ("zonder_winst", lambda u: u != "W")):
        k = 0
        for u in reversed(rij):
            if not telt(u):
                break
            k += 1
        if k >= REEKS_VANAF and k > n:
            return {"soort": soort, "lengte": k}
    return None


def duel_van_de_week(lijst, plek_ervoor, gw):
    """De topper als nummer 1 en 2 elkaar troffen, anders het spannendste duel."""
    gespeeld = [d for d in lijst if d.get("gespeeld")]
    if not gespeeld:
        return None
    top = {e for e, p in plek_ervoor.items() if p <= 2}
    for d in gespeeld:
        if len(top) == 2 and {d["a"], d["b"]} == top:
            return dict(d, gw=gw, reden="topper")
    d = min(gespeeld, key=lambda d: (abs(d["sa"] - d["sb"]), -(d["sa"] + d["sb"]), d["a"]))
    return dict(d, gw=gw, reden="spannendst")


def main():
    if not os.path.exists(ARCHIEF):
        sys.exit("[arena] geen league_archief.json, draai eerst archief.py")
    archief = json.load(open(ARCHIEF, encoding="utf-8"))
    uit = bereken(archief, START_GW)
    uit["bron"] = "state/league_archief.json (FPL API punten min strafpunten)"
    uit["opgehaald"] = time.strftime("%Y-%m-%d %H:%M:%S", time.gmtime())
    json.dump(uit, open(PAD, "w", encoding="utf-8"), ensure_ascii=False)
    t = uit["tabel"]
    if t:
        print("[arena] t/m GW%d, koploper %s met %d punten (%d-%d-%d)"
              % (uit["laatste_gw"], t[0]["team"], t[0]["punten"], t[0]["w"], t[0]["g"], t[0]["v"]))


if __name__ == "__main__":
    main()
