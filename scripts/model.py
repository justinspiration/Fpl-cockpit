#!/usr/bin/env python3
"""Ons eigen rekenmodel: verwachte punten per speler per gameweek.

Zelfde opbouw als de bekende FPL-sites: eerst hoeveel iemand speelt, dan wat hij per
90 minuten oplevert, dan hoe zwaar de tegenstander is. Die drie samen, omgerekend met
de officiele puntentelling.

  speeltijd     kans op minstens 1 en op minstens 60 minuten, geleerd van dit seizoen
                (minuten_leren.py), voor elke week vooruit apart
  per 90        xG, xA, verdedigende acties, reddingen en bonus van dit seizoen uit de
                FPL-data. Recente weken tellen zwaarder; wie weinig speelde schuift naar
                het gemiddelde van zijn positie en prijs
  tegenstander  verwachte goals voor en tegen per duel (opta.py): bookmakers voor de
                eerstvolgende week, daarna xG en goals van dit seizoen

Alleen de FPL-data en football-data.co.uk, geen cijfers van andere voorspelsites.
Getoetst op GW7 tot en met GW18 van 2026/27, zie docs/REKENMODEL.md.
"""
import json
import math
import os
import re
from datetime import date

HIER = os.path.dirname(os.path.abspath(__file__))
STATE = os.path.join(HIER, "state")
POSITIES = ("GKP", "DEF", "MID", "FWD")
GOAL = {"GKP": 10, "DEF": 6, "MID": 5, "FWD": 4}
NUL = {"GKP": 4, "DEF": 4, "MID": 1, "FWD": 0}
DREMPEL = {"DEF": 10, "MID": 12, "FWD": 12}
WEG = ("i", "s", "u", "n")

# ---- speeltijd -----------------------------------------------------------
KENMERKEN = ["start1", "start2", "start5", "start_alles", "min1", "min2", "min3", "min5",
             "prijs", "eigendom", "twijfel", "kans", "uit", "start_fit", "was_weg", "terug_rol",
             "rol_fit", "min_fit", "recent_vlag", "vlag_rol", "net_terug", "net_terug_rol"] + list(POSITIES)
MAANDEN = {m: i + 1 for i, m in enumerate("jan feb mar apr may jun jul aug sep oct nov dec".split())}


def terug_op(nieuws, vandaag):
    """De datum uit 'Expected back 19 Dec' of 'Suspended until 02 Jan', anders None."""
    m = re.search(r"(?:expected back|until)\s+(\d{1,2})\s+([A-Za-z]{3})", nieuws or "", re.I)
    if not m or m.group(2).lower() not in MAANDEN:
        return None
    try:
        d = date(vandaag.year, MAANDEN[m.group(2).lower()], int(m.group(1)))
        # Het nieuws gaat over dit seizoen: in december is "10 Jan" volgend jaar.
        return min((d.replace(year=d.year + j) for j in (-1, 0, 1)), key=lambda x: abs((x - vandaag).days))
    except ValueError:
        return None


def vertrokken(status, nieuws):
    """Verkocht, verhuurd of buiten de selectie: die komt dit seizoen niet terug."""
    return status in ("u", "n") and bool(re.search(r"joined|loan|permanent|left the club|not included", nieuws or "", re.I))


def kenmerken(duels, pos, prijs, eigendom, status, kans):
    """duels: lijst {min, st, weg} van de gameweeks waarin zijn club speelde, oudste eerst.
    weg: hij was die week geblesseerd, geschorst of twijfelachtig."""
    m = [min(90, x.get("min") or 0) for x in duels] or [0]
    s = [min(1, x.get("st") or 0) for x in duels] or [0]
    gem = lambda r: sum(r) / len(r)
    # Zijn rol als hij fit is. Wie terugkomt van een blessure heeft nullen staan die niets
    # zeggen over of hij normaal speelt.
    fit = [a for a, x in zip(s, duels) if not x.get("weg") or x.get("min")][-6:]
    rol = gem(fit) if fit else gem(s)
    weg = gem([1 if x.get("weg") and not x.get("min") else 0 for x in duels[-3:]] or [0])
    # Invalbeurten in een week met een vlaggetje zijn opbouw, geen verloren plek. Daarom ook
    # zijn rol in alleen de weken zonder vlaggetje, en of hij net terug is.
    schoon = [(a, b) for a, b, x in zip(s, m, duels) if not x.get("weg")]
    rol_fit = gem([a for a, _ in schoon[-8:]]) if len(schoon) >= 2 else rol
    min_fit = gem([b for _, b in schoon[-5:]]) if schoon else gem(m)
    vlag = gem([1 if x.get("weg") else 0 for x in duels[-3:]] or [0])
    net = 1 if status == "a" and duels and duels[-1].get("weg") else 0
    if status == "a":
        kans = 100
    elif kans is None:
        kans = 50 if status == "d" else 0
    return [s[-1], s[-2] if len(s) > 1 else 0, gem(s[-5:]), gem(s), m[-1], m[-2] if len(m) > 1 else 0,
            gem(m[-3:]), gem(m[-5:]), prijs, math.log1p(eigendom), 1 if status == "d" else 0,
            kans, 1 if status in WEG else 0, rol, weg, rol * weg,
            rol_fit, min_fit, vlag, rol_fit * vlag, net, net * rol_fit] + [1 if pos == p else 0 for p in POSITIES]


