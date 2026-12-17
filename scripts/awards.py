#!/usr/bin/env python3
"""Awards per gameweek, bewaard voor het hele seizoen.

Waarom dit apart staat
----------------------
De awards werden alleen voor de vorige gameweek berekend en daarna weggegooid.
Aan het eind van het seizoen had je dus niets: geen wie-won-wat, geen records,
geen ruzie over wie het vaakst laatste werd. Dit script rekent elke afgeronde
gameweek door en schrijft de uitslag bij in state/awards_historie.json. Wat er
eenmaal in staat blijft staan.

Per categorie leggen we ALTIJD twee kanten vast: wie hem won en wie hem verloor.
Dat tweede is meestal het leukste, en zonder die kant kun je aan het eind van het
seizoen geen tabel maken van wie het vaakst onderaan bungelde.

Alles komt uit state/league_archief.json, dat per manager per gameweek de
volledige vijftien bewaart met punten en minuten. Niets wordt geschat.
"""
import json, os, sys, time
from collections import defaultdict

HIER = os.path.dirname(os.path.abspath(__file__))
STATE = os.path.join(HIER, "state")
ARCHIEF = os.path.join(STATE, "league_archief.json")
PAD = os.path.join(STATE, "awards_historie.json")

CHIPNAAM = {"bboost": "Bench Boost", "3xc": "Triple Captain",
            "wildcard": "Wildcard", "freehit": "Free Hit",
            "manager": "Assistant Manager"}

# Elke categorie: (sleutel, titel, uitleg, hoger_is_beter)
# `hoger_is_beter` bepaalt welke kant "winnaar" heet. Bij Bankdrama is een hoge
# score juist slecht, dus daar staat False — anders zou je een prijs krijgen
# voor punten die je hebt laten liggen.
CATEGORIEEN = [
    ("score",      "Weekscore",       "de meeste punten van de week", True),
    ("aanvoerder", "Aanvoerder",      "wat je aanvoerder opleverde (dubbel geteld)", True),
    ("bank",       "Bankdrama",       "punten die op je bank bleven liggen", False),
    ("gok",        "Beste gok",       "je best scorende speler die bijna niemand had", True),
    ("meeloper",   "Einzelgänger",    "hoe weinig je selectie op de rest lijkt; de laatste is de Meeloper", False),
    ("club",       "Clubverslaving",  "spelers uit één club in je basiself", False),
    ("nullen",     "Nulliters",       "basisspelers die 2 punten of minder haalden", False),
    ("transfer",   "Transferslag",    "punten van je nieuwe spelers min die van wie je verkocht, min strafpunten", True),
    ("bonus",      "Bonuskoning",     "bonuspunten van je basiself", True),
    ("muur",       "De Muur",         "punten van keeper en verdedigers uit clean sheets, reddingen en verdedigende acties", True),
    ("bandfout",   "Verkeerde band",  "hoeveel meer de beste basisspeler als aanvoerder had opgeleverd", False),
    ("waarde",     "Teamwaarde",      "hoeveel je selectie waard werd", True),
]
# Verhoog bij elke wijziging in de categorieën: dan worden alle weken opnieuw berekend.
VERSIE = 13
HISTORIE = os.path.join(STATE, "historie.json")


def _lees(pad, standaard):
    if not os.path.exists(pad):
        return standaard
    try:
        return json.load(open(pad, encoding="utf-8"))
    except Exception:
        return standaard


