#!/usr/bin/env python3
"""Bouwt en onderhoudt het seizoensarchief van de mini-league.

Waarom een apart archief
------------------------
De FPL API geeft je de opstelling van elke manager per gameweek, maar alleen
zolang je ernaar vraagt: er is geen "geef mij het hele seizoen"-endpoint. Wil
je later terugkijken wie in gameweek 7 wie had aangevoerd, dan moet je dat
zelf hebben bewaard. Dit script haalt elke afgeronde gameweek op en schrijft
hem bij in state/league_archief.json. Wat er eenmaal in staat blijft staan,
ook als de API later iets anders teruggeeft.

Wat er per gameweek in gaat, per manager:
  - de vijftien spelers, met wie er in de basis stond en wie op de bank
  - de aanvoerder en de vervangend aanvoerder
  - welke chip er actief was
  - de punten, de strafpunten en de transfers
  - welke bankspelers zijn ingevallen omdat iemand niet speelde

Daarnaast houdt het bij hoe Justins eigen ploeg het deed tegenover twee
ijkpunten: het beste elftal dat hij uit zijn eigen vijftien had kunnen zetten,
en de beste vijftien die er voor zijn budget te koop was. Dat eerste meet zijn
opstelkeuzes, het tweede zijn selectiekeuzes.

Gebruik:  python3 archief.py
"""
import json
import os
import sys
import urllib.request
from datetime import datetime, timezone

HIER = os.path.dirname(os.path.abspath(__file__))
STATE = os.path.join(HIER, "state")
BASE = "https://fantasy.premierleague.com/api"
UA = {"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) fpl-cockpit"}
PAD = os.path.join(STATE, "league_archief.json")


try:                                   # Windows-console: geen crash op een minteken
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass


def get(url):
    try:
        return json.load(urllib.request.urlopen(
            urllib.request.Request(url, headers=UA), timeout=30))
    except Exception:
        return None


def laad():
    if os.path.exists(PAD):
        with open(PAD, encoding="utf-8") as bestand:
            return json.load(bestand)
    return {"_bron": "FPL API /entry/{id}/event/{gw}/picks/ en /event/{gw}/live/",
            "_uitleg": ("Per afgeronde gameweek de opstelling van elke manager in de "
                        "mini-league. De API bewaart dit niet zelf, dus wat hier niet "
                        "in staat is niet meer op te halen."),
            "gameweeks": {}, "prestatie": {}}


def beste_xi(spelers, punten):
    """Hoogste elftal binnen de formatieregels, aanvoerder dubbel.

    spelers: lijst van (element_id, positie). punten: id -> behaalde punten.
    """
    per = {}
    for eid, pos in spelers:
        per.setdefault(pos, []).append(punten.get(eid, 0))
    for k in per:
        per[k].sort(reverse=True)
    beste = 0
    for d in range(3, 6):
        for m in range(2, 6):
            for f in range(1, 4):
                if 1 + d + m + f != 11:
                    continue
                if (len(per.get("GKP", [])) < 1 or len(per.get("DEF", [])) < d
                        or len(per.get("MID", [])) < m or len(per.get("FWD", [])) < f):
                    continue
                xi = per["GKP"][:1] + per["DEF"][:d] + per["MID"][:m] + per["FWD"][:f]
                beste = max(beste, sum(xi) + max(xi))
    return beste


def compleet(fx):
    """Is er deze gameweek niets meer te verdienen?

    FPL zet `finished` pas om 09:00 UK de ochtend erna. De bonuspunten staan er
    al ongeveer een uur na het laatste fluitsignaal in; vanaf dat moment
    verandert er alleen nog iets als FPL een fout herstelt.
    """
    def bonus(f):
        return any(s.get("identifier") == "bonus" and (s.get("h") or s.get("a"))
                   for s in f.get("stats") or [])
    return bool(fx) and all(f.get("finished") or (f.get("finished_provisional") and bonus(f)) for f in fx)