def met_afwezig(per, weken, invoer, pid):
    """Zijn duels in die weken, met erbij of hij toen afwezig of twijfelachtig was."""
    uit = []
    for g in weken:
        toen = (invoer.get(str(g)) or {}).get(pid)
        uit.append(dict(per.get(str(g)) or {}, weg=bool(toen and toen[3] != "a")))
    return uit


def kans(blok, x):
    z = blok["b"] + sum(w * (v - m) / s for w, v, m, s in zip(blok["w"], x, blok["m"], blok["s"]))
    return 1.0 / (1.0 + math.exp(-max(-30.0, min(30.0, z))))


def speeltijd(leer, x, vooruit):
    """(kans dat hij speelt, kans op 60 minuten) voor een duel zoveel gameweeks vooruit."""
    b = leer["vooruit"][min(vooruit, len(leer["vooruit"]) - 1)]
    speelt = kans(b["speelt"], x)
    return speelt, min(speelt, kans(b["zestig"], x))


def beschikbaar(leer, duels, pos, prijs, eigendom, status, kans_, nieuws, vandaag, vooruit, speeldag):
    """(kans dat hij speelt, kans op 60 minuten), met wat we over zijn afwezigheid weten."""
    if vertrokken(status, nieuws) or (status in WEG and vooruit == 0):
        return 0.0, 0.0
    weg = speeltijd(leer, kenmerken(duels, pos, prijs, eigendom, status, kans_), vooruit)
    if status == "d" and vooruit == 0 and kans_ and weg[0] > kans_ / 100.0:
        # Nooit zekerder dan FPL zelf: "75%" bij een vaste kracht is echt zo'n 75%.
        weg = tuple(k * kans_ / 100.0 / weg[0] for k in weg)
    terug = terug_op(nieuws, vandaag) if status in WEG else None
    if not terug or not speeldag or speeldag < terug:
        return weg
    # Na de terugkeerdatum: een geschorste speelt weer als anders, een geblesseerde zit
    # daar in de praktijk halverwege (gemeten: 33%, tegen 14% zonder datum).
    fit = speeltijd(leer, kenmerken(duels, pos, prijs, eigendom, "a", 100), vooruit)
    deel = 1.0 if status == "s" else 0.5
    return tuple(deel * f + (1 - deel) * w for f, w in zip(fit, weg))


# ---- wat hij per 90 minuten oplevert -------------------------------------
VELD = {"xg": "expected_goals", "xa": "expected_assists", "dc": "defensive_contribution",
        "bo": "bonus", "sv": "saves"}
# Gemiddelden per positie dit seizoen; het vertrekpunt voor wie weinig speelde.
GEMIDDELD = {"GKP": (0, 0, 0, .25, 2.8), "DEF": (.04, .05, 8, .25, 0),
             "MID": (.14, .12, 7, .3, 0), "FWD": (.36, .10, 4, .4, 0)}
PRIJS = {"DEF": 4.8, "MID": 5.8, "FWD": 6.3}
VERVAL, KRIMP, VORIG = 0.95, 400.0, 0.25