def meting(gw, managers, vorige=None, live=None):
    """Rekent alle categorieën door voor één gameweek.

    Geeft {sleutel: {"waarden": {entry: getal}, "detail": {entry: tekst}}}.
    """
    n = len(managers)
    # hoe vaak komt elke speler voor in deze league? Nodig voor 'gok' en 'meeloper'.
    tel = defaultdict(int)
    for m in managers:
        for p in m["picks"]:
            tel[p["id"]] += 1

    uit = {k: {"waarden": {}, "detail": {}, "speler": {}} for k, _, _, _ in CATEGORIEEN}

    def sp(p, pt=None):
        """De speler achter een award: id (voor naam, club en foto op de pagina) en punten."""
        return {"id": p["id"], "n": p["n"], "t": p.get("t"), "pt": p["pt"] if pt is None else pt} if p else None
    uit["transfer"].update({"paren": {}, "straf": {}, "onbekend": {}})
    uit["muur"]["linie"] = {}
    weekpunten = {p["id"]: p["pt"] for m in managers for p in m["picks"] if p.get("pt") is not None}
    for m in managers:
        e = str(m["entry"])
        xi = [p for p in m["picks"] if p["basis"]]
        bank = [p for p in m["picks"] if not p["basis"]]
        chip = m.get("chip")

        # 1. weekscore, na aftrek van strafpunten
        uit["score"]["waarden"][e] = m["punten"] - (m.get("straf") or 0)
        uit["score"]["detail"][e] = ("%d punten%s" %
            (uit["score"]["waarden"][e],
             (" met %s" % CHIPNAAM.get(chip, chip)) if chip else ""))

        # 2. aanvoerder: wat hij dubbel geteld opleverde
        cap = next((p for p in m["picks"] if p.get("cap")), None)
        capp = (cap["pt"] if cap else 0)
        # in het archief staat pt al zonder vermenigvuldiging
        uit["aanvoerder"]["waarden"][e] = capp * (3 if chip == "3xc" else 2)
        uit["aanvoerder"]["detail"][e] = ("%s, %d punt%s%s" %
            (cap["n"] if cap else "geen", capp, "" if capp == 1 else "en",
             " x3 door Triple Captain" if chip == "3xc" else " x2"))
        uit["aanvoerder"]["speler"][e] = sp(cap)

        # 3. bankdrama — bij een Bench Boost telde de bank gewoon mee, dus dan
        #    is er niets blijven liggen en hoort dit op nul
        bankp = sum(p["pt"] for p in bank)
        uit["bank"]["waarden"][e] = 0 if chip == "bboost" else bankp
        beste_bank = max(bank, key=lambda p: p["pt"], default=None)
        uit["bank"]["detail"][e] = ("Bench Boost, alles telde mee" if chip == "bboost"
            else "%d punten, waarvan %s %d" % (bankp, beste_bank["n"], beste_bank["pt"])
                 if beste_bank else "%d punten" % bankp)
        if chip != "bboost" and beste_bank and beste_bank["pt"] > 0:
            uit["bank"]["speler"][e] = sp(beste_bank)

        # 4. beste gok: laagst bezeten basisspeler die toch scoorde
        kans = [(tel[p["id"]], p) for p in xi if p["pt"] >= 6]
        if kans:
            kans.sort(key=lambda k: (k[0], -k[1]["pt"]))
            bez, p = kans[0]
            uit["gok"]["waarden"][e] = p["pt"] * (n - bez + 1)
            uit["gok"]["detail"][e] = ("%s, %d punten, en %d van de %d had hem"
                                       % (p["n"], p["pt"], bez, n))
            uit["gok"]["speler"][e] = dict(sp(p), bezit=bez)
        else:
            uit["gok"]["waarden"][e] = 0
            uit["gok"]["detail"][e] = "geen speler boven 5 punten"

        # 5. meeloper: hoeveel van je vijftien had de rest ook
        gedeeld = sum(tel[p["id"]] - 1 for p in m["picks"])
        pct = round(gedeeld / max(1, (n - 1) * 15) * 100)
        uit["meeloper"]["waarden"][e] = pct
        uit["meeloper"]["detail"][e] = "%d%% van je selectie is gedeeld" % pct

        # 6. clubverslaving
        clubs = defaultdict(int)
        for p in xi:
            clubs[p["t"]] += 1
        if clubs:
            club, aantal = max(clubs.items(), key=lambda kv: kv[1])
            uit["club"]["waarden"][e] = aantal
            uit["club"]["detail"][e] = "%d uit %s" % (aantal, club)
            uit["club"]["speler"][e] = [
                {"id": None, "n": t, "t": t, "pt": v, "eenh": "spelers"}
                for t, v in clubs.items() if v >= 3]
        else:
            uit["club"]["waarden"][e] = 0
            uit["club"]["detail"][e] = "—"

        # 7. nulliters: basisspelers met 2 punten of minder
        nul = [p for p in xi if p["pt"] <= 2]
        uit["nullen"]["waarden"][e] = len(nul)
        uit["nullen"]["detail"][e] = ("%d spelers: %s" % (len(nul),
            ", ".join(p["n"] for p in nul[:4])) if nul else "geen")
        if nul:
            uit["nullen"]["speler"][e] = [sp(p) for p in nul]

        # 8. transferslag: wat de nieuwe spelers deze week scoorden tegenover
        #    wat de verkochte spelers die week scoorden (uit /event/{gw}/live/),
        #    min strafpunten. De oude versie telde alleen strafpunten en stond
        #    daardoor bijna elke week voor iedereen op nul.
        straf = m.get("straf") or 0
        oud = (vorige or {}).get(e)
        # Alleen wie echt transfers deed, doet mee. Wie niets deed stond op 0 en
        # "won" daarmee zodra de rest minpunten draaide (GW15: 8 managers zonder
        # transfers wonnen met 0, terwijl alleen er twee iets hadden gedaan).
        if oud is None or chip in ("freehit", "wildcard"):
            pass
        else:
            nu_ids = {p["id"]: p for p in m["picks"]}
            erin = [p for i, p in nu_ids.items() if i not in oud]
            eruit = [oud[i] for i in oud if i not in nu_ids]
            def ptv(p):
                # None = onbekend (speler niet in historie.json); niet als 0 tellen
                r = (((live or {}).get(str(p["id"])) or {}).get(str(gw)))
                return r["pt"] if r and r.get("pt") is not None else weekpunten.get(p["id"])
            # FPL ruilt altijd binnen dezelfde positie, dus koppel per positie;
            # binnen een positie op volgorde in de selectie.
            paren = []
            for pos in ("GKP", "DEF", "MID", "FWD"):
                pi = [p for p in erin if p.get("p") == pos]
                po = [p for p in eruit if p.get("p") == pos]
                for a, b in zip(pi, po):
                    paren.append({"in": a["n"], "in_pt": a["pt"], "in_club": a.get("t"), "in_id": a["id"],
                                  "uit": b["n"], "uit_pt": ptv(b), "uit_club": b.get("t"), "uit_id": b["id"],
                                  "pos": pos, "saldo": None if ptv(b) is None else a["pt"] - ptv(b)})
            onb = [p["n"] for p in eruit if ptv(p) is None]
            if onb:
                uit["transfer"]["onbekend"][e] = onb
            else:  # Alleen het transfersaldo kan ontbreken. Bereken de overige prijzen altijd.
                pt_in = sum(p["pt"] for p in erin)
                pt_uit = sum(ptv(p) for p in eruit)
                saldo = pt_in - pt_uit - straf
                if erin:
                    uit["transfer"]["waarden"][e] = saldo
                uit["transfer"]["paren"][e] = paren
                uit["transfer"]["straf"][e] = straf
                uit["transfer"]["detail"][e] = ("%s erin (%d) voor %s (%d)%s" % (
                    ", ".join(p["n"] for p in erin[:2]), pt_in, ", ".join(p["n"] for p in eruit[:2]), pt_uit,
                    ", -%d hit" % straf if straf else "") if erin else "geen transfers")

        # bonus, muur: uit de puntenopbouw per speler (FPL /event/{gw}/live/)
        def deel(p, *sleutels):
            u = (((live or {}).get(str(p["id"])) or {}).get(str(gw)) or {}).get("uit") or {}
            return sum(u.get(k, 0) or 0 for k in sleutels)
        speelde = [p for p in xi if (p.get("min") or 0) > 0]
        bon = [(deel(p, "bonus"), p) for p in speelde]
        bon_tot = sum(b for b, _ in bon)
        topb = max(bon, key=lambda x: x[0], default=(0, None))
        uit["bonus"]["waarden"][e] = bon_tot
        uit["bonus"]["detail"][e] = ("%d bonuspunten, meeste van %s (%d)" % (bon_tot, topb[1]["n"], topb[0])
                                     if bon_tot else "geen bonuspunten")
        if bon_tot:
            uit["bonus"]["speler"][e] = sp(topb[1], topb[0])
        muur = [(deel(p, "clean_sheets", "saves", "defensive_contribution", "penalties_saved"), p)
                for p in speelde if p["p"] in ("GKP", "DEF")]
        muur_tot = sum(v for v, _ in muur)
        uit["muur"]["waarden"][e] = muur_tot
        # de hele achterhoede met wat elke speler bijdroeg, hoogste eerst
        uit["muur"]["linie"][e] = [sp(p, v) for v, p in sorted(muur, key=lambda x: -x[0])]
        topm = max(muur, key=lambda x: x[0], default=(0, None))
        if topm[1] is not None and topm[0] > 0:
            uit["muur"]["speler"][e] = sp(topm[1], topm[0])
        uit["muur"]["detail"][e] = ("%d punt%s, %d clean sheet%s" % (muur_tot, "" if muur_tot == 1 else "en",
            sum(1 for _, p in muur if deel(p, "clean_sheets") > 0),
            "" if sum(1 for _, p in muur if deel(p, "clean_sheets") > 0) == 1 else "s")) if muur else "geen achterhoede gespeeld"

        # verkeerde band: beste basisspeler als aanvoerder tegenover de echte
        mult = 3 if chip == "3xc" else 2
        beste = max(xi, key=lambda p: p["pt"], default=None)
        mis = ((beste["pt"] - capp) * (mult - 1)) if beste else 0
        uit["bandfout"]["waarden"][e] = max(0, mis)
        uit["bandfout"]["detail"][e] = ("raak: %s was je beste" % (cap["n"] if cap else "—") if mis <= 0
            else "%s (%d) i.p.v. %s (%d)" % (beste["n"], beste["pt"], cap["n"] if cap else "geen", capp))
        if mis > 0:
            uit["bandfout"]["speler"][e] = dict(sp(beste), cap=sp(cap))
        elif cap:
            # raak: de aanvoerder was zelf de beste; toon hem toch, zodat elke rij een speler heeft
            uit["bandfout"]["speler"][e] = dict(sp(cap), cap=sp(cap), raak=True)

        # 9. teamwaarde
        if m.get("waarde"):
            uit["waarde"]["waarden"][e] = m["waarde"]
        uit["waarde"]["detail"][e] = "£%.1fm" % (m.get("waarde") or 0)
    return uit


