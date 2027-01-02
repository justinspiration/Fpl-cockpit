#!/usr/bin/env python3
"""Bookmakers via the-odds-api.com: verser dan football-data, en met kansen per speler.

Twee bestanden in scripts/state/:
  odds_api.json      winst, gelijk, verlies en meer of minder dan 2,5 goals voor alle komende duels
                     (Europese bookmakers, gemiddeld). odds_verwerk.py legt dit over football-data heen.
  odds_spelers.json  per gameweek wat bookmakers betalen voor een goal of assist per speler (alleen
                     Amerikaanse bookmakers geven die door). Telt nog NIET mee in het rekenmodel: eerst
                     vier gameweeks ernaast, daarna alleen als het de voorspelling beter maakt.

Kosten: markten x regio's. De gratis laag geeft 500 credits per maand. De duels kosten 2 per keer en gaan
elke elf uur, op de dag voor de deadline elke vier uur: ongeveer 170 per maand. De spelers kosten hooguit 20
per keer, twee keer per gameweek: ongeveer 200. Onder de 80 credits slaan we de spelers over.

De sleutel staat als ODDS_API_KEY in GitHub Secrets. Nooit in een bestand, nooit loggen.
"""
import datetime as dt
import json, os, ssl, sys, time, unicodedata, urllib.parse, urllib.request, urllib.error

HIER = os.path.dirname(os.path.abspath(__file__))
STATE = os.path.join(HIER, "state")
BASIS = "https://api.the-odds-api.com/v4/sports/soccer_epl/"
DUELS, SPELERS = os.path.join(STATE, "odds_api.json"), os.path.join(STATE, "odds_spelers.json")
SPELERMARKT = {"player_goal_scorer_anytime": "goal", "player_assists": "assist"}
BODEM = 80                                            # zoveel credits houden we altijd over voor de duels
FPL = "https://fantasy.premierleague.com/api/bootstrap-static/"

# De API schrijft clubnamen voluit, FPL kort ze af. Wat niet eenduidig te koppelen is slaan we over:
# een verkeerd gekoppelde club geeft stil verkeerde cijfers voor twee ploegen tegelijk.
HANDMATIG = {
    "manchester city": "MCI", "manchester united": "MUN",
    "tottenham hotspur": "TOT", "newcastle united": "NEW",
    "west ham united": "WHU", "wolverhampton wanderers": "WOL",
    "brighton and hove albion": "BHA", "brighton & hove albion": "BHA",
    "nottingham forest": "NFO", "leeds united": "LEE",
    "sheffield united": "SHU", "luton town": "LUT",
    "ipswich town": "IPS", "leicester city": "LEI",
    "coventry city": "COV", "hull city": "HUL",
    "afc bournemouth": "BOU", "crystal palace": "CRY",
    "aston villa": "AVL", "sunderland": "SUN",
}


def haal(url, pogingen=3, koppen=None):
    req = urllib.request.Request(url, headers=koppen or {"User-Agent": "fpl-cockpit"})
    fout = None
    for p in range(1, pogingen + 1):
        try:
            with urllib.request.urlopen(req, timeout=45,
                                        context=ssl.create_default_context()) as r:
                return json.load(r), dict(r.headers)
        except urllib.error.HTTPError as ex:
            lijf = ex.read().decode("utf-8", "replace")[:200]
            if ex.code in (401, 422):
                sys.exit("[odds-api] MISLUKT: %s — %s" % (ex.code, lijf))
            fout = "%s %s" % (ex.code, lijf)
        except Exception as ex:
            fout = str(ex)
        if p < pogingen:
            time.sleep(3 * p)
    sys.exit("[odds-api] MISLUKT na %d pogingen: %s" % (pogingen, fout))


def namen(bs):
    """Clubnamen naar afkorting, en per club de spelers met hun namen."""
    m = {}
    for s in bs["teams"]:
        m[s["name"].lower()] = m[s["short_name"].lower()] = s["short_name"]
    m.update(HANDMATIG)
    kort = {s["id"]: s["short_name"] for s in bs["teams"]}
    per = {}
    for e in bs["elements"]:
        per.setdefault(kort[e["team"]], []).append((e["id"], woorden("%s %s" % (e["first_name"], e["second_name"])), woorden(e["web_name"])))
    return m, per


def woorden(s):
    s = s.replace("ø", "o").replace("Ø", "O").replace("ł", "l").replace("ß", "ss").replace("æ", "ae")
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return frozenset("".join(c if c.isalpha() else " " for c in s).split())