def per90(duels, pos, prijs, vorig=None):
    """duels: zijn gespeelde gameweeks, oudste eerst, met min, xg, xa, dc, bo, sv."""
    n = len(duels)
    w = [VERVAL ** (n - 1 - i) for i in range(n)]
    minuten = sum(a * (d.get("min") or 0) for a, d in zip(w, duels))
    uit = {}
    for (k, lang), basis in zip(VELD.items(), GEMIDDELD[pos]):
        if k in ("xg", "xa") and pos in PRIJS:
            basis *= (prijs / PRIJS[pos]) ** 1.3
        vm = (vorig or {}).get("minutes") or 0
        if vm >= 450 and vorig.get(lang) is not None and not (k == "sv" and pos != "GKP"):
            g = min(vm, 2000) * VORIG
            basis = (basis * 300 + float(vorig[lang]) / vm * 90 * g) / (300 + g)
        som = sum(a * (d.get(k) or 0) for a, d in zip(w, duels))
        uit[k] = (som * 90 + basis * KRIMP) / (minuten + KRIMP)
    if pos == "FWD":
        uit["xa"] += SPITS_ASSIST / ASSIST * uit["xg"]
    return uit


def drempelkans(gem, drempel, r=6.0):
    """Kans op minstens `drempel` verdedigende acties bij gemiddeld `gem` (negatief-binomiaal:
    de aantallen schommelen meer dan een Poisson-verdeling zegt)."""
    if gem <= 0:
        return 0.0
    p = r / (r + gem)
    return 1.0 - sum(math.exp(math.lgamma(k + r) - math.lgamma(r) - math.lgamma(k + 1))
                     * p ** r * (1 - p) ** k for k in range(drempel))


# ---- punten ---------------------------------------------------------------
# FPL geeft vaker een assist dan xA telt (ook bij een rebound of verdiende penalty).
ASSIST = 1.25
# Een spits krijgt veel assists uit zijn eigen schoten: een rebound of een verdiende penalty. Zijn xA ziet dat niet.
SPITS_ASSIST = 0.12


def speelduur(duels):
    """Hoe lang hij blijft staan als hij een uur haalt. Keepers bijna 90, spitsen vaak 75."""
    m = [min(90, d.get("min") or 0) for d in duels if (d.get("min") or 0) >= 60]
    return (sum(m) + 84.0 * 3) / (len(m) + 3)


def minuten(speelt, zestig, vol):
    return zestig * vol + (speelt - zestig) * 22.0