def uitslag(gw, managers, vorige=None, live=None):
    """Winnaar en verliezer per categorie, met gedeelde plaatsen netjes afgehandeld."""
    naam = {str(m["entry"]): m["team"] for m in managers}
    wie = {str(m["entry"]): m["manager"] for m in managers}
    m3 = meting(gw, managers, vorige, live)
    rijen = []
    for sleutel, titel, uitlegtekst, hoog_is_goed in CATEGORIEEN:
        w = m3[sleutel]["waarden"]
        d = m3[sleutel]["detail"]
        if not w and sleutel == "transfer" and m3[sleutel]["onbekend"]:
            rijen.append(dict(sleutel=sleutel, titel=titel, uitleg=uitlegtekst,
                              gelijk=True, alles={}, onbekend=m3[sleutel]["onbekend"]))
        if not w:
            continue
        hoogste, laagste = max(w.values()), min(w.values())
        top = hoogste if hoog_is_goed else laagste
        bodem = laagste if hoog_is_goed else hoogste
        winnaars = [e for e, v in w.items() if v == top]
        verliezers = [e for e, v in w.items() if v == bodem]
        # Iedereen gelijk betekent dat er niets te winnen viel. Dan geen prijs,
        # in plaats van willekeurig iemand kronen.
        gelijk = hoogste == laagste
        rijen.append({
            "sleutel": sleutel, "titel": titel, "uitleg": uitlegtekst,
            "hoog_is_goed": hoog_is_goed, "gelijk": gelijk,
            "winnaar": None if gelijk else {
                "entries": winnaars, "teams": [naam[e] for e in winnaars],
                "managers": [wie[e] for e in winnaars],
                "waarde": top, "detail": d.get(winnaars[0], "")},
            "verliezer": None if gelijk else {
                "entries": verliezers, "teams": [naam[e] for e in verliezers],
                "managers": [wie[e] for e in verliezers],
                "waarde": bodem, "detail": d.get(verliezers[0], "")},
            "alles": {e: dict({"waarde": w[e], "detail": d.get(e, "")},
                              **({"speler": m3[sleutel]["speler"][e]} if m3[sleutel]["speler"].get(e) else {}))
                      for e in w},
        })
        if sleutel == "muur":
            for e, lijn in m3[sleutel].get("linie", {}).items():
                if e in rijen[-1]["alles"]:
                    rijen[-1]["alles"][e]["linie"] = lijn
        if sleutel == "transfer":
            rijen[-1]["onbekend"] = m3[sleutel]["onbekend"]
            # losse ruilen over de hele league: de beste en de slechtste van de week
            alle = [dict(r, entry=e, team=naam[e]) for e, rs in m3[sleutel]["paren"].items()
                    for r in rs if r["saldo"] is not None]
            for e, rs in m3[sleutel]["paren"].items():
                if e not in rijen[-1]["alles"]:
                    continue
                rijen[-1]["alles"][e]["paren"] = rs
                rijen[-1]["alles"][e]["straf"] = m3[sleutel]["straf"].get(e, 0)
            if alle:
                rijen[-1]["beste_ruil"] = max(alle, key=lambda r: r["saldo"])
                rijen[-1]["slechtste_ruil"] = min(alle, key=lambda r: r["saldo"])
                rijen[-1]["ruilen"] = len(alle)
    return rijen