def naar_kort(naam, m):
    n = (naam or "").lower().strip()
    if n in m:
        return m[n]
    for achtervoegsel in (" fc", " afc"):            # "Manchester City FC" -> "manchester city"
        if n.endswith(achtervoegsel) and n[:-len(achtervoegsel)] in m:
            return m[n[: -len(achtervoegsel)]]
    kand = {v for k, v in m.items() if len(k) > 4 and (k in n or n in k)}
    return kand.pop() if len(kand) == 1 else None


def naar_speler(naam, lijst):
    """FPL-id bij een naam van de bookmaker, of None. Alleen een eenduidige match telt: een verkeerd
    gekoppelde speler geeft stil verkeerde kansen."""
    w = woorden(naam)
    for past in (lambda vol, web: w == vol or w == web, lambda vol, web: len(w) > 1 and (w <= vol or vol <= w),
                 lambda vol, web: web <= w and len(web & w) and len(w & vol) > 1, lambda vol, web: len(w & vol) > 1):
        raak = {i for i, vol, web in lijst if past(vol, web)}
        if len(raak) == 1:
            return raak.pop()
        if raak:
            return None
    return None


def gem(v):
    return round(sum(v) / len(v), 3)


def verwerk(data, m):
    """Per duel de gemiddelde quotering. Eén bookmaker is een mening, het gemiddelde is de marktprijs."""
    duels, onbekend = [], set()
    for w in data:
        h, u = naar_kort(w.get("home_team"), m), naar_kort(w.get("away_team"), m)
        if not h or not u:
            onbekend.add("%s / %s" % (w.get("home_team"), w.get("away_team")))
            continue
        per = {k: [] for k in ("thuis", "gelijk", "uit", "over", "onder")}
        wie = {w["home_team"]: "thuis", w["away_team"]: "uit", "Draw": "gelijk"}
        for b in w.get("bookmakers", []):
            for markt in b.get("markets", []):
                rij = {}
                for o in markt.get("outcomes", []):
                    k = wie.get(o.get("name")) if markt.get("key") == "h2h" else \
                        {"Over": "over", "Under": "onder"}.get(o.get("name")) if markt.get("key") == "totals" and o.get("point") == 2.5 else None
                    if k and (o.get("price") or 0) > 1:
                        rij[k] = o["price"]
                if set(rij) in ({"thuis", "gelijk", "uit"}, {"over", "onder"}):   # alleen een complete markt
                    for k, v in rij.items():
                        per[k].append(v)
        if not per["thuis"]:
            onbekend.add("%s-%s (geen quoteringen)" % (h, u))
            continue
        duels.append({"id": w.get("id"), "thuis": h, "uit": u, "aftrap": w.get("commence_time"),
                      "odds": {k: gem(v) for k, v in per.items() if v}, "bookmakers": len(per["thuis"]), "met_totaal": len(per["over"])})
    return duels, onbekend


def verwerk_spelers(wedstrijd, thuis, uit, per_club):
    """{fpl-id: {goal, assist, n}}: de gemiddelde quotering per speler, met de marge er nog in."""
    lijst, prijs, mis = per_club.get(thuis, []) + per_club.get(uit, []), {}, set()
    for b in wedstrijd.get("bookmakers", []):
        for markt in b.get("markets", []):
            soort = SPELERMARKT.get(markt.get("key"))
            for o in markt.get("outcomes", []) if soort else []:
                if o.get("name") not in ("Yes", "Over") or (soort == "assist" and o.get("point") not in (None, 0.5)) or not (o.get("price") or 0) > 1:
                    continue
                i = naar_speler(o.get("description") or "", lijst)
                if i is None:
                    mis.add("%s (%s-%s)" % (o.get("description"), thuis, uit))
                else:
                    prijs.setdefault(i, {}).setdefault(soort, []).append(o["price"])
    return {str(i): dict({k: gem(v) for k, v in p.items()}, n=max(map(len, p.values()))) for i, p in prijs.items()}, mis


def uren(a, b):
    return (a - b).total_seconds() / 3600


def tijd(s):
    try:
        t = dt.datetime.fromisoformat(str(s).replace("Z", "+00:00"))
        return t if t.tzinfo else t.replace(tzinfo=dt.timezone.utc)
    except ValueError:
        return None


def duels_nodig(nu, laatst, deadline):
    """Elke elf uur, op de dag voor de deadline elke vier uur, en nog een keer in het laatste uur."""
    if laatst is None:
        return True
    oud, tot = uren(nu, laatst), uren(deadline, nu) if deadline else 999
    return oud >= (.7 if 0 < tot <= 1.2 else 4 if 0 < tot <= 26 else 11)