def punten(pos, p90, speelt, zestig, duel, vol=84.0):
    """Verwachte punten in een duel, met de opbouw erbij.
    duel: {xg, xga, cs in procenten, basis = gemiddelde xG van zijn club}."""
    uren = minuten(speelt, zestig, vol) / 90.0
    f = max(0.4, min(2.0, duel["xg"] / duel["basis"])) if duel.get("basis") else 1.0
    tegen = duel["xga"]
    o = {"speeltijd": speelt + zestig,
         "goals": p90["xg"] * f * GOAL[pos] * uren,
         "assists": p90["xa"] * ASSIST * f * 3 * uren,
         "clean sheet": duel["cs"] / 100.0 * NUL[pos] * zestig,
         "bonus": p90["bo"] * (0.5 + 0.5 * f) * uren,
         "kaarten": -0.12 * uren}
    if pos in ("GKP", "DEF"):
        # -1 per twee tegendoelpunten
        kans_ = [math.exp(-tegen) * tegen ** k / math.factorial(k) for k in range(9)]
        o["tegendoelpunten"] = -sum(a * (k // 2) for k, a in enumerate(kans_)) * uren
    if pos == "GKP":
        o["reddingen"] = p90["sv"] * tegen / 1.4 / 3.6 * uren
    else:
        o["verdedigende acties"] = 2 * drempelkans(p90["dc"] * vol / 90.0, DREMPEL[pos]) * zestig
    return sum(o.values()), o


def kansverdeling(pos, p90, speelt, zestig, duel, vol=84.0):
    """Hoe vaak welke score, als hij speelt: ({punten: kans}, verwachte goals, verwachte assists)."""
    f = max(0.4, min(2.0, duel["xg"] / duel["basis"])) if duel.get("basis") else 1.0
    uur = zestig / speelt if speelt > 0 else 0.0
    uren = minuten(1.0, uur, vol) / 90.0
    pois = lambda k, l: math.exp(-l) * l ** k / math.factorial(k)
    g, a = p90["xg"] * f * uren, p90["xa"] * ASSIST * f * uren
    cs = duel["cs"] / 100.0 * uur
    dc = drempelkans(p90["dc"] * vol / 90.0, DREMPEL[pos]) * uur if pos in DREMPEL else 0.0
    bonus = p90["bo"] * uren
    nul = [(NUL[pos], cs), (0, 1 - cs)]
    if pos in ("GKP", "DEF"):                 # twee of meer tegen kost een punt
        twee = (1 - math.exp(-duel["xga"]) * (1 + duel["xga"])) * uur
        nul = [(NUL[pos], cs), (-1, min(twee, 1 - cs)), (0, max(0.0, 1 - cs - twee))]
    redden = p90["sv"] * duel["xga"] / 1.4 / 3.6 * uren if pos == "GKP" else 0.0
    per = {}
    for i in range(5):
        for j in range(4):
            for c, kc in nul:
                for d, kd in ((0, 1 - dc), (1, dc)):
                    pt = 1 + uur + i * GOAL[pos] + j * 3 + c + d * 2 + (min(3, 1.6 * (i + j)) if i + j else bonus * 0.3) + redden
                    per[pt] = per.get(pt, 0) + pois(i, g) * pois(j, a) * kc * kd
    tot = sum(per.values())
    return {pt: k / tot for pt, k in per.items()}, g, a


def kansen(pos, p90, speelt, zestig, duel, vol=84.0):
    """Voor de aanvoerderskeuze: kans op een goal, op een goal of assist en op tien punten of meer."""
    per, g, a = kansverdeling(pos, p90, speelt, zestig, duel, vol)
    pct = lambda k: round(100 * speelt * k)
    return {"goal": pct(1 - math.exp(-g)), "ga": pct(1 - math.exp(-g - a)),
            "tien": pct(sum(k for pt, k in per.items() if pt >= 9.5)),
            "xg": round(speelt * g, 2), "xa": round(speelt * a, 2)}


def samen(a, b):
    """Kansen over twee duels in één gameweek: minstens één keer raak, doelpunten opgeteld."""
    if not a:
        return b
    uit = {k: round(100 * (1 - (1 - a[k] / 100) * (1 - b[k] / 100))) for k in ("goal", "ga", "tien")}
    return {**uit, "xg": round(a["xg"] + b["xg"], 2), "xa": round(a["xa"] + b["xa"], 2)}


def verdeling(pos, p90, speelt, zestig, duel, vol=84.0):
    """Ondergrens (1 op 5 keer lager) en bovengrens (1 op 10 keer hoger) als hij speelt."""
    per = kansverdeling(pos, p90, speelt, zestig, duel, vol)[0]
    cum, laag, hoog = 0.0, None, None
    for pt in sorted(per):
        cum += per[pt]
        if laag is None and cum >= 0.2:
            laag = pt
        if hoog is None and cum >= 0.9:
            hoog = pt
    return round(laag), round(hoog)


def lees_leer(pad=os.path.join(STATE, "minutenmodel.json")):
    with open(pad, encoding="utf-8") as f:
        leer = json.load(f)
    if leer["kenmerken"] != KENMERKEN:
        raise ValueError("minutenmodel.json hoort bij andere kenmerken")
    return leer


# ---- een speler, alle gameweeks ------------------------------------------
def speelweken(spelers, gws, club_van, voorlopig=()):
    """Per club de gameweeks waarin hij echt heeft gespeeld (zonder blanks en duels die
    nog bezig zijn). club_van: {speler-id: club}."""
    top = {}
    for pid, per in spelers.items():
        club = club_van.get(pid)
        if club:
            for g, d in per.items():
                top[(club, int(g))] = max(top.get((club, int(g)), 0), d.get("min") or 0)
    return {club: [g for g in gws if top.get((club, g), 0) >= (88 if g in voorlopig else 1)]
            for club in set(club_van.values())}


def alle_spelers(leer, bs, historie, fx, gws, teamdata, vorig, vandaag, met_hand=None, minuten_invoer=None):
    """{speler-id: uitkomst van voorspel()} voor iedereen in de FPL-data."""
    sn = {t["id"]: t["short_name"] for t in bs["teams"]}
    soort = {x["id"]: x["singular_name_short"] for x in bs["element_types"]}
    deadline = {e["id"]: e["deadline_time"][:10] for e in bs["events"]}
    per_speler = historie.get("spelers") or {}
    club_van = {str(e["id"]): sn[e["team"]] for e in bs["elements"]}
    weken = speelweken(per_speler, historie.get("gws") or [], club_van, historie.get("voorlopig") or [])
    invoer = {}
    for e in bs["elements"]:
        club, per = sn[e["team"]], per_speler.get(str(e["id"])) or {}
        sinds = e.get("team_join_date") or ""
        # Van voor hij bij deze club kwam telt alleen wat hij echt speelde.
        duels = met_afwezig(per, [g for g in weken[club] if str(g) in per or deadline.get(g, "") >= sinds],
                            minuten_invoer or {}, str(e["id"]))
        kans_ = e.get("chance_of_playing_next_round")
        invoer[e["id"]] = {
            "pos": soort[e["element_type"]], "prijs": e["now_cost"] / 10.0,
            "eigendom": float(e.get("selected_by_percent") or 0), "status": e.get("status") or "a",
            "kans": None if kans_ is None else float(kans_), "nieuws": e.get("news") or "",
            "duels": duels, "vorig": (vorig or {}).get(e["id"]), "basis": teamdata[club]["xgf"] / 38.0,
            "club": club, **dict(zip(("factor", "factor_gw"), (met_hand or {}).get("%s|%s" % (e["web_name"], club)) or (None, None)))}
    # Wie net binnen is heeft geen duels. Neem dan fitte spelers van zijn positie en prijs.
    bekend = [(s["pos"], s["prijs"], speeltijd(leer, kenmerken(s["duels"], s["pos"], s["prijs"],
               s["eigendom"], "a", 100), 0)) for s in invoer.values() if s["status"] == "a" and s["duels"]]
    for s in invoer.values():
        if not s["duels"] and weken[s["club"]]:
            r = [k for p, c, k in bekend if p == s["pos"] and abs(c - s["prijs"]) <= 0.3]
            s["nieuw"] = tuple(sum(k[i] for k in r) / len(r) for i in (0, 1)) if r else None
    return {pid: voorspel(leer, s, fx.get(s["club"]) or {}, gws, vandaag) for pid, s in invoer.items()}


def voorspel(leer, sp, fx, gws, vandaag):
    """Alles over een speler. sp: {pos, prijs, eigendom, status, kans, nieuws, duels, vorig,
    basis, nieuw, factor, factor_gw (telt alleen die week)}; fx: {gameweek: [duel]} met xg, xga, cs en kick."""
    pos, duels = sp["pos"], sp["duels"]
    p9, vol = per90(duels, pos, sp["prijs"], sp.get("vorig")), speelduur(duels)
    uit = {"gw": {}, "p90": p9, "minuten": 0.0, "speelt": 0.0, "zestig": 0.0,
           "opbouw": None, "laag": 0, "hoog": 0, "kansen": {}, "vol": vol, "duels": {},
           "basis": sp["basis"]}
    gezien = False
    for i, g in enumerate(gws):
        tot = 0.0
        for c in fx.get(g) or []:
            dag = date.fromisoformat(c["kick"][:10]) if c.get("kick") else None
            s, z = beschikbaar(leer, duels, pos, sp["prijs"], sp["eigendom"], sp["status"],
                               sp["kans"], sp["nieuws"], vandaag, i, dag)
            if sp.get("nieuw") and s > 0:            # net binnen: geen eigen duels om van te leren
                s, z = sp["nieuw"]
            if sp.get("factor") is not None and sp.get("factor_gw") in (None, g) and s > 0:   # met de hand gezet, uit teamnieuws
                z = sp["factor"]
                if i == 0 and sp["status"] == "d" and sp["kans"]:
                    z *= sp["kans"] / 100.0
                s = max(s, z)
            duel = {"xg": c["xg"], "xga": c["xga"], "cs": c["cs"], "basis": sp["basis"]}
            pt, o = punten(pos, p9, s, z, duel, vol)
            tot += pt
            uit["duels"].setdefault(g, []).append(      # om het duel na te kunnen spelen (naspelen.py)
                [c.get("opp"), 1 if c.get("thuis") else 0, round(s, 3), round(z, 3)])
            # Alleen voor wie een serieuze aanvoerder kan zijn, zes weken vooruit.
            if i < 6 and pt >= 3 and pos != "GKP":
                uit["kansen"][g] = samen(uit["kansen"].get(g), kansen(pos, p9, s, z, duel, vol))
            if not gezien and (s > 0 or i >= 5):
                gezien = True
                uit.update(minuten=minuten(s, z, vol), speelt=s, zestig=z,
                           opbouw={"gw": g, "opp": c.get("opp"), "thuis": c.get("thuis"), "xg": c["xg"],
                                   "xga": c["xga"], "cs": c["cs"], "punten": round(pt, 2),
                                   "delen": {k: round(v, 2) for k, v in o.items() if abs(v) >= 0.005}})
            if i == 0 and s > 0:
                laag, hoog = verdeling(pos, p9, s, z, duel, vol)
                # Alleen wie zeker meedoet houdt zijn volle bereik.
                uit["laag"], uit["hoog"] = round(laag * s), hoog if s >= 0.5 else round(hoog * s)
        uit["gw"][g] = round(max(0.0, tot), 2)
    return uit