def seizoenstand(historie):
    """Telt over alle gameweeks wie wat won en verloor, plus de records."""
    gewonnen = defaultdict(lambda: defaultdict(int))
    verloren = defaultdict(lambda: defaultdict(int))
    namen = {}
    records = {}
    for gw, blok in sorted(historie.items(), key=lambda kv: int(kv[0])):
        for r in blok["categorieen"]:
            if blok.get("voorlopig") or r["gelijk"]:
                continue
            for e, t in zip(r["winnaar"]["entries"], r["winnaar"]["teams"]):
                if r["sleutel"] != "transfer" or r["winnaar"]["waarde"] > 0:
                    gewonnen[e][r["sleutel"]] += 1
                namen[e] = t
            for e, t in zip(r["verliezer"]["entries"], r["verliezer"]["teams"]):
                if r["sleutel"] != "transfer" or r["verliezer"]["waarde"] < 0:
                    verloren[e][r["sleutel"]] += 1
                namen[e] = t
            # Records over het hele seizoen.
            # Let op de kant: bij Bankdrama is een LAGE waarde juist goed. Ze
            # "hoogste" en "laagste" noemen leest dan verkeerd om — het gaat om
            # de beste en de slechtste prestatie, en welk getal daarbij hoort
            # verschilt per categorie.
            #
            # Een record dat geëvenaard wordt, wordt gedeeld. Hier won de
            # eerste evenaring altijd: Palmer met 13 punten in GW1 bleef staan
            # terwijl Gibbs-White met precies dezelfde 13 in GW2 nergens te
            # zien was. Elke houder krijgt nu zijn eigen regel, met de
            # gameweek en de uitleg erbij; `gw`, `teams` en `detail` blijven de
            # eerste houder, voor wie de oude velden leest.
            for kant in ("winnaar", "verliezer"):
                v = r[kant]["waarde"]
                sleutel = "beste" if kant == "winnaar" else "slechtste"
                bestaand = records.get((r["sleutel"], sleutel))
                houder = {"gw": int(gw), "teams": r[kant]["teams"],
                          "detail": r[kant]["detail"]}
                if bestaand is None:
                    beter, gelijk = True, False
                else:
                    gelijk = v == bestaand["waarde"]
                    if r["hoog_is_goed"]:
                        beter = v > bestaand["waarde"] if kant == "winnaar" else v < bestaand["waarde"]
                    else:
                        beter = v < bestaand["waarde"] if kant == "winnaar" else v > bestaand["waarde"]
                if beter:
                    records[(r["sleutel"], sleutel)] = {
                        "gw": int(gw), "waarde": v, "teams": r[kant]["teams"],
                        "detail": r[kant]["detail"], "titel": r["titel"],
                        "houders": [houder]}
                elif gelijk:
                    bestaand.setdefault("houders", []).append(houder)
    tabel = []
    for e in set(list(gewonnen) + list(verloren)):
        w, v = gewonnen[e], verloren[e]
        tabel.append({"entry": e, "team": namen.get(e, "?"),
                      "gewonnen": dict(w), "verloren": dict(v),
                      "gewonnen_totaal": sum(w.values()),
                      "verloren_totaal": sum(v.values()),
                      "saldo": sum(w.values()) - sum(v.values())})
    tabel.sort(key=lambda r: (-r["saldo"], -r["gewonnen_totaal"]))
    return {"tabel": tabel,
            "records": [{"categorie": k[0], "kant": k[1], **v} for k, v in records.items()]}