def wissel(picks, van):
    """Automatische wissels en de band, voordat FPL ze zelf doorvoert.

    Dezelfde regels als supabase/functions/arena-live/wissels.mjs; een test
    bewaakt dat de twee gelijk blijven. van(id) = (positie, speelde). Alleen
    voor een complete gameweek: wie niet speelde, speelt ook niet meer. Heeft
    FPL al gewisseld, dan verandert er niets.
    """
    p = [dict(x) for x in sorted(picks, key=lambda x: x["position"])]
    pos = lambda x: van(x["element"])[0]
    weg = lambda x: not van(x["element"])[1]
    c = next((x for x in p if x.get("is_captain")), None)
    v = next((x for x in p if x.get("is_vice_captain")), None)
    if c and v and c["multiplier"] > 1 and v["multiplier"] and weg(c) and not weg(v):
        v["multiplier"], c["multiplier"] = c["multiplier"], 1
    if not any(x["multiplier"] for x in p[11:]):        # Bench Boost: iedereen telt al
        def past(i, j):
            uit, erin = pos(p[i]), pos(p[j])
            if "GKP" in (uit, erin):
                return uit == erin
            return all(sum(pos(q) == k for x, q in enumerate(p[:11]) if x != i) + (erin == k) >= n
                       for k, n in (("DEF", 3), ("MID", 2), ("FWD", 1)))
        for j in range(11, 15):
            if weg(p[j]):
                continue
            i = next((x for x in range(11) if weg(p[x]) and past(x, j)), None)
            if i is None:
                continue
            p[i]["multiplier"], p[j]["multiplier"] = 0, 1
            p[i], p[j] = p[j], p[i]
    for i, x in enumerate(p):
        x["position"] = i + 1
    return p