def spelers_nodig(nu, laatst, deadline):
    """Twee keer per gameweek: vanaf 34 uur voor de deadline, en nog eens in de laatste vier uur."""
    tot = uren(deadline, nu) if deadline else 999
    return 0 < tot <= 34 and (laatst is None or (tot <= 4 and uren(deadline, laatst) > 4))


def lees(pad, anders):
    try:
        with open(pad, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return anders


def schrijf(pad, data):
    with open(pad + ".nieuw", "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    os.replace(pad + ".nieuw", pad)


def main():
    sleutel = os.environ.get("ODDS_API_KEY", "").strip()
    if not sleutel:
        print("[odds-api] Geen ODDS_API_KEY ingesteld, overgeslagen. football-data blijft de bron.")
        return 0
    vraag = lambda pad, **kw: haal(BASIS + pad + "?" + urllib.parse.urlencode(dict(kw, apiKey=sleutel, oddsFormat="decimal")))
    nu, d = dt.datetime.now(dt.timezone.utc), lees(os.path.join(HIER, "..", "data", "dashboard.json"), {})
    deadline, gw, oud, archief = tijd(d.get("deadline_utc")), str(d.get("gw")), lees(DUELS, {}), lees(SPELERS, {})
    wil_duels = duels_nodig(nu, tijd(oud.get("_opgehaald")), deadline)
    wil_spelers = spelers_nodig(nu, tijd((archief.get(gw) or {}).get("opgehaald")), deadline)
    if not wil_duels and not wil_spelers:
        print("[odds-api] nog vers genoeg (%s), geen credits gebruikt" % oud.get("_opgehaald"))
        return 0
    m, per_club = namen(haal(FPL)[0])
    if wil_duels:
        data, koppen = vraag("odds/", regions="eu", markets="h2h,totals")
        if not isinstance(data, list):
            sys.exit("[odds-api] MISLUKT: onverwacht antwoord")
        duels, onbekend = verwerk(data, m)
        if not duels:
            sys.exit("[odds-api] MISLUKT: geen enkel duel gekoppeld (%d ontvangen)" % len(data))
        oud = {"_bron": "the-odds-api.com", "_markt": "1X2 en meer/minder dan 2,5 goals, gemiddelde van Europese bookmakers",
               "_opgehaald": nu.strftime("%Y-%m-%dT%H:%M:%SZ"), "_credits_over": koppen.get("x-requests-remaining"),
               "_onbekend": sorted(onbekend), "duels": duels}
        schrijf(DUELS, oud)
        print("[odds-api] %d duels, gemiddeld %.0f bookmakers, %d met meer/minder 2,5; nog %s credits" % (
            len(duels), sum(x["bookmakers"] for x in duels) / len(duels), sum(x["met_totaal"] > 0 for x in duels), oud["_credits_over"]))
        if onbekend:
            print("::warning::odds-api, niet gekoppeld: %s" % ", ".join(sorted(onbekend)[:5]))
    over = float(oud.get("_credits_over") or 0)
    if wil_spelers and over >= BODEM:
        deze = {(t["team"], c["opp"]) for t in d.get("ticker") or [] for c in (t.get("cellen") or {}).get(gw) or [] if c.get("h")}
        spelers, mis = {}, set()
        for w in oud["duels"]:
            if (w["thuis"], w["uit"]) in deze and w.get("id") and (tijd(w["aftrap"]) or nu) > nu:
                try:
                    x, koppen = vraag("events/%s/odds" % w["id"], regions="us", markets=",".join(SPELERMARKT))
                except SystemExit as ex:                       # één duel zonder spelers houdt de rest niet tegen
                    print("::warning::%s-%s: %s" % (w["thuis"], w["uit"], ex))
                    continue
                s, ms = verwerk_spelers(x, w["thuis"], w["uit"], per_club)
                spelers.update(s)
                mis |= ms
                over = float(koppen.get("x-requests-remaining") or over)
        if spelers:
            archief[gw] = {"opgehaald": nu.strftime("%Y-%m-%dT%H:%M:%SZ"), "spelers": spelers, "onbekend": sorted(mis)}
            schrijf(SPELERS, archief)
            oud["_credits_over"] = str(int(over))
            schrijf(DUELS, oud)
        print("[odds-api] GW%s: %d spelers met een quotering, %d namen niet gekoppeld; nog %d credits" % (gw, len(spelers), len(mis), over))
    return 0


if __name__ == "__main__":
    sys.exit(main())