def seizoensfeiten(gws):
    """Losse feiten waar je aan het eind van het seizoen ruzie over wilt maken.

    Chips krijgen hier hun eigen behandeling, want die vallen buiten de gewone
    categorieën: een chip is één beslissing per seizoen en het is achteraf
    pijnlijk precies te zien of hij goed viel. We vergelijken wat de chip
    opleverde met wat die manager gemiddeld scoort.
    """
    per_manager = defaultdict(list)
    chips, namen = [], {}
    for gw, blok in sorted(gws.items(), key=lambda kv: int(kv[0])):
        for m in blok.get("managers") or []:
            e = str(m["entry"])
            namen[e] = m["team"]
            per_manager[e].append({"gw": int(gw), "punten": m.get("punten") or 0,
                                   "chip": m.get("chip")})
    for e, rijen in per_manager.items():
        gemiddeld = sum(r["punten"] for r in rijen) / max(1, len(rijen))
        for r in rijen:
            if r["chip"]:
                chips.append({"entry": e, "team": namen[e], "gw": r["gw"],
                              "chip": CHIPNAAM.get(r["chip"], r["chip"]),
                              "punten": r["punten"],
                              "winst": round(r["punten"] - gemiddeld, 1)})
    chips.sort(key=lambda c: -c["winst"])
    weken = [(r["gw"], r["punten"], namen[e]) for e, rijen in per_manager.items() for r in rijen]
    feiten = {
        "chips_beste": chips[:5],
        "chips_slechtste": chips[-3:][::-1] if len(chips) > 5 else [],
        "hoogste_week": max(weken, key=lambda w: w[1]) if weken else None,
        "laagste_week": min(weken, key=lambda w: w[1]) if weken else None,
        "gemiddelde_per_manager": sorted(
            [{"team": namen[e], "gemiddeld": round(sum(r["punten"] for r in rj) / max(1, len(rj)), 1),
              "beste": max(r["punten"] for r in rj), "slechtste": min(r["punten"] for r in rj),
              "weken": len(rj)}
             for e, rj in per_manager.items()], key=lambda r: -r["gemiddeld"]),
    }
    return feiten