def main():
    ids = {}
    p = os.path.join(STATE, "ids.json")
    if os.path.exists(p):
        with open(p, encoding="utf-8") as bestand:
            ids = json.load(bestand)
    entry_id, league_id = ids.get("entry_id"), ids.get("league_id")
    if not entry_id or not league_id:
        sys.exit("entry_id en league_id ontbreken in state/ids.json")

    bs = get(BASE + "/bootstrap-static/")
    if not bs:
        sys.exit("bootstrap-static niet bereikbaar")
    pos = {x["id"]: x["singular_name_short"] for x in bs["element_types"]}
    sn = {t["id"]: t["short_name"] for t in bs["teams"]}
    el = {e["id"]: {"n": e["web_name"], "t": sn[e["team"]],
                    "p": pos[e["element_type"]], "c": e["now_cost"] / 10.0}
          for e in bs["elements"]}
    # FPL sluit een gameweek pas de ochtend na het laatste duel af. Hier telt
    # hij al zodra alles gespeeld is en de bonus erin zit (zie compleet). Zo'n
    # week draagt `nakijken` en wordt elke ronde opnieuw opgehaald tot FPL hem
    # afsluit, zodat een late correctie vanzelf meekomt.
    officieel = {e["id"] for e in bs["events"] if e.get("finished")}
    now = datetime.now(timezone.utc)
    klaar = sorted(officieel)
    for e in bs["events"]:
        if e["id"] in officieel or not e.get("deadline_time"):
            continue
        if datetime.fromisoformat(e["deadline_time"].replace("Z", "+00:00")) > now:
            continue
        fx = get("%s/fixtures/?event=%d" % (BASE, e["id"])) or []
        if compleet(fx):
            klaar.append(e["id"])
    if not klaar:
        print("Nog geen afgeronde gameweek — het archief blijft leeg tot na GW1.")
        A = laad()
        A["_bijgewerkt"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
        A["_afgerond"] = 0
        with open(PAD, "w", encoding="utf-8") as bestand:
            json.dump(A, bestand, ensure_ascii=False, indent=1)
        return

    stz = get("%s/leagues-classic/%s/standings/" % (BASE, league_id))
    managers = [{"entry": r["entry"], "team": r["entry_name"], "manager": r["player_name"],
                 "ik": r["entry"] == entry_id}
                for r in (stz or {}).get("standings", {}).get("results", [])]
    if not managers:
        sys.exit("geen managers in de league gevonden")

    A = laad()
    nieuw = 0
    for g in klaar:
        sleutel = str(g)
        bewaard = A["gameweeks"].get(sleutel)
        if bewaard and not (bewaard.get("nakijken") or bewaard.get("voorlopig")):
            continue                      # al bewaard; niet opnieuw ophalen
        live = get("%s/event/%d/live/" % (BASE, g)) or {}
        if not live.get("elements"):
            print(f"::warning::GW{g} mist FPL-punten, archief blijft ongewijzigd")
            continue
        punten = {e["id"]: e["stats"]["total_points"] for e in live["elements"]}
        minuten = {e["id"]: e["stats"]["minutes"] for e in live.get("elements", [])}
        rij = {"managers": [], "opgehaald": datetime.now(timezone.utc).isoformat(timespec="seconds"),
               "voorlopig": False}
        if g not in officieel:
            rij["nakijken"] = True
        speelde = {e["id"] for e in live["elements"]
                   if any(e["stats"].get(k) for k in ("minutes", "yellow_cards", "red_cards"))}
        for m in managers:
            pk = get("%s/entry/%s/event/%d/picks/" % (BASE, m["entry"], g))
            if not pk:
                continue
            picks = pk.get("picks") or []
            historie = pk.get("entry_history") or {}
            if (len(picks) != 15 or any(punten.get(x["element"]) is None or minuten.get(x["element"]) is None for x in picks)
                    or any(historie.get(k) is None for k in ("points", "event_transfers_cost", "value", "bank"))):
                continue
            behaald = historie["points"]
            if g not in officieel:
                picks = wissel(picks, lambda i: (el.get(i, {}).get("p"), i in speelde))
                behaald = sum(punten[x["element"]] * x["multiplier"] for x in picks)
            cap = next((x["element"] for x in picks if x["multiplier"] >= 2), None)
            vice = next((x["element"] for x in picks if x.get("is_vice_captain")), None)
            # invallers: een bankspeler die punten maakte terwijl een basisspeler 0 minuten had
            basis_uit = [x["element"] for x in picks
                         if x["position"] <= 11 and minuten.get(x["element"], 0) == 0]
            bank_in = [x["element"] for x in picks
                       if x["position"] > 11 and minuten.get(x["element"], 0) > 0]
            rij["managers"].append({
                "entry": m["entry"], "team": m["team"], "manager": m["manager"], "ik": m["ik"],
                "chip": pk.get("active_chip"),
                "punten": behaald,
                "straf": (pk.get("entry_history") or {}).get("event_transfers_cost"),
                "transfers": (pk.get("entry_history") or {}).get("event_transfers"),
                "waarde": ((pk.get("entry_history") or {}).get("value") or 0) / 10.0,
                "bank": ((pk.get("entry_history") or {}).get("bank") or 0) / 10.0,
                "cap": cap, "vice": vice,
                "autosub_uit": basis_uit[:len(bank_in)], "autosub_in": bank_in[:len(basis_uit)],
                "picks": [{"id": x["element"],
                           "n": el.get(x["element"], {}).get("n", "?"),
                           "t": el.get(x["element"], {}).get("t", "?"),
                           "p": el.get(x["element"], {}).get("p", "?"),
                           "basis": x["position"] <= 11,
                           "cap": x["multiplier"] >= 2,
                           "pt": punten[x["element"]],
                           "min": minuten[x["element"]]}
                          for x in picks],
            })
        if len(rij["managers"]) != len(managers):
            print(f"::warning::GW{g} onvolledige selecties, volgende ronde opnieuw proberen")
            continue
        if rij["managers"]:
            A["gameweeks"][sleutel] = rij
            nieuw += 1

            # ── hoe deed Justin het tegenover twee ijkpunten? ──────────
            ik = next((x for x in rij["managers"] if x["ik"]), None)
            if ik:
                mijn15 = [(x["id"], x["p"]) for x in ik["picks"]]
                haalbaar_eigen = beste_xi(mijn15, punten)
                werkelijk = (ik["punten"] or 0)
                A["prestatie"][sleutel] = {
                    "werkelijk": werkelijk,
                    "straf": ik["straf"] or 0,
                    "beste_uit_eigen_15": round(haalbaar_eigen, 1),
                    "gemist_door_opstelling": round(haalbaar_eigen - werkelijk, 1),
                    "chip": ik["chip"],
                    "cap": ik["cap"],
                    "cap_punten": punten.get(ik["cap"], 0),
                    "beste_cap": max((punten.get(x["id"], 0) for x in ik["picks"]
                                      if x["basis"]), default=0),
                }

    A["_bijgewerkt"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
    A["_afgerond"] = len(klaar)
    A["_managers"] = len(managers)
    with open(PAD, "w", encoding="utf-8") as bestand:
        json.dump(A, bestand, ensure_ascii=False, indent=1)
    print(f"league_archief.json: {len(A['gameweeks'])} gameweeks bewaard "
          f"({nieuw} nieuw), {len(managers)} managers")
    for g in sorted(A["prestatie"], key=int)[-4:]:
        pr = A["prestatie"][g]
        print(f"  GW{g}: {pr['werkelijk']} punten · uit je eigen 15 was "
              f"{pr['beste_uit_eigen_15']} mogelijk "
              f"(−{pr['gemist_door_opstelling']} door de opstelling)")


if __name__ == "__main__":
    main()