def main():
    arch = _lees(ARCHIEF, {})
    gws = arch.get("gameweeks") or {}
    if not gws:
        sys.exit("[awards] geen league_archief.json — draai eerst archief.py")
    oud = _lees(PAD, {"gameweeks": {}})
    live = (_lees(HISTORIE, {}) or {}).get("spelers") or {}
    historie = oud.get("gameweeks") or {}
    nieuw = 0
    for gw, blok in sorted(gws.items(), key=lambda kv: int(kv[0])):
        managers = blok.get("managers") or []
        if len(managers) < 2:
            continue
        stempel = blok.get("opgehaald")
        if (gw in historie and historie[gw].get("managers") == len(managers)
                and historie[gw].get("opgehaald") == stempel
                and bool(historie[gw].get("voorlopig")) == bool(blok.get("voorlopig"))
                and historie[gw].get("versie") == VERSIE):
            continue                       # al gedaan en niets veranderd
        # vorige selectie per manager; na een Free Hit telt de week daarvóór,
        # want het team keert dan terug
        vorige = {}
        for terug in (2, 1):
            vb = gws.get(str(int(gw) - terug)) or {}
            for x in (vb.get("managers") or []):
                if terug == 1 and x.get("chip") == "freehit":
                    continue
                vorige[str(x["entry"])] = {p["id"]: p for p in x["picks"]}
        historie[gw] = {"gw": int(gw), "managers": len(managers), "opgehaald": stempel,
                        "voorlopig": bool(blok.get("voorlopig")), "versie": VERSIE,
                        "categorieen": uitslag(int(gw), managers, vorige, live)}
        nieuw += 1
    uit = {"bron": "state/league_archief.json (FPL API picks + live punten)",
           "opgehaald": time.strftime("%Y-%m-%d %H:%M:%S", time.gmtime()),
           "gameweeks": historie, "seizoen": seizoenstand(historie),
           "feiten": seizoensfeiten(gws)}
    json.dump(uit, open(PAD, "w", encoding="utf-8"), ensure_ascii=False)
    print("[awards] %d gameweeks in het archief (%d nieuw berekend), %d categorieën per week"
          % (len(historie), nieuw, len(CATEGORIEEN)))
    st = uit["seizoen"]["tabel"]
    if st:
        print("[awards] koploper op saldo: %s (%d gewonnen, %d verloren)"
              % (st[0]["team"], st[0]["gewonnen_totaal"], st[0]["verloren_totaal"]))


if __name__ == "__main__":
    main()
