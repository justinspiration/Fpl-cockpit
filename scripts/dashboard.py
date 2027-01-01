#!/usr/bin/env python3
"""
Genereert het FPL-dashboard voor Justin als self-contained HTML.

WAAROM DE DATA IS INGEBAKKEN: de FPL API stuurt geen CORS-headers
(cross-origin-resource-policy: same-origin) en een gepubliceerd artifact heeft een
strikte CSP die elke externe host blokkeert. Een browserpagina kan de data dus nooit
zelf ophalen. Daarom server-side ophalen, inbakken, en per blok tonen hoe oud het is.

BRONNEN PER VELD (Justins eis: nul verzonnen data)
  prijzen, ownership, minuten, starts, set-pieces, blessures, fixtures, FDR
      -> officiele FPL API /bootstrap-static/ en /fixtures/
  xG, goals-vs-xG, shots, conversie, xG per shot (spelers)
      -> Opta via theanalyst.com, tabblad PLAYERS > Attacking (state/opta_raw.tsv)
  xGF / xGA per club
      -> Opta via theanalyst.com, tabblad TABLE > EXPECTED (state/opta_teams.tsv)
  promovendi COV/HUL/IPS
      -> Championship 25/26 eindstand, omgerekend (zie opta.py)
  verwachte goals + clean sheet% per fixture
      -> BEREKEND uit bovenstaande Opta-cijfers, formule in opta.py
  verwachte punten per speler per gameweek
      -> ons eigen rekenmodel (model.py), uitgelegd en getoetst in docs/REKENMODEL.md

Gebruik:
  python3 dashboard.py [--out pad.html]
"""
import hashlib, json
import re
import unicodedata, os, argparse, urllib.request, sys
from datetime import date, datetime, timezone, timedelta
from collections import defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fpl_net import haal_json
import opta as OPTA
import bronnen as BRONNEN
import chips as CHIPS
import model as MODEL


def _getal(v, standaard=0.0):
    """De FPL API levert sommige velden als tekst ("0", "12.4"). Netjes omzetten."""
    try:
        return round(float(v), 2)
    except (TypeError, ValueError):
        return standaard

def speelkans_van(status, kans):
    """FPL laat de kans leeg bij wie gewoon fit is. Leeg betekent dus 100, en geen 0."""
    if kans is not None:
        return _getal(kans)
    return {"a": 100.0, "d": 50.0}.get(status, 0.0)


def _oud(datum, vandaag, dagen):
    """Is een met de hand ingevoerde datum (JJJJ-MM-DD) ouder dan zoveel dagen? Geen datum telt als oud."""
    try:
        return (vandaag - date.fromisoformat(str(datum)[:10])).days > dagen
    except ValueError:
        return True


def verse_blessures(b, vandaag):
    """De handmatige blessurelijst telt twee weken. Daarna weet FPL het beter, en een oude lijst
    zet fitte spelers op de blessurelijst. Met een einddatum telt een regel tot die dag."""
    lijst = next((x.get("opgehaald") for x in b.get("_bronnen", []) if x.get("aantal", 0) > 1), None)
    return {**b, "officieel_pl": [] if _oud(lijst, vandaag, 14) else b.get("officieel_pl", []),
            "los_geverifieerd": [x for x in b.get("los_geverifieerd", []) if not _oud(x.get("uit_tot"), vandaag, 0)],
            "schorsingen": [x for x in b.get("schorsingen", []) if not _oud(x.get("tot"), vandaag, 0)]}


def verse_starters(s, vandaag):
    """Een handmatige rol telt vier weken. Daarna zeggen de gespeelde minuten meer."""
    return {**s, "spelers": {k: v for k, v in (s.get("spelers") or {}).items() if not _oud(v.get("datum"), vandaag, 28)}}


BASE = "https://fantasy.premierleague.com/api"
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)"
HERE = os.path.dirname(os.path.abspath(__file__))
STATE = os.path.join(HERE, "state")


def _komma(v):
    """FPL levert xG en xA als tekst ("2.46"). Zonder deze omzetting worden het
    strings in de JSON en rekent de pagina er niet mee — dan staat er stil 0,0."""
    if v is None or v == "":
        return None
    try:
        return round(float(v), 2)
    except (TypeError, ValueError):
        return None


def _lees(naam, standaard=None):
    """Een optioneel gegevensbestand inlezen zonder de hele bouw te riskeren.

    Deze bestanden werden ingelezen met een simpele bestaat-controle. Maar een
    ophaalscript dat halverwege afbreekt laat een half geschreven bestand
    achter: het bestaat, en json.load klapt erop. Dan valt de hele bouw om op
    een bron die niet eens noodzakelijk is — precies wat er op GitHub gebeurde
    nadat de odds waren mislukt. Kapot is nu hetzelfde als afwezig, met een
    melding zodat het niet stil gebeurt.
    """
    pad = os.path.join(STATE, naam)
    if not os.path.exists(pad):
        return standaard
    try:
        return json.load(open(pad, encoding="utf-8"))
    except Exception as ex:
        print("  LET OP: %s is onleesbaar (%s) — wordt overgeslagen"
              % (naam, str(ex)[:80]))
        return standaard


# Hoeveel gameweeks vooruit we zoeken naar het beste moment voor een chip. Verder
# vooruit zegt een voorspelling weinig, en elke week extra kost bouwtijd.
CHIPVENSTER = 8

# Clubkleuren voor de shirts op het veld: [hoofdkleur, accent].
# Overgenomen van de officiele tenues 26/27.
CLUBKLEUR = {
    "ARS": ["#EF0107", "#FFFFFF"], "AVL": ["#95BFE5", "#670E36"], "BOU": ["#DA291C", "#000000"],
    "BRE": ["#E30613", "#FFFFFF"], "BHA": ["#0057B8", "#FFCD00"], "CHE": ["#034694", "#FFFFFF"],
    "COV": ["#59CBE8", "#FFFFFF"], "CRY": ["#1B458F", "#C4122E"], "EVE": ["#003399", "#FFFFFF"],
    "FUL": ["#FFFFFF", "#000000"], "HUL": ["#F5A12D", "#000000"], "IPS": ["#3A64A3", "#FFFFFF"],
    "LEE": ["#FFFFFF", "#1D428A"], "LIV": ["#C8102E", "#00B2A9"], "MCI": ["#6CABDD", "#1C2C5B"],
    "MUN": ["#DA291C", "#FBE122"], "NEW": ["#241F20", "#FFFFFF"], "NFO": ["#DD0000", "#FFFFFF"],
    "SUN": ["#EB172B", "#FFFFFF"], "TOT": ["#FFFFFF", "#132257"],
}


def get(u):
    return haal_json(u, {"User-Agent": UA})


def try_get(u):
    try:
        return get(u)
    except Exception:
        return None


def _last_sunday(y, m):
    d = datetime(y, m, 31)
    while d.weekday() != 6:
        d -= timedelta(days=1)
    return d


def to_nl(dt):
    a = _last_sunday(dt.year, 3).replace(hour=1, tzinfo=timezone.utc)
    b = _last_sunday(dt.year, 10).replace(hour=1, tzinfo=timezone.utc)
    return dt.astimezone(timezone(timedelta(hours=2 if a <= dt < b else 1)))


def nl_datum(t):
    """vr 1 jan 19:30"""
    return "%s %d %s %s" % ("ma di wo do vr za zo".split()[t.weekday()], t.day,
                            "jan feb mrt apr mei jun jul aug sep okt nov dec".split()[t.month - 1], t.strftime("%H:%M"))


def build():
    now = datetime.now(timezone.utc)
    bs = get(BASE + "/bootstrap-static/")
    fixtures = get(BASE + "/fixtures/")
    ids = {}
    p = os.path.join(STATE, "ids.json")
    if os.path.exists(p):
        ids = json.load(open(p, encoding="utf-8"))
    entry_id, league_id = ids.get("entry_id"), ids.get("league_id")

    teams = {t["id"]: t for t in bs["teams"]}
    sn = {t["id"]: t["short_name"] for t in bs["teams"]}
    pos = {x["id"]: x["singular_name_short"] for x in bs["element_types"]}
    ev = next((e for e in bs["events"] if e.get("is_next")), None) \
        or next((e for e in bs["events"] if not e.get("finished")), bs["events"][0])
    gw = ev["id"]
    deadline = datetime.fromisoformat(ev["deadline_time"].replace("Z", "+00:00"))
    alle_gws = list(range(gw, 39))

    # ---- Opta-laag ----
    O = OPTA.bouw(alle_gws)
    teamdata, spelers_opta, fx_proj = O["teams"], O["spelers"], O["fixture_proj"]

    # ---- Blessurelaag ----------------------------------------------------
    # FPL's eigen statusveld miste op 14-08-2026 zeventien van de tweeenveertig
    # spelers op de officiele Premier League-blessurepagina. Deze laag corrigeert dat.
    vmp = os.path.join(STATE, "vorm.json")
    vormdata = _lees("vorm.json", {}) or {}

    stp = os.path.join(STATE, "stand.json")
    stand = _lees("stand.json", {}) or {}

    arp = os.path.join(STATE, "league_archief.json")
    archief = _lees("league_archief.json", {}) or {}

    blp = os.path.join(STATE, "blessures.json")
    vandaag = datetime.now(timezone.utc).date()
    blessures = verse_blessures(_lees("blessures.json", {}) or {}, vandaag)

    def _nrm(x):
        x = unicodedata.normalize("NFKD", x or "").encode("ascii", "ignore").decode().lower()
        return set(re.sub(r"[^a-z ]", " ", x).split())

    bl_index = {}
    for r in blessures.get("officieel_pl", []):
        bl_index.setdefault(r["club"], []).append(("blessure", r["speler"], r["blessure"], None))
    for r in blessures.get("los_geverifieerd", []):
        bl_index.setdefault(r["club"], []).append(("blessure", r["speler"], r["blessure"], r.get("uit_tot")))
    for r in blessures.get("schorsingen", []):
        bl_index.setdefault(r["club"], []).append(("schorsing", r["speler"], "schorsing", r.get("tot")))

    # ---- verwachte starters: overschrijft de minutenschatting waar de rol veranderd is ----
    sp = os.path.join(STATE, "starters.json")
    starters = _lees("starters.json", {"spelers": {}, "clubs": {}, "blessures": {}}) \
               or {"spelers": {}, "clubs": {}, "blessures": {}}
    starters = verse_starters(starters, vandaag)

    # De eindstand van vorig seizoen (momentopname van 14-08-2026). Telt in het model licht
    # mee, en de Opta-cijfers hieronder gaan over die minuten.
    _snap_vorig = {}
    _snappad = os.path.join(STATE, "seizoen_2025_26.json")
    if os.path.exists(_snappad):
        try:
            for pid, v in (json.load(open(_snappad, encoding="utf-8")).get("spelers") or {}).items():
                _snap_vorig[int(pid)] = v
        except Exception as ex:
            print("  LET OP: momentopname vorig seizoen onleesbaar (%s)" % str(ex)[:60])

    # ---- BRONNENKEURING ----
    # Geen bron doet mee zonder controle tegen de levende FPL API.
    keuringen = []
    historie = _lees("historie.json", {}) or {}
    _hi_uur = BRONNEN._leeftijd_uur(historie.get("opgehaald"))
    keuringen.append({"bron": "FPL-data per gameweek", "ok": bool(historie.get("spelers")),
                      "reden": "" if _hi_uur is None or _hi_uur <= 48 else "%.0f uur oud" % _hi_uur,
                      "leeftijd_uur": round(_hi_uur, 1) if _hi_uur is not None else None,
                      "dekking": len(historie.get("spelers") or {})})
    _od = _lees("odds.json", {}) or {}
    if _od.get("per_club"):
        _od_uur = BRONNEN._leeftijd_uur(_od.get("_opgehaald"))
        keuringen.append({"bron": "bookmakers (%s)" % (_od.get("_bron") or "").split(" — ")[0],
                          "ok": _od_uur is None or _od_uur <= 120,
                          "reden": "" if (_od_uur is None or _od_uur <= 120)
                                   else "%.0f uur oud" % _od_uur,
                          "leeftijd_uur": round(_od_uur, 1) if _od_uur is not None else None,
                          "dekking": len(_od["per_club"])})
    _tx = _lees("team_xg.json", {}) or {}
    if _tx.get("per_club"):
        _tx_uur = BRONNEN._leeftijd_uur(_tx.get("opgehaald"))
        keuringen.append({"bron": "xG dit seizoen (football-data.co.uk)",
                          "ok": _tx_uur is None or _tx_uur <= 240,
                          "reden": "" if (_tx_uur is None or _tx_uur <= 240) else "%.0f uur oud" % _tx_uur,
                          "leeftijd_uur": round(_tx_uur, 1) if _tx_uur is not None else None,
                          "dekking": len(_tx["per_club"])})
    # Onside telt niet mee: het is de onafhankelijke controle op ons eigen model.
    onside = _lees("xp_onside.json", {}) or {}
    if onside.get("spelers"):
        _ko = BRONNEN.keur_spelerbron("Onside", onside, bs, min_dekking=200)
        if _ko.ok and onside.get("gw") != alle_gws[0]:
            _ko.ok, _ko.reden = False, "gaat over GW%s" % onside.get("gw")
        keuringen.append(_ko.dict())
    onside = onside.get("spelers", {}) if onside.get("spelers") and _ko.ok else {}
    for k in keuringen:
        print("  Bron %-24s %s%s" % (k["bron"], "toegelaten" if k["ok"] else "GEWEIGERD",
                                     (" - " + k["reden"]) if k["reden"] else ""))

    # ---- verwachte punten: ons eigen rekenmodel (model.py) ----
    leer = MODEL.lees_leer()
    xp = MODEL.alle_spelers(leer, bs, historie, fx_proj, alle_gws, teamdata, _snap_vorig, vandaag,
                            {k: float(v["minuten_factor"]) for k, v in (starters.get("spelers") or {}).items()},
                            (_lees("minuten_invoer.json", {}) or {}).get("per_gw"))

    # ---- spelersdatabase met projectie PER gameweek ----
    db = []
    for e in bs["elements"]:
        P = pos[e["element_type"]]
        club = sn[e["team"]]
        m = xp[e["id"]]
        mins = e.get("minutes") or 0
        p90 = (e.get("total_points") or 0) / mins * 90.0 if mins >= 450 else 0.0
        ov = starters.get("spelers", {}).get("%s|%s" % (e["web_name"], club))
        min_bron = {"reden": ov["reden"], "bron": ov["bron"], "datum": ov.get("datum")} if ov else None
        st = e.get("status", "a")
        op = spelers_opta.get(e["id"])
        db.append({
            "id": e["id"], "n": e["web_name"], "t": club, "tid": e["team"], "p": P,
            # fotocode van de Premier League zelf; de pagina bouwt er de foto-URL uit
            "code": e.get("code"),
            "c": e["now_cost"] / 10.0, "tp": e["total_points"],
            "ppg": float(e["points_per_game"] or 0), "p90": round(p90, 2),
            "own": float(e["selected_by_percent"] or 0),
            "min": e.get("minutes") or 0, "st": e.get("starts") or 0,
            "g": e["goals_scored"], "a": e["assists"],
            # Opta-cijfers gaan over 2025/26 en moeten dus door DAT aantal
            # duels gedeeld worden, niet door de duels van dit seizoen. Zonder
            # dit kreeg Haaland straks 25,39 xG over drie duels toebedeeld.
            "o_min": (_snap_vorig.get(e["id"], {}).get("minutes") or 0),
            "status": st, "news": (e.get("news") or "")[:110],
            # FPL's eigen speelkans. Zit al in de verwachte punten.
            "speelkans": speelkans_van(st, e.get("chance_of_playing_next_round")),
            "tin": e.get("transfers_in_event", 0), "tout": e.get("transfers_out_event", 0),
            # Prijsverandering. FPL publiceert sinds dit seizoen zelf een
            # voortgangsmeter (price_change_percent): hoe ver een speler is
            # richting de volgende stijging of daling. Dat is de officiele
            # bron; de exacte drempel houdt FPL geheim. We nemen hem over
            # zoals hij is en verzinnen er zelf geen kans bij.
            "pcp": _getal(e.get("price_change_percent")),
            "cc_gw": e.get("cost_change_event", 0),
            "cc_start": e.get("cost_change_start", 0),
            "dc": e.get("defensive_contribution") or 0,
            "dc90": round(float(e.get("defensive_contribution_per_90") or 0), 1),
            "cbi": e.get("clearances_blocks_interceptions") or 0,
            "tkl": e.get("tackles") or 0, "rec": e.get("recoveries") or 0,
            "bonus": e.get("bonus") or 0, "bps": e.get("bps") or 0,
            # per-90-cijfers: Justin wil verwachte goals per wedstrijd, niet per seizoen
            "xa": round(float(e.get("expected_assists") or 0), 2),
            "gc": e.get("goals_conceded") or 0,
            "geel": e.get("yellow_cards") or 0, "rood": e.get("red_cards") or 0,
            "drempel": 10 if P == "DEF" else (0 if P == "GKP" else 12),
            "eig_n": round(float(e["selected_by_percent"] or 0) / 100.0 * (bs.get("total_players") or 1)),
            "pen": e.get("penalties_order"), "cor": e.get("corners_and_indirect_freekicks_order"),
            "dfk": e.get("direct_freekicks_order"),
            "gw": m["gw"],
            # hoe het cijfer van de eerste gameweek waarin hij meedoet is opgebouwd
            "opbouw": m["opbouw"],
            # kans op een goal, een goal of assist en tien punten, per gameweek (aanvoerderskeuze)
            "kansen": m["kansen"],
            "minf": round(m["minuten"] / 90.0, 2), "minbron": min_bron,
            "projbron": "eigen model",
            "cpmin": round(m["minuten"]),
            "ps": round(m["speelt"] * 100), "p60": round(m["zestig"] * 100),
            # Ter controle, telt niet mee: Onside en de verwachting van FPL zelf.
            "onside": (onside.get(str(e["id"])) or {}).get("xp"),
            "epn": _getal(e.get("ep_next")),
            "floor": m["laag"], "ceiling": m["hoog"],
            # ── DIT SEIZOEN, uit FPL zelf ─────────────────────────────────
            # De Opta-velden hieronder gaan over VORIG seizoen: Haaland staat er
            # met 25,39 xG over 2953 minuten. Dat is precies wat je wilt zien om
            # een patroon te herkennen, en precies wat je NIET wilt zien als je
            # vraagt hoe iemand er nu voor staat.
            #
            # FPL publiceert die cijfers zelf voor het lopende seizoen, inclusief
            # per-90-varianten. Geen scraper nodig, en het is de bron waar de
            # punten ook vandaan komen — dus per definitie consistent met de rest.
            #
            # Deze velden beginnen met s van "seizoen"; de Opta-velden met o.
            "smin": e.get("minutes") or 0,
            "sst": e.get("starts") or 0,
            "sg": e.get("goals_scored") or 0,
            "sa": e.get("assists") or 0,
            "spt": e.get("total_points") or 0,
            "sxg": _komma(e.get("expected_goals")),
            "sxa": _komma(e.get("expected_assists")),
            "sxgi": _komma(e.get("expected_goal_involvements")),
            "sxgc": _komma(e.get("expected_goals_conceded")),
            "sxg90": _komma(e.get("expected_goals_per_90")),
            "sxa90": _komma(e.get("expected_assists_per_90")),
            "sxgi90": _komma(e.get("expected_goal_involvements_per_90")),
            "sdc90": _komma(e.get("defensive_contribution_per_90")),
            # goals boven of onder verwachting, dit seizoen
            "sgxg": (round((e.get("goals_scored") or 0) - _komma(e.get("expected_goals")), 2)
                     if _komma(e.get("expected_goals")) is not None else None),
            "sbonus": e.get("bonus") or 0,
            "sbps": e.get("bps") or 0,
            "scs": e.get("clean_sheets") or 0,

            # Opta-velden: VORIG seizoen, alleen aanwezig als er een match was
            "oxg": op["xg"] if op else None,
            "ogxg": op["g_min_xg"] if op else None,
            "oshots": op["shots"] if op else None,
            "oxgs": op["xg_per_shot"] if op else None,
            "oconv": op["conv"] if op else None,
        })
    dbmap = {d["id"]: d for d in db}

    # ---- fixture ticker: FDR + xG + clean sheet, alle gameweeks ----
    ticker = []
    for tid, club in sn.items():
        cellen = {}
        for g in alle_gws:
            cs = fx_proj.get(club, {}).get(g, [])
            cellen[g] = [{"opp": c["opp"], "h": c["thuis"], "fdr": c["fdr"],
                          "xg": c["xg"], "xga": c.get("xga"), "cs": c["cs"],
                          "bronxg": c.get("bronxg"), "broncs": c.get("broncs"),
                          "bron": c.get("bron", "model"),
                          "eigen_xg": c.get("eigen_xg"), "eigen_cs": c.get("eigen_cs"),
                          "kick": c.get("kick")} for c in cs]
        td = teamdata.get(club, {})
        ticker.append({"team": club, "cellen": cellen,
                       "xgf": td.get("xgf"), "xga": td.get("xga"),
                       "bron": td.get("bron"), "toelichting": td.get("toelichting")})

    # ---- mijn squad ----
    squad, picks_gw, entry_meta = [], None, None
    # Een nog niet bevestigd concept voor DEZE gameweek gaat voor op de laatst
    # bevestigde picks. Zonder dit toont het dashboard tijdens een openstaande
    # wildcard nog altijd het oude elftal, want de API kent de draft niet.
    _concept = False
    _tp0 = os.path.join(STATE, "team.json")
    if os.path.exists(_tp0):
        try:
            if int((json.load(open(_tp0, encoding="utf-8")) or {}).get("concept_gw") or 0) == gw:
                _concept = True
                print("  Concept voor GW%d uit team.json gaat voor op de bevestigde picks" % gw)
        except Exception:
            pass
    if entry_id and not _concept:
        entry_meta = try_get("%s/entry/%s/" % (BASE, entry_id))
        for g in (gw - 1, gw):
            if g < 1:
                continue
            pk = try_get("%s/entry/%s/event/%d/picks/" % (BASE, entry_id, g))
            # Free Hit: dat team geldt maar één gameweek. Na de deadline staat je
            # gewone team er weer, met de bank en teamwaarde van daarvoor. Was
            # gameweek g een Free Hit, dan nemen we de picks van g-1 over.
            if g < gw and pk and pk.get("active_chip") == "freehit" and g > 1:
                vorig = try_get("%s/entry/%s/event/%d/picks/" % (BASE, entry_id, g - 1))
                if vorig and vorig.get("picks"):
                    print("  GW%d was een Free Hit: team van GW%d teruggezet" % (g, g - 1))
                    eh = vorig.get("entry_history") or {}
                    if entry_meta is not None and eh.get("bank") is not None:
                        entry_meta["last_deadline_bank"] = eh.get("bank")
                        if eh.get("value") is not None:
                            entry_meta["last_deadline_value"] = eh.get("value")
                    pk = vorig
            if pk and pk.get("picks"):
                squad = [dict(dbmap[x["element"]], slot=x["position"],
                              cap=x["multiplier"] >= 2, vice=bool(x.get("is_vice_captain")))
                         for x in pk["picks"] if x["element"] in dbmap]
                picks_gw = g
    if _concept and entry_id and entry_meta is None:
        entry_meta = try_get("%s/entry/%s/" % (BASE, entry_id))
    if not squad:
        tp = os.path.join(STATE, "team.json")
        if os.path.exists(tp):
            tj = json.load(open(tp, encoding="utf-8"))
            # De aanvoerder stond alleen in een `rol`-veld per speler. Wordt het
            # bestand met de hand bijgewerkt en schrijft iemand hem bovenaan als
            # "aanvoerder": "Haaland", dan zag het dashboard geen aanvoerder en
            # rekende het de hele gameweek zonder dubbele punten. Nu tellen beide
            # schrijfwijzen, met het rolveld als de sterkste.
            _capnaam = (tj.get("aanvoerder") or "").lower()
            _vicenaam = (tj.get("vice") or "").lower()
            n = 1
            for grp in ("basis", "bank"):
                for pl in tj.get(grp, []) or []:
                    d = next((x for x in db if x["n"].lower() == pl["naam"].lower()
                              and x["t"] == pl["club"]), None)
                    if d:
                        nm = (pl.get("naam") or "").lower()
                        squad.append(dict(
                            d, slot=n,
                            cap=(pl.get("rol") == "captain") or (bool(_capnaam) and nm == _capnaam),
                            vice=(pl.get("rol") == "vice-captain") or (bool(_vicenaam) and nm == _vicenaam)))
                    n += 1
            if not any(p.get("cap") for p in squad):
                print("  LET OP: geen aanvoerder in team.json — zet 'rol': 'captain' "
                      "bij een speler of 'aanvoerder': '<naam>' bovenaan het bestand")

    # ---- mini-league ----
    league = None
    if league_id:
        stz = try_get("%s/leagues-classic/%s/standings/" % (BASE, league_id))
        if stz:
            res = stz["standings"]["results"]
            nieuw = stz.get("new_entries", {}).get("results", [])
            league = {"naam": stz["league"]["name"],
                      "rijen": [{"entry": r["entry"], "rank": r["rank"], "team": r["entry_name"],
                                 "manager": r["player_name"], "totaal": r["total"],
                                 "gw": r["event_total"], "ik": r["entry"] == entry_id}
                                for r in res],
                      "nieuw": [{"team": r.get("entry_name"),
                                 "manager": ("%s %s" % (r.get("player_first_name", ""),
                                                        r.get("player_last_name", ""))).strip(),
                                 "ik": r.get("entry") == entry_id} for r in nieuw]}
            if res and gw > 1:
                own, cap, n = defaultdict(int), defaultdict(int), 0
                for r in res:
                    pk = try_get("%s/entry/%s/event/%d/picks/" % (BASE, r["entry"], gw - 1))
                    if not pk:
                        continue
                    n += 1
                    # volledige teamsheet per rivaal, zodat je erop kunt klikken
                    rij = next((x for x in league["rijen"] if x.get("team") == r["entry_name"]), None)
                    if rij is not None:
                        rij["squad"] = [{"n": dbmap[x["element"]]["n"], "t": dbmap[x["element"]]["t"],
                                         "p": dbmap[x["element"]]["p"], "c": dbmap[x["element"]]["c"],
                                         "bank": x["position"] > 11, "cap": x["multiplier"] >= 2}
                                        for x in pk["picks"] if x["element"] in dbmap]
                        rij["chip"] = pk.get("active_chip")
                    for x in pk["picks"]:
                        if x["position"] <= 11:
                            own[x["element"]] += 1
                        if x["multiplier"] >= 2:
                            cap[x["element"]] += 1
                # ── Awards: wie deed wat goed of fout in de afgelopen ronde ──
                # Alles hieronder komt uit de werkelijke picks van elke manager
                # plus de live puntenstand van die gameweek. Niets geschat.
                gwlive = try_get("%s/event/%d/live/" % (BASE, gw - 1)) or {}
                punten = {e["id"]: e["stats"]["total_points"] for e in gwlive.get("elements", [])}
                mins = {e["id"]: e["stats"]["minutes"] for e in gwlive.get("elements", [])}
                deelnemers = []
                for r in res:
                    pk = try_get("%s/entry/%s/event/%d/picks/" % (BASE, r["entry"], gw - 1))
                    hist = try_get("%s/entry/%s/history/" % (BASE, r["entry"]))
                    if not pk:
                        continue
                    xi = [x for x in pk["picks"] if x["position"] <= 11]
                    bank = [x for x in pk["picks"] if x["position"] > 11]
                    capp = next((x for x in pk["picks"] if x["multiplier"] >= 2), None)
                    vice = next((x for x in pk["picks"] if x.get("is_vice_captain")), None)
                    hev = (hist or {}).get("current", [])
                    dezeGw = next((h for h in hev if h["event"] == gw - 1), {})
                    vorige = next((h for h in hev if h["event"] == gw - 2), None)
                    # Bankpunten: wat er op de bank bleef liggen. Met een Bench
                    # Boost telden die punten juist WEL mee — dan is het geen
                    # gemiste kans maar de opbrengst van je chip. Beide getallen
                    # apart houden, want het is hetzelfde cijfer met een
                    # tegenovergestelde betekenis.
                    chip_actief = pk.get("active_chip")
                    bankpt = sum(punten.get(x["element"], 0) for x in bank
                                 if mins.get(x["element"], 0) > 0)
                    capId = capp["element"] if capp else None
                    besteXIpt = max((punten.get(x["element"], 0) for x in xi), default=0)
                    deelnemers.append({
                        "team": r["entry_name"], "manager": r["player_name"],
                        "ik": r["entry"] == entry_id,
                        "punten": dezeGw.get("points"),
                        "rang": r["rank"], "vorige_rang": r.get("last_rank"),
                        "transfers": dezeGw.get("event_transfers", 0),
                        "hits": dezeGw.get("event_transfers_cost", 0),
                        # gemist = op de bank blijven liggen; opbrengst = door de chip
                        # alsnog binnengehaald. Nooit allebei tegelijk.
                        "bankpunten": 0 if chip_actief == "bboost" else bankpt,
                        "bank_opbrengst": bankpt if chip_actief == "bboost" else 0,
                        "chip": chip_actief,
                        "cap": dbmap[capId]["n"] if capId in dbmap else None,
                        "cap_punten": punten.get(capId, 0) if capId else 0,
                        "beste_mogelijk": besteXIpt,
                        "vice": dbmap[vice["element"]]["n"] if vice and vice["element"] in dbmap else None,
                        "xi": [x["element"] for x in xi],
                        "alle15": [x["element"] for x in pk["picks"]],
                        "waarde": (dezeGw.get("value") or 0) / 10.0,
                        "opDeBank": (dezeGw.get("bank") or 0) / 10.0,
                    })
                if deelnemers:
                    # hoe uniek is elke selectie binnen deze league?
                    # Uniek betekent: niemand anders in de league HEEFT hem.
                    # Dit telde alleen de basiselftallen, dus stond White als
                    # differential terwijl drie anderen hem op de bank hadden.
                    # Voor het bezit tellen alle vijftien; voor de punten telt
                    # alleen wie hem ook opstelde.
                    tel = defaultdict(int)
                    for d in deelnemers:
                        for pid in set(d["alle15"]):
                            tel[pid] += 1
                    for d in deelnemers:
                        eigen = [pid for pid in d["xi"] if tel[pid] == 1]
                        d["uniek"] = len(eigen)
                        d["uniek_punten"] = sum(punten.get(pid, 0) for pid in eigen)
                        # wie die spelers zijn: een aantal zonder namen zegt niets
                        d["uniek_namen"] = sorted(
                            [{"n": dbmap[pid]["n"], "t": dbmap[pid]["t"],
                              "pt": punten.get(pid, 0)} for pid in eigen if pid in dbmap],
                            key=lambda x: -x["pt"])
                        d["gemist"] = max(0, d["beste_mogelijk"] * 2 - d["cap_punten"] * 2) \
                            if d["cap_punten"] < d["beste_mogelijk"] else 0
                        # de beste speler in zijn elftal, zodat de blunder een
                        # naam krijgt in plaats van alleen een getal
                        besteId = max(d["xi"], key=lambda pid: punten.get(pid, 0), default=None)
                        d["beste_naam"] = dbmap[besteId]["n"] if besteId in dbmap else None
                    # ── Extra cijfers voor een gameweek-terugblik ────────
                    # Alles hieronder komt uit dezelfde picks; niets geschat.
                    aantal_m = len(deelnemers)
                    top_punten = max((d["punten"] or 0) for d in deelnemers)
                    for d in deelnemers:
                        eigen15 = set(d["alle15"])
                        xi_set = set(d["xi"])
                        # hoe erg leunde hij op één club?
                        clubtel = defaultdict(int)
                        for pid in d["xi"]:
                            if pid in dbmap:
                                clubtel[dbmap[pid]["t"]] += 1
                        if clubtel:
                            club, n_club = max(clubtel.items(), key=lambda kv: kv[1])
                            d["club_zwaar"] = {"club": club, "n": n_club,
                                               "punten": sum(punten.get(pid, 0) for pid in d["xi"]
                                                             if pid in dbmap and dbmap[pid]["t"] == club)}
                        # de gok die uitpakte: laagst bezeten speler in zijn XI
                        # die wel scoorde, gemeten binnen deze league
                        kans = [(tel[pid], punten.get(pid, 0), pid) for pid in d["xi"] if pid in dbmap]
                        kans = [k for k in kans if k[1] >= 6]
                        if kans:
                            kans.sort(key=lambda k: (k[0], -k[1]))
                            bez, pt_, pid = kans[0]
                            d["gok"] = {"n": dbmap[pid]["n"], "t": dbmap[pid]["t"],
                                        "pt": pt_, "bezit": bez, "van": aantal_m}
                        # achterstand op de nummer 1 van de week
                        d["achterstand"] = top_punten - (d["punten"] or 0)
                        # hoeveel van zijn elftal deelde hij met de rest?
                        gedeeld_tot = sum(tel[pid] - 1 for pid in eigen15 if pid in tel)
                        d["gelijkenis"] = round(gedeeld_tot / max(1, (aantal_m - 1) * 15) * 100)
                        # wie op zijn bank scoorde het hardst (los van chip)
                        bankp = [(punten.get(pid, 0), pid) for pid in eigen15 - xi_set]
                        if bankp:
                            bankp.sort(reverse=True)
                            pt_, pid = bankp[0]
                            if pid in dbmap:
                                d["bank_top"] = {"n": dbmap[pid]["n"], "pt": pt_}
                    # welke speler had bijna iedereen, en wat deed hij?
                    if tel:
                        meest = max(tel.items(), key=lambda kv: kv[1])
                        if meest[0] in dbmap and meest[1] > 1:
                            league["template"] = {
                                "n": dbmap[meest[0]]["n"], "t": dbmap[meest[0]]["t"],
                                "bezit": meest[1], "van": aantal_m,
                                "pt": punten.get(meest[0], 0)}
                    # de sterkste speler die NIEMAND had
                    had_iemand = set(tel)
                    gemist_all = [(v, k) for k, v in punten.items()
                                  if k not in had_iemand and k in dbmap and v >= 6]
                    if gemist_all:
                        gemist_all.sort(reverse=True)
                        pt_, pid = gemist_all[0]
                        league["niemand_had"] = {"n": dbmap[pid]["n"], "t": dbmap[pid]["t"], "pt": pt_}
                    league["awards_gw"] = gw - 1
                    league["deelnemers"] = deelnemers
                if n:
                    eo = [{"n": dbmap[pid]["n"], "t": dbmap[pid]["t"], "p": dbmap[pid]["p"],
                           "eo": round(100.0 * (c + cap[pid]) / n),
                           "capt": round(100.0 * cap[pid] / n),
                           "wereld": dbmap[pid]["own"],
                           "mijn": any(s["id"] == pid for s in squad)}
                          for pid, c in own.items() if pid in dbmap]
                    eo.sort(key=lambda x: -x["eo"])
                    league["eo"], league["eo_n"], league["eo_gw"] = eo[:24], n, gw - 1

    # ---- seizoenslaag: momentopname 25/26 naast de live cijfers ----
    gespeeld = sum(1 for x in bs["events"] if x.get("finished"))
    snp = os.path.join(STATE, "seizoen_2025_26.json")
    _vorig = {}
    if os.path.exists(snp):
        _sn = json.load(open(snp, encoding="utf-8"))
        for pid, r in _sn.get("spelers", {}).items():
            mn = r.get("minutes") or 0
            _vorig[pid] = {
                "tp": r.get("total_points"), "min": mn, "st": r.get("starts"),
                "g": r.get("goals_scored"), "a": r.get("assists"),
                "xg": r.get("expected_goals"), "xa": r.get("expected_assists"),
                "dc": r.get("defensive_contribution"), "cbi": r.get("clearances_blocks_interceptions"),
                "tkl": r.get("tackles"), "rec": r.get("recoveries"),
                "bonus": r.get("bonus"), "bps": r.get("bps"),
                "cs": r.get("clean_sheets"), "gc": r.get("goals_conceded"),
                "geel": r.get("yellow_cards"), "rood": r.get("red_cards"),
                "ppg": r.get("points_per_game")}

    # ---- blessurelaag over de FPL-status heen ----
    extern_geflagd = 0
    for d0 in db:
        for soort, naam, wat, tot in bl_index.get(d0["t"], []):
            if _nrm(naam) & _nrm(d0["n"]):
                d0["extern"] = {"soort": soort, "wat": wat, "tot": tot,
                                "bron": "Premier League" if soort == "blessure" else "FPL"}
                if d0["status"] == "a" and not d0["news"]:
                    extern_geflagd += 1
                    d0["status"] = "d"          # twijfel; FPL wist het nog niet
                    d0["news"] = "%s (%s) — niet gemeld door FPL, wel op de officiele PL-blessurepagina" % (
                        wat, soort)
                break

    def _gwv(speler, g):
        """Waarde voor gameweek g. De sleutels van 'gw' zijn hier nog ints;
        pas na de JSON-serialisatie worden het strings. Beide afvangen."""
        d = speler.get("gw") or {}
        v = d.get(g)
        return v if v is not None else (d.get(str(g)) or 0)

    # ── Zware berekeningen hergebruiken ──────────────────────────────────
    # De verversing bouwt twee keer: eerst het dashboard, dan het nieuws
    # erbij, dan opnieuw. De tweede keer verandert alleen dat nieuws, maar het
    # hele optimalisatiewerk werd toch overgedaan — vier minuten die nergens
    # toe leiden. Dit legt de uitkomst vast onder een vingerafdruk van de
    # invoer; verandert er iets aan de projecties, de selectie of het budget,
    # dan wordt er gewoon opnieuw gerekend.
    import hashlib as _hl
    # De vingerafdruk hing aan de berekende projecties van alle spelers. Die
    # verschuiven tijdens een speelronde elke minuut een beetje (minuten en
    # punten van vandaag stromen het eigen model in), waardoor de tweede
    # bouw van dezelfde ronde nooit de cache raakte en op GitHub in de
    # tijdslimiet liep. Nu hangt hij aan wat de zware sommen werkelijk
    # sturen: de gameweek, je selectie en bank, en de INHOUD van de
    # bronnen van het model (zonder hun ophaalstempel).
    def _bronvinger(naam):
        d = _lees(naam, {}) or {}
        d = {k: v for k, v in d.items() if k not in ("_opgehaald", "opgehaald", "_bijgewerkt")}
        return _hl.sha1(json.dumps(d, sort_keys=True, default=str).encode()).hexdigest()
    _vinger = _hl.sha1(json.dumps({
        "gw": gw,
        "squad": sorted(x["id"] for x in squad) if squad else [],
        "bank": (entry_meta or {}).get("last_deadline_bank"),
        "model": [_bronvinger("minutenmodel.json"), _bronvinger("historie.json"), _bronvinger("starters.json")],
        "fit": [[e["id"], e.get("status"), e.get("chance_of_playing_next_round"), e.get("news")]
                for e in bs["elements"] if e.get("status") != "a"],
        "chipvenster": CHIPVENSTER,
        "teams": [_bronvinger("odds.json"), _bronvinger("team_xg.json")],
        "versie": 5,          # eigen rekenmodel (2027-01-01)
    }, sort_keys=True).encode()).hexdigest()
    _cachepad = os.path.join(STATE, "zwaar_cache.json")
    _cache = _lees("zwaar_cache.json", {}) or {}
    _hergebruik = _cache.get("_vinger") == _vinger
    if _hergebruik:
        print("  Zware berekeningen hergebruikt (invoer ongewijzigd)")

    import time as _tijd
    _t0 = _tijd.time()
    def _klok(naam):
        nonlocal _t0
        print("  [%3.0fs] %s" % (_tijd.time() - _t0, naam)); _t0 = _tijd.time()

    # ---- chipteams: wildcard en free hit ----
    # Twee wezenlijk verschillende vragen:
    #   Free Hit  — het team geldt EEN gameweek en verdwijnt daarna. Toekomstige
    #               fixtures doen er niet toe; maximaliseer die ene week.
    #   Wildcard  — het team blijft staan. Optimaliseer over meerdere gameweeks,
    #               anders koop je spelers met een makkelijke openingsweek en een
    #               beroerd programma daarna.
    chipteams = None
    try:
        if _hergebruik and _cache.get("chipteams"):
            chipteams = _cache["chipteams"]
            raise StopIteration
        import bouwer as BW
        budget_nu = ((sum(x["c"] for x in squad) +
                      ((entry_meta or {}).get("last_deadline_bank") or 0) / 10.0)
                     if squad else 100.0)
        chipteams = {"_budget": round(budget_nu, 1), "varianten": {}}
        for sleutel, horizon, naam in (("freehit", 1, "Free Hit"),
                                       ("wildcard5", 5, "Wildcard over 5"),
                                       ("wildcard8", 8, "Wildcard over 8")):
            # Op de hele database met breedte 40 was dit de duurste stap van de
            # bouw. Voorfilteren geeft dezelfde uitkomst (getest in bouwer.py).
            r = BW.bouw(BW.voorfilter(db, gw, horizon), budget_nu, gw, horizon, breedte=24)
            if not r:
                continue
            xp, clubs, ids, kost = r
            sp = [dbmap[i] for i in ids if i in dbmap]
            chipteams["varianten"][sleutel] = {
                "naam": naam, "horizon": horizon,
                "xp": round(xp, 1), "kosten": kost / 10.0, "ids": list(ids),
                "spelers": [{"id": x["id"], "n": x["n"], "t": x["t"], "p": x["p"],
                             "c": x["c"],
                             "gw": {str(g): _gwv(x, g)
                                    for g in range(gw, min(39, gw + max(horizon, 5)))}}
                            for x in sp],
                # per gameweek, zodat je de vorm van het team ziet en niet alleen het totaal
                "per_gw": {str(g): round(sum(_gwv(x, g) for x in sp), 1)
                           for g in range(gw, min(39, gw + max(horizon, 5)))},
            }
        if squad:
            eigen = [dbmap[p_["id"]] for p_ in squad if p_["id"] in dbmap]
            chipteams["eigen_per_gw"] = {
                str(g): round(sum(_gwv(x, g) for x in eigen), 1)
                for g in range(gw, min(39, gw + 8))}

            # ── Wanneer is elke chip het meest waard, en met WELK team? ──
            #
            # Hier zat een echte fout in. Er werd per kandidaat-gameweek wel
            # uitgerekend hoeveel een chip daar zou opleveren, maar alleen het
            # TOTAAL werd bewaard. Het team dat het paneel liet zien was altijd
            # het team voor de huidige gameweek, met de punten van de huidige
            # gameweek. Stond het advies op "wachten tot GW4", dan zag je dus
            # de elf van GW1 met de xP van GW1 — twee getallen die niets met
            # elkaar te maken hadden. Nu bewaren we per gameweek het team dat
            # je in DIE week zou neerzetten, met de punten van DIE week.
            #
            # Tweede fout: het beste elftal werd genomen als "de elf hoogste
            # scores", zonder formatieregels. Dat kan een elftal zonder keeper
            # opleveren en telt dus te hoog — aan beide kanten van de
            # vergelijking. Nu via SOLVER.beste_xi, die 1 keeper, 3-5
            # verdedigers, 2-5 middenvelders en 1-3 aanvallers afdwingt en de
            # aanvoerder dubbel telt, precies zoals FPL het rekent.
            import solver as SOLVER
            import xi_opt as XI

            venster_eind = min(38, gw + CHIPVENSTER - 1)
            kandidaten_gw = list(range(gw, venster_eind + 1))

            # Basislijn voor de Wildcard: niet "je huidige team bevriezen",
            # maar "gewoon doorgaan met je vrije transfers". Anders lijkt elke
            # wildcard veel meer waard dan hij is, want zonder chip zou je die
            # weken ook niet stilzitten. Eén solverrun over het hele venster
            # levert de score per gameweek voor het beste normale pad.
            basis_per_gw = {}
            try:
                bank_nu = ((entry_meta or {}).get("last_deadline_bank") or 0) / 10.0
                gws_basis = [g for g in alle_gws if gw <= g <= min(38, venster_eind + 4)]
                paden = SOLVER.solve(db, eigen, bank_nu, gws_basis, beam=18, max_hits=1)
                if paden:
                    for st in paden[0]["pad"]:
                        basis_per_gw[st["gw"]] = st.get("sc", 0) - st.get("hit", 0)
            except Exception:
                basis_per_gw = {}
            # Lukt de solver niet, dan valt de basislijn terug op je eigen elftal
            # zonder transfers. Dat staat dan ook zo in de uitleg.
            basis_bron = "met normale transfers" if basis_per_gw else "zonder transfers"
            if not basis_per_gw:
                for g3 in range(gw, min(39, venster_eind + 5)):
                    basis_per_gw[g3] = SOLVER.beste_xi(eigen, g3)[0]

            def _team(ids, g_toon, gws_toon):
                """Het team, met de punten van de gameweek waar het advies over gaat."""
                sp = [dbmap[i] for i in ids if i in dbmap]
                sc, xi = SOLVER.beste_xi(sp, g_toon)
                xi_ids = {x["id"] for x in (xi or [])}
                cap = max(xi or sp, key=lambda x: _gwv(x, g_toon))
                return {
                    "ids": list(ids),
                    "formatie": "%d-%d-%d" % (
                        sum(1 for x in (xi or []) if x["p"] == "DEF"),
                        sum(1 for x in (xi or []) if x["p"] == "MID"),
                        sum(1 for x in (xi or []) if x["p"] == "FWD")),
                    "cap": cap["id"],
                    "spelers": [{"id": x["id"], "n": x["n"], "t": x["t"], "p": x["p"],
                                 "c": x["c"], "basis": x["id"] in xi_ids,
                                 # punten van de gameweek waarin je de chip speelt,
                                 # plus het verloop over het venster van de chip
                                 "xp": round(_gwv(x, g_toon), 2),
                                 "gw": {str(g4): round(_gwv(x, g4), 2) for g4 in gws_toon}}
                                for x in sp],
                }

            wanneer = {"freehit": [], "wildcard": []}
            for g2 in kandidaten_gw:
                # Free Hit: geldt precies één gameweek, dus bouwen op die week.
                # Deze lus draait twee bouwopdrachten per gameweek over twaalf
                # gameweeks: vierentwintig volledige optimalisaties. Op de hele
                # database met breedte 25 was dat veruit de duurste stap van de
                # verversing en de reden dat hij op GitHub in de tijdslimiet
                # liep. Voorfilteren geeft dezelfde uitkomst; een smallere
                # breedte kost hier hooguit een paar tienden op een getal dat
                # bedoeld is om weken te vergelijken, niet om op te acteren.
                kand1 = BW.voorfilter(db, g2, [g2])
                r1 = BW.bouw(kand1, budget_nu, g2, 1, breedte=12)
                if r1:
                    # De bouwer maximaliseert de som van vijftien; je stelt er elf
                    # op. Deze pas verschuift bankgeld naar de basis zolang de
                    # echte score stijgt. Zie xi_opt.py.
                    ids1, _v1, _n1 = XI.verbeter(db, r1[2], int(round(budget_nu * 10)), [g2])
                    sp1 = [dbmap[i] for i in ids1 if i in dbmap]
                    chip1 = SOLVER.beste_xi(sp1, g2)[0]
                    eigen1 = SOLVER.beste_xi(eigen, g2)[0]
                    rij = {"gw": g2, "chip": round(chip1, 1), "eigen": round(eigen1, 1)}
                    rij["team"] = _team(ids1, g2, [g2])
                    wanneer["freehit"].append(rij)

                # Wildcard: het team blijft staan, dus bouwen over vijf weken
                # vanaf die gameweek — en vergelijken over diezelfde vijf weken.
                venster = [g for g in range(g2, min(39, g2 + 5))]
                kand5 = BW.voorfilter(db, g2, venster)
                r5 = BW.bouw(kand5, budget_nu, g2, len(venster), breedte=12)
                if r5:
                    ids5, _v5, _n5 = XI.verbeter(db, r5[2], int(round(budget_nu * 10)), venster)
                    sp5 = [dbmap[i] for i in ids5 if i in dbmap]
                    chip5 = sum(SOLVER.beste_xi(sp5, g4)[0] for g4 in venster)
                    basis5 = sum(basis_per_gw.get(g4, 0) for g4 in venster)
                    rij = {"gw": g2, "chip": round(chip5, 1), "eigen": round(basis5, 1),
                           "venster": [venster[0], venster[-1]]}
                    rij["team"] = _team(ids5, g2, venster)
                    wanneer["wildcard"].append(rij)

            chipteams["wanneer"] = wanneer
            chipteams["_venster"] = [kandidaten_gw[0], kandidaten_gw[-1]]
            chipteams["_basis"] = basis_bron
        chipteams["_methode"] = (
            "bouwer.py met een horizon per chip: Free Hit over een gameweek, "
            "Wildcard over vijf en acht. Alle regels gelden: 2-5-5-3, maximaal drie "
            "per club, binnen het budget, en alleen spelers met minstens 45 verwachte "
            "minuten die niet geblesseerd of geschorst zijn.")
    except StopIteration:
        pass
    except Exception as ex:
        import traceback
        print("  LET OP: chipteams mislukt: %s" % str(ex)[:200])
        traceback.print_exc()
        chipteams = {"fout": str(ex)[:200]}
    _klok("chipteams" + (" (uit cache)" if _hergebruik and _cache.get("chipteams") else ""))

    # ---- beste selectie voor hetzelfde budget, als ijkpunt ----
    # ── Hoeveel vrije transfers heb je werkelijk? ────────────────────────
    # De pagina nam aan dat het er één is en telde daarna zelf verder. Dat
    # klopt alleen als je nooit iets hebt overgeslagen of juist extra hebt
    # gedaan. FPL geeft het getal niet rechtstreeks, maar het is exact af te
    # leiden uit je geschiedenis: vanaf gameweek 2 krijg je er elke week één
    # bij, je mag er maximaal vijf sparen, en een Wildcard of Free Hit kost
    # niets: je houdt precies het aantal dat je had, zonder +1 voor die week.
    vrij_nu = None
    if entry_meta:
        hist_eigen = try_get("%s/entry/%s/history/" % (BASE, entry_id)) or {}
        chip_per_gw = {c.get("event"): c.get("name") for c in (hist_eigen.get("chips") or [])}
        eigen_gws = sorted([h for h in (hist_eigen.get("current") or [])],
                           key=lambda h: h.get("event") or 0)
        if eigen_gws:
            v = 1
            for h in eigen_gws:
                g = h.get("event")
                if g == 1:            # vóór de eerste deadline is alles gratis
                    v = 1
                    continue
                chip = chip_per_gw.get(g)
                if chip in ("wildcard", "freehit"):
                    # transfers zijn gratis; je gaat de volgende gameweek in met
                    # hetzelfde aantal gespaarde transfers, dus zonder +1
                    continue
                v = max(1, min(5, v - (h.get("event_transfers") or 0) + 1))
            # de eerstvolgende gameweek levert er nog één op
            laatste = eigen_gws[-1].get("event") or 0
            if chip_per_gw.get(laatste) not in ("wildcard", "freehit"):
                v = max(1, min(5, v))
            vrij_nu = v

    # ---- BUDGET: squadwaarde, verkoopprijzen en overwaarde ----
    # Hier ging het mis. Het dashboard telde overal de HUIDIGE prijzen op en
    # noemde dat je budget. Maar je budget is de som van je VERKOOPprijzen plus
    # je bank, en een verkoopprijs is lager dan de huidige prijs zodra een speler
    # gestegen is: van elke stijging houd je maar de helft. Zie prijzen.py.
    #
    # De API geeft ons `last_deadline_value`, en dat is de squadwaarde bij de
    # VORIGE deadline — niet die van vandaag. Prijzen bewegen elke nacht, dus dat
    # getal loopt altijd achter. Daarom mag team.json een `budget_fpl` dragen:
    # het bedrag dat FPL zelf op de Transfers-pagina toont. Dat is het enige
    # actuele, harde getal dat er is, en het gaat voor op onze eigen som.
    budget_info = None
    if entry_meta:
        _tj = _lees("team.json", {}) or {}
        _bf = _tj.get("budget_fpl") or {}
        _huidig = round(sum(p["c"] for p in squad), 1) if squad else None
        _waarde = (entry_meta.get("last_deadline_value") or 0) / 10.0
        _bank = (entry_meta.get("last_deadline_bank") or 0) / 10.0
        budget_info = {
            "squadwaarde_deadline": round(_waarde, 1),
            "bank": round(_bank, 1),
            "huidige_prijzen": _huidig,
            "bron": "FPL API /entry/%s/ (last_deadline_value + last_deadline_bank)" % entry_id,
            "achterstand": ("last_deadline_value is de waarde bij de vorige deadline; "
                            "prijzen bewegen dagelijks, dus dit loopt achter"),
        }
        # Zelfconsistent: wat je selectie NU kost plus wat er in de bank ligt.
        # Alleen dat laatste getal kunnen we niet zelf bepalen — daarvoor zouden
        # we je aankoopprijzen moeten kennen — dus dat lezen we af bij FPL.
        # Zo blijft het kloppen ook als prijzen 's nachts bewegen: beide kanten
        # schuiven dan mee.
        # De handmatig afgelezen bank uit team.json verslaat de API alleen zolang
        # er sinds het aflezen geen deadline is verstreken. Daarna is
        # last_deadline_bank van de API het hardere getal: dat is precies de bank
        # bij die deadline, mét de transfers die je toen deed. Hier stond de
        # bank op £0,2m van 4 september terwijl FPL na de GW4-deadline £1,7m
        # meldde -- en dan vindt de transferpagina geen enkele route.
        _laatste_deadline = None
        try:
            for _e in bs.get("events", []):
                _d = datetime.fromisoformat(_e["deadline_time"].replace("Z", "+00:00"))
                if _d <= now and (_laatste_deadline is None or _d > _laatste_deadline):
                    _laatste_deadline = _d
        except Exception:
            _laatste_deadline = None
        _bf_vers = True
        if _bf.get("gezien_op") and _laatste_deadline is not None:
            try:
                _bf_vers = datetime.fromisoformat(str(_bf["gezien_op"])[:10]).date() >= _laatste_deadline.date()
            except ValueError:
                _bf_vers = True
        if _bf.get("bank") is not None and _huidig is not None and _bf_vers:
            budget_info.update({
                "bank_nu": float(_bf["bank"]),
                "totaal": round(_huidig + float(_bf["bank"]), 1),
                "gezien_op": _bf.get("gezien_op"),
                "bron": "selectie plus de bank die FPL toont (%s)" % _bf.get("gezien_op", "?"),
                "uitleg": _bf.get("_uitleg"),
            })
        elif _huidig is not None and entry_meta.get("last_deadline_bank") is not None:
            budget_info.update({
                "bank_nu": round(_bank, 1),
                "totaal": round(_huidig + _bank, 1),
                "gezien_op": _laatste_deadline.date().isoformat() if _laatste_deadline else None,
                "bron": "selectie plus de bank bij de laatste deadline (FPL API last_deadline_bank)",
                "uitleg": ("team.json droeg een oudere bank (%s); sinds die datum is er een deadline "
                           "verstreken, dus telt het API-bedrag." % _bf.get("gezien_op", "?")) if _bf.get("bank") is not None else None,
            })
        elif _bf.get("totaal"):
            budget_info.update({
                "totaal": float(_bf["totaal"]),
                "gezien_op": _bf.get("gezien_op"),
                "bron": "afgelezen bij FPL zelf op %s" % _bf.get("gezien_op", "?"),
                "uitleg": _bf.get("_uitleg"),
            })
        else:
            budget_info["totaal"] = round(_waarde + _bank, 1)
        # Je echte verkoopprijzen, uit je eigen transfers bij FPL. Zonder die
        # lijst blijft `verkoop` leeg en rekent de rest met de huidige prijs.
        _tr = try_get("%s/entry/%s/transfers/" % (BASE, entry_id)) if entry_id and squad else None
        _pw = (_lees("eigen_picks.json", {}) or {}).get("gws") or {}
        if isinstance(_tr, list) and (_pw.get("1") or {}).get("picks"):
            import prijzen as PRIJZEN
            _start = {e["id"]: e["now_cost"] - (e.get("cost_change_start") or 0) for e in bs["elements"]}
            _koop, _b = PRIJZEN.aankoop_uit_transfers(
                [x["element"] for x in _pw["1"]["picks"]], _start, _tr,
                {int(g) for g, v in _pw.items() if v.get("active_chip") == "freehit"})
            _verwacht = entry_meta.get("last_deadline_bank")
            _som = 0
            for p in squad:
                nu, kp = round(p["c"] * 10), _koop.get(p["id"])
                vk = PRIJZEN.verkoopprijs(kp, nu)
                _som += vk
                if kp is not None:
                    p["aankoop"], p["verkoop"] = kp / 10.0, vk / 10.0
            budget_info["verkoopwaarde"] = round(_som / 10.0, 1)
            budget_info["bank_som"] = round(_b / 10.0, 1)
            budget_info["prijzen_kloppen"] = (_verwacht is not None and _b == _verwacht
                                              and all(p["id"] in _koop for p in squad))
            budget_info["totaal"] = round(_som / 10.0 + budget_info.get("bank_nu", _bank), 1)
            print("  Verkoopprijzen: selectie levert £%.1fm op; bank uit transfers £%.1fm, FPL £%.1fm%s"
                  % (_som / 10.0, _b / 10.0, (_verwacht or 0) / 10.0,
                     "" if budget_info["prijzen_kloppen"] else "  <-- WIJKT AF"))
        if _huidig is not None:
            budget_info["overwaarde"] = round(_huidig - budget_info.get("verkoopwaarde", _huidig), 1)
        print("  Budget: £%.1fm te besteden, selectie kost £%.1fm (%s)"
              % (budget_info["totaal"], _huidig or 0, budget_info["bron"]))

    # ---- TERUGBLIK: je eigen afgelopen gameweeks ----
    # Het dashboard keek alleen vooruit. Wat er in de weken ervoor gebeurde stond
    # nergens, terwijl juist dat je vertelt of een keuze werkte. Per afgelopen
    # gameweek: je punten, je rang, wat er op de bank bleef liggen, welke chip er
    # aan stond, en de volledige opstelling met punten per speler.
    #
    # De opstellingen worden gecachet: de API geeft ze wel, maar een afgelopen
    # gameweek verandert niet meer, dus die halen we precies één keer op.
    terugblik = []
    if entry_meta and entry_id:
        _pcache = _lees("eigen_picks.json", {"gws": {}}) or {"gws": {}}
        _pgws = _pcache.get("gws") or {}
        _nieuw = False
        hist_speler = (_lees("historie.json", {}) or {}).get("spelers") or {}
        _lopend = (_lees("historie.json", {}) or {}).get("lopend")
        for h in eigen_gws:
            g = h.get("event")
            if not g:
                continue
            pk = _pgws.get(str(g))
            # Ook de opstelling opnieuw halen zolang de gameweek nog liep toen we
            # hem bewaarden. Autosubs worden pas definitief als alles gespeeld is.
            _was_voorlopig = g in set(
                (_lees("historie.json", {}) or {}).get("voorlopig") or [])
            if pk is None or g == _lopend or _was_voorlopig:
                pk = try_get("%s/entry/%s/event/%d/picks/" % (BASE, entry_id, g))
                if pk and pk.get("picks"):
                    _pgws[str(g)] = pk
                    _nieuw = True
            if not pk or not pk.get("picks"):
                continue
            rijen = []
            for x in pk["picks"]:
                d0 = dbmap.get(x["element"])
                st = (hist_speler.get(str(x["element"])) or {}).get(str(g)) or {}
                rijen.append({
                    "id": x["element"],
                    "n": d0["n"] if d0 else "?", "t": d0["t"] if d0 else "?",
                    "p": d0["p"] if d0 else "?",
                    "slot": x["position"], "basis": x["position"] <= 11,
                    "mult": x.get("multiplier", 1),
                    "cap": x.get("is_captain", False), "vice": x.get("is_vice_captain", False),
                    "pt": (st.get("pt") or 0) * max(1, x.get("multiplier", 1) or 1),
                    "ruw": st.get("pt") or 0, "min": st.get("min") or 0,
                    "g": st.get("g") or 0, "a": st.get("a") or 0,
                    "cs": st.get("cs") or 0, "dc": st.get("dc") or 0,
                    "bo": st.get("bo") or 0, "opp": st.get("opp"),
                    "thuis": st.get("thuis"), "uit": st.get("uit")})
            terugblik.append({
                "gw": g, "punten": h.get("points"), "straf": h.get("event_transfers_cost") or 0,
                "totaal": h.get("total_points"), "rang": h.get("overall_rank"),
                "gw_rang": h.get("rank"), "bank_punten": h.get("points_on_bench") or 0,
                "transfers": h.get("event_transfers") or 0,
                "waarde": round((h.get("value") or 0) / 10.0, 1),
                "chip": chip_per_gw.get(g),
                "voorlopig": g == _lopend,
                "picks": rijen})
        if _nieuw:
            _pcache["gws"] = _pgws
            try:
                json.dump(_pcache, open(os.path.join(STATE, "eigen_picks.json"), "w",
                                        encoding="utf-8"), ensure_ascii=False)
            except Exception as ex:
                print("  LET OP: opstellingen niet bewaard (%s)" % str(ex)[:60])
        if terugblik:
            print("  Terugblik: GW%s"
                  % ", GW".join(str(t["gw"]) + ("*" if t["voorlopig"] else "")
                                for t in terugblik))

    # ── Welke chips heb je al opgebrand? ─────────────────────────────────
    # Zonder dit bood het dashboard een Bench Boost aan die allang op was.
    # FPL kent twee sets: de eerste moet vóór de GW19-deadline op, de tweede
    # geldt vanaf GW20. Een chip uit set één is dus alleen "weg" voor de
    # eerste seizoenshelft.
    chips_op = []
    if entry_meta:
        for c in ((try_get("%s/entry/%s/history/" % (BASE, entry_id)) or {}).get("chips") or []):
            g = c.get("event") or 0
            chips_op.append({"naam": c.get("name"), "gw": g,
                             "helft": 1 if g <= 19 else 2})


    ideaal = None
    try:
        if _hergebruik and _cache.get("ideaal"):
            ideaal = _cache["ideaal"]
            raise StopIteration           # rest van dit blok overslaan
        import bouwer as BOUWER
        budget_totaal = (sum(x["c"] for x in squad) + ((entry_meta or {}).get("last_deadline_bank") or 0) / 10.0) if squad else 100.0
        # Vier horizonnen: deze gameweek, en dan drie steeds langere blikken.
        # Acht gameweeks is waar Justin naar vroeg — lang genoeg om een
        # fixturezwenking mee te nemen, kort genoeg om nog iets te betekenen.
        import xi_opt as XI2
        import solver as SOLVER2
        for horizon in (1, 3, 5, 8):
            # Breedte 40 kostte 32 seconden per horizon en leverde tegenover
            # breedte 16 precies 0,3 punt op — op één gameweek, in een getal
            # dat als bovengrens dient en niet als advies. Vier horizonnen
            # duurden zo samen drie minuten, en dat is wat de verversing op
            # GitHub over de tijd hielp. Met voorfilteren erbij: exact dezelfde
            # uitkomst, een fractie van de tijd.
            # De bouwer maximaliseert de som van vijftien; xi_opt klimt daarna
            # naar de echte elftalscore. Die klim blijft in een dal hangen: bij
            # een test gaf de vrije zoektocht 467 punten terwijl dezelfde
            # zoektocht mét Haaland verplicht op 486 uitkwam — een oplossing die
            # in de vrije ruimte gewoon bestond maar niet gevonden werd.
            #
            # Daarom meerdere startpunten: vrij, en met elk van de duurste
            # spelers verplicht erin. Die dwingen de zoektocht een ander dal in.
            # De beste uitkomst wint.
            kandidaten = BOUWER.voorfilter(db, gw, horizon)
            venster_i = [g for g in range(gw, min(39, gw + horizon))]
            duur = sorted([p for p in db if BOUWER.bruikbaar(p) and p["c"] >= 9.0],
                          key=lambda p: -BOUWER.opbrengst(p, gw, horizon))[:3]
            pogingen = [()] + [(p["n"],) for p in duur]
            beste_r, beste_ids, beste_score = None, None, -1.0
            for vast in pogingen:
                kand = list(kandidaten)
                for n in vast:
                    q = next((x for x in db if x["n"] == n), None)
                    if q is not None and q not in kand:
                        kand.append(q)
                try:
                    rr = BOUWER.bouw(kand, budget_totaal, gw, horizon, breedte=16, vast=list(vast))
                except SystemExit:
                    continue
                if not rr:
                    continue
                try:
                    kids, _a, _b = XI2.verbeter(db, rr[2], int(round(budget_totaal * 10)), venster_i)
                except Exception:
                    kids = rr[2]
                score = sum(SOLVER2.beste_xi([dbmap[i] for i in kids if i in dbmap], g)[0]
                            for g in venster_i)
                if score > beste_score:
                    beste_r, beste_ids, beste_score = rr, list(kids), score
            if not beste_r:
                continue
            r = beste_r
            xp, clubs, ids, kost = r
            # Ook hier: de bouwer telt vijftien, je scoort er elf. Zonder deze
            # pas staat er een "haalbaar maximum" met miljoenen op de bank.
            ids = beste_ids
            kost = int(round(sum(dbmap[i]["c"] for i in ids if i in dbmap) * 10))
            xi_echt = sum(SOLVER2.beste_xi([dbmap[i] for i in ids if i in dbmap], g)[0]
                          for g in venster_i)
            ideaal = ideaal or {}
            ideaal[str(horizon)] = {
                "xp": round(xi_echt, 1),
                "xp_squad": round(sum(sum(_gwv(dbmap[i], g) for g in venster_i)
                                      for i in ids if i in dbmap), 1),
                "kosten": kost / 10.0,
                "ids": list(ids),
                "spelers": [{"id": i, "n": dbmap[i]["n"], "t": dbmap[i]["t"],
                             "p": dbmap[i]["p"], "c": dbmap[i]["c"]}
                            for i in ids if i in dbmap]}
        if ideaal:
            ideaal["_budget"] = round(budget_totaal, 1)
            ideaal["_methode"] = ("bouwer.py — exacte selectie van 15 binnen 2-5-5-3, "
                                  "max 3 per club en het budget. Alleen spelers met minstens "
                                  "45 verwachte minuten en zonder blessure- of schorsingsvlag.")
    except StopIteration:
        pass
    except StopIteration:
        pass
    except Exception as ex:
        ideaal = {"fout": str(ex)[:200]}
    _klok("ideaal" + (" (uit cache)" if _hergebruik and _cache.get("ideaal") else ""))


    # Het transferadvies komt alleen uit transferplan.py; hier stond een tweede
    # rekenaar die Justins vaste regels niet kende en iets anders adviseerde.
    if not _hergebruik:
        try:
            json.dump({"_vinger": _vinger,
                       "ideaal": None if isinstance(ideaal, dict) and ideaal.get("fout") else ideaal,
                       "chipteams": None if isinstance(chipteams, dict) and chipteams.get("fout") else chipteams},
                      open(_cachepad, "w", encoding="utf-8"))
        except Exception:
            pass

    return {
        "gegenereerd": now.isoformat(timespec="seconds"),
        "gw": gw, "gw_naam": ev["name"], "alle_gws": alle_gws,
        "deadline_utc": deadline.isoformat(),
        "deadline_nl": nl_datum(to_nl(deadline)),
        "spelers_totaal": bs.get("total_players"),
        "db": db, "ticker": ticker, "squad": squad, "picks_gw": picks_gw,
        "lopend": lopende_week(_lees("verwacht.json", {}), gw),
        "entry": ({"naam": entry_meta.get("name"),
                   "punten": entry_meta.get("summary_overall_points"),
                   "rang": entry_meta.get("summary_overall_rank"),
                   "gw_punten": entry_meta.get("summary_event_points"),
                   "gw_rang": entry_meta.get("summary_event_rank"),
                   "waarde": (entry_meta.get("last_deadline_value") or 0) / 10.0,
                   "manager": ("%s %s" % (entry_meta.get("player_first_name", ""),
                                          entry_meta.get("player_last_name", ""))).strip(),
                   "bank": (entry_meta.get("last_deadline_bank") or 0) / 10.0,
                   "vrij": vrij_nu,
                   "vrij_bron": ("afgeleid uit /entry/%s/history/: één per gameweek vanaf GW2, "
                                 "maximaal vijf gespaard; na een wildcard of free hit houd je hetzelfde aantal, zonder +1"
                                 % entry_id) if vrij_nu is not None else None}
                  if entry_meta else None),
        "chips_gebruikt": chips_op,
        "league": league,
        "archief": archief,
        "stand": stand,
        "vorm": vormdata,
        "starters": starters,
        "clubkleur": CLUBKLEUR,
        # De volledige clubnamen komen uit de API zelf. Ze stonden hardgecodeerd
        # in de pagina en waren na de promotie/degradatie verouderd: Burnley,
        # West Ham en Wolves stonden er nog in terwijl ze dit seizoen niet in de
        # Premier League spelen. Zo blijft de lijst elk seizoen vanzelf kloppen.
        "clubnamen": {t["short_name"]: t["name"] for t in bs["teams"]},
        "regels": _lees("regels.json", {}),
        "template": {
            "_bron": "FPL Focal Template Team, fpl.page",
            "_opgehaald": "2026-08-13",
            "xi": ["Raya", "Diop", "Gabriel", "Shaw", "van Ewijk", "B.Fernandes",
                   "Semenyo", "Szoboszlai", "Calvert-Lewin", "Haaland", "João Pedro"],
            "bank": ["Dubravka", "Hughes", "Thomas", "Yates"]},
        "doel": {
            "vorig_punten": 2352, "vorig_rang": 49961,
            "_bron": "Justins eigen eindstand seizoen 2025/26",
            "league_naam": "FPL met de mannon", "league_deelnemers": 10, "pot_euro": 250},
        "rotatie": _lees("rotatie.json"),
        "nieuws": _lees("nieuws.json"),
        "odds_meta": ((lambda o: {k: v for k, v in o.items() if k != "per_club"} if o else None)
                      (_lees("odds.json"))),
        "chipteams": chipteams,
        "ideaal": ideaal,
        # Welk seizoen beschrijven de historische velden in bootstrap-static?
        # Voor de eerste afgeronde gameweek draagt FPL nog de eindstand van 25/26;
        # daarna schrijft FPL ze over met de cijfers van dit seizoen.
        "seizoen": {
            "live_is": "2025/26" if gespeeld == 0 else "2026/27",
            "gespeeld": gespeeld,
            "snapshot_beschikbaar": os.path.exists(os.path.join(STATE, "seizoen_2025_26.json")),
            "uitleg": ("FPL's API draagt maar een seizoen tegelijk. Er is nog geen gameweek gespeeld, "
                       "dus alle historische kolommen gaan over 2025/26."
                       if gespeeld == 0 else
                       "Er %s %d gameweek%s gespeeld in 2026/27; de live kolommen gaan daarover. "
                       "De cijfers van 2025/26 komen uit een momentopname van 14-08-2026."
                       % ("is" if gespeeld == 1 else "zijn", gespeeld, "" if gespeeld == 1 else "s")),
            "vorig": _vorig},
        # Afrekening per bron (scripts/voorspellingen.py) en teamsterkte van ClubElo.
        "bronscore": _lees("bronscore.json", {}) or {},
        "clubelo": _lees("clubelo.json", {}) or {},
        "transferplan": (lambda pad: json.load(open(pad, encoding="utf-8"))
                         if os.path.exists(pad) else {})(
            os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "transferplan.json")),
        "blessures_meta": {"bronnen": blessures.get("_bronnen", []),
                           "waarom": blessures.get("_waarom", ""),
                           "officieel": len(blessures.get("officieel_pl", [])),
                           "extra_geflagd": extern_geflagd,
                           "fpl_zelf": sum(1 for d0 in db if d0["status"] != "a" and not d0.get("extern"))},
        "model": {"regels": leer["regels"][0], "geleerd": leer["geleerd"],
                  "gws": len(historie.get("gws") or [])},
        "bronkeuring": keuringen,
        "concept": _concept,
        "budget_info": budget_info,
        "awards": _lees("awards_historie.json", {}) or {},
        "arena": _lees("arena.json", {}) or {},
        "terugblik": terugblik,
        "historie": historie,
        "helften": {"een": [g for g in alle_gws if g <= 19],
                    "twee": [g for g in alle_gws if g >= 20]},
        "opta_meta": {"spelers": O["aantal_opta_spelers"], "gekoppeld": len(spelers_opta),
                      "gemist": O["gemist"][:20],
                      "promovendi": [k for k, v in teamdata.items() if v["bron"] == "championship"],
                      "teamdata": {k: {"xgf": v["xgf"], "xga": v["xga"], "bron": v["bron"], "duels": v.get("duels", 0)}
                                   for k, v in teamdata.items()}},
    }


def prijsverloop(data, map_data):
    """Eén FPL-prijsmeting per UTC-dag. Bewaar ook dagen zonder wijziging."""
    pad = os.path.join(map_data, "prijzen.json")
    try:
        with open(pad, encoding="utf-8") as f:
            dagen = json.load(f)
    except FileNotFoundError:
        dagen = {}
    tijd = data["gegenereerd"]
    dag = tijd[:10]
    # FPL-id's zijn alleen binnen hetzelfde seizoen vergelijkbaar.
    begin = int(dag[:4]) - int(dag[5:7] < "07")
    waarden = {str(p["id"]): p["c"] for p in data["db"] if p.get("c")}
    if waarden and tijd >= dagen.get(dag, {}).get("tijd", ""):
        dagen[dag] = {"tijd": tijd, "waarden": waarden}
        with open(pad + ".tmp", "w", encoding="utf-8") as f:
            json.dump(dagen, f, sort_keys=True, separators=(",", ":"))
        os.replace(pad + ".tmp", pad)
    tijden, spelers = [], defaultdict(list)
    for datum, meting in sorted(dagen.items()):
        if not f"{begin}-07-01" <= datum <= dag:
            continue
        tijden.append(meting["tijd"])
        for pid, waarde in meting["waarden"].items():
            spelers[pid].append([len(tijden)-1, waarde])
    return {"tijden": tijden, "spelers": spelers}


def module_delen():
    """Het CSS- en het JS-deel van scripts/awards_module.html, als (css, js)."""
    m = open(os.path.join(HERE, "awards_module.html"), encoding="utf-8").read()
    css = re.search(r"^<style>\n(.*?)\n</style>$", m, re.S | re.M)
    js = re.search(r"^<script>\n(.*)\n</script>\s*\Z", m, re.S | re.M)
    if not css or not js:
        raise SystemExit("awards_module.html: <style>- of <script>-deel niet gevonden")
    return css.group(1), js.group(1)


def sjabloon():
    """dashboard_template.html met de awardsmodule op zijn vaste plek.

    De awardscode staat in een eigen bestand zodat awards.html er een kleine
    pagina van kan bouwen; de cockpit krijgt hem hier terug op precies dezelfde
    plek, dus voor de cockpit verandert er niets."""
    tpl = open(os.path.join(HERE, "dashboard_template.html"), encoding="utf-8").read()
    css, js = module_delen()
    for merk, deel in (("/*@@AWARDS_CSS@@*/", css), ("/*@@AWARDS_JS@@*/", js)):
        if tpl.count(merk) != 1:
            raise SystemExit("Markering %s niet precies één keer in de template" % merk)
        tpl = tpl.replace(merk, deel)
    return tpl


def _speler_ids(x, uit):
    """Speler-id's in awards/archief/arena: dicts met een int-id en een naam (n) of club (t)."""
    if isinstance(x, dict):
        if isinstance(x.get("id"), int) and ("n" in x or "t" in x):
            uit.add(x["id"])
        for v in x.values():
            _speler_ids(v, uit)
    elif isinstance(x, list):
        for v in x:
            _speler_ids(v, uit)
    return uit


def lopende_week(verwacht, gw):
    """De gameweek van voor de komende deadline: laatste aftrap en wat er verwacht werd.

    De cockpit kijkt vooruit; de livestand heeft de vorige week nog nodig."""
    v = (verwacht or {}).get(str(gw - 1))
    if not v:
        return None
    aftrap = sorted(c[2] for prog in (v.get("prog") or {}).values() for c in prog if c[2])
    return {"gw": gw - 1, "laatste": aftrap[-1] if aftrap else None, "xp": v.get("xp") or {}}


def verwacht_bij(d, oud):
    """Verwachte punten en programma per gameweek, voor de teamsheets in de Arena.

    De cockpit rekent alleen vooruit: na de deadline is de lopende gameweek uit
    dashboard.json verdwenen. Daarom blijft de laatste stand van voor de deadline
    hier bewaard, zodat je tijdens het duel nog ziet wat er verwacht werd."""
    gw = d.get("gw")
    if not gw:
        return oud or {}
    uit = {g: v for g, v in (oud or {}).items() if gw - 3 <= int(g) < gw}
    # Tijdens het bouwen zijn gameweeks getallen, in dashboard.json tekst.
    def van(per_gw):
        return (per_gw or {}).get(gw) or (per_gw or {}).get(str(gw))
    xp = {str(p["id"]): van(p.get("gw")) for p in d.get("db") or [] if van(p.get("gw"))}
    prog = {r["team"]: [[c["opp"], 1 if c.get("h") else 0, c.get("kick")] for c in van(r.get("cellen")) or []]
            for r in d.get("ticker") or []}
    if xp:
        uit[str(gw)] = {"xp": xp, "prog": prog}
    return uit


def verkocht_punten(archief, historie):
    """{gameweek: {speler: punten}} van wie een manager die week de deur uitdeed.

    De selecties in het archief hebben alleen punten van wie iemand heeft. Voor
    de vraag "was dit een goede wissel?" zijn ook de punten van de vertrokken
    speler nodig. Een Free Hit geldt één week: die telt niet als wissel, en de
    week erna vergelijken we met het team van daarvoor (zoals meegenomen() in
    next_teams.mjs). Kennen we de speler niet, dan ontbreekt hij."""
    spelers, uit, vorige = (historie or {}).get("spelers") or {}, {}, {}
    bekend = {g for s in spelers.values() for g in s}
    for g, week in sorted(((archief or {}).get("gameweeks") or {}).items(), key=lambda x: int(x[0])):
        for m in week.get("managers") or []:
            if m.get("chip") == "freehit":
                continue
            nu = {p["id"] for p in m.get("picks") or []}
            for i in vorige.get(m["entry"], nu) - nu:
                weken = spelers.get(str(i))
                if weken is not None and g in bekend:
                    uit.setdefault(g, {})[i] = (weken.get(g) or {}).get("pt", 0)
            vorige[m["entry"]] = nu
    return uit


def awards_data(d):
    """Alleen wat awards.html leest: ~1/10 van dashboard.json.

    De spelersdatabase gaat mee voor de foto's en shirtkleuren, maar alleen de
    spelers die in de awards, het archief of de Arena voorkomen, en alleen de
    velden die spelerFoto/fotoAlt/shirtKleur lezen, plus de prijs (c) voor het
    blad van een speler."""
    ids = _speler_ids({k: d.get(k) for k in ("awards", "archief", "arena")}, set())
    db = [{k: p[k] for k in ("id", "n", "t", "code", "c") if k in p}
          for p in d.get("db") or [] if p.get("id") in ids]
    return {
        "gw": d.get("gw"), "gw_naam": d.get("gw_naam"),
        "deadline_utc": d.get("deadline_utc"), "deadline_nl": d.get("deadline_nl"),
        "gegenereerd": d.get("gegenereerd"), "picks_gw": d.get("picks_gw"),
        "entry": {"naam": (d.get("entry") or {}).get("naam")},
        "league": d.get("league"), "awards": d.get("awards"), "archief": d.get("archief"),
        "arena": d.get("arena"), "clubkleur": d.get("clubkleur"), "db": db,
        "verwacht": d.get("verwacht") or {},
        "verkocht": verkocht_punten(d.get("archief"), d.get("historie")),
        "helft": CHIPS.helft(d.get("archief"), d.get("historie")),
        # Wie er in de selecties twijfelachtig is: [status van FPL, kans in procenten].
        "twijfel": {p["id"]: [p["status"], p.get("speelkans")] for p in d.get("db") or []
                    if p.get("id") in ids and p.get("status") in ("d", "i", "s", "u", "n")},
    }


# ── awards.html: de kleine pagina ─────────────────────────────────────────
# Hulpjes die de awardsmodule uit de cockpit gebruikt. Ze blijven op hun plek in
# de template staan en worden bij het bouwen op naam opgehaald.
# tests/test_awardspagina.py (test_bundel_compleet) faalt als hier een naam ontbreekt.
AWARDS_HULP = ["toonLeagueNamen", "$", "esc", "gen", "ago", "fcls", "fword", "bron",
               "shirtKleur", "fotoAlt", "spelerFoto", "fotoFout"]


def _top_decl(js, naam):
    """Een top-level declaratie op kolom 0: `function x(`, `const x=`, `let x=` of
    `window.x=`. Loopt tot het eerste regeleinde waar alle haakjes weer dicht
    zijn; strings, template literals en commentaar tellen niet mee."""
    e = re.escape(naam)
    m = re.search(r"^(?:(?:async )?function %s\(|(?:const|let|var) %s\s*=|window\.%s\s*=)" % (e, e, e), js, re.M)
    if not m:
        raise SystemExit("awards: hulpje %s niet gevonden in de template" % naam)
    i, n, diep, sjabloon = m.start(), len(js), 0, []   # sjabloon: diepte bij elke ${
    vorige = "="                                       # laatste teken dat geen spatie was
    while i < n:
        c = js[i]
        if c == "/" and vorige in "(,=:[!&|?{};+-*%<>~^" and not js.startswith(("//", "/*"), i):
            j, klasse = i + 1, False                   # regex-literal: /[&<>"]/g
            while j < n and (js[j] != "/" or klasse):
                if js[j] == "\\":
                    j += 1
                elif js[j] == "[":
                    klasse = True
                elif js[j] == "]":
                    klasse = False
                j += 1
            i = j + 1; vorige = "0"; continue
        if not c.isspace():
            vorige = c
        if js.startswith("//", i) and not sjabloon:
            i = js.find("\n", i); i = n if i < 0 else i; continue
        if js.startswith("/*", i):
            i = js.find("*/", i + 2) + 2; continue
        if c in "'\"":
            j = i + 1
            while j < n and js[j] != c:
                j += 2 if js[j] == "\\" else 1
            i = j + 1; continue
        if c == "`" or (c == "}" and sjabloon and sjabloon[-1] == diep):
            if c == "}":
                sjabloon.pop()
            j = i + 1
            while j < n and js[j] != "`" and not js.startswith("${", j):
                j += 2 if js[j] == "\\" else 1
            if js.startswith("${", j):
                sjabloon.append(diep); i = j + 2; continue
            i = j + 1; continue
        if c in "({[":
            diep += 1
        elif c in ")}]":
            diep -= 1
        elif c == "\n" and diep == 0:
            return js[m.start():i].rstrip()
        i += 1
    return js[m.start():].rstrip()


def _selectors(sel):
    """Splits een selectorlijst op komma's die niet tussen haakjes staan."""
    delen, diep, begin = [], 0, 0
    for i, c in enumerate(sel):
        if c in "([":
            diep += 1
        elif c in ")]":
            diep -= 1
        elif c == "," and diep == 0:
            delen.append(sel[begin:i]); begin = i + 1
    delen.append(sel[begin:])
    return [d.strip() for d in delen if d.strip()]


def css_voor(css, tokens):
    """Alleen de CSS-regels die op de awardspagina kunnen gelden.

    Een selector blijft als elke klasse- en id-naam erin voorkomt in `tokens`
    (de woorden uit de schil, de module en de hulpjes). Namen binnen :not(),
    :where(), :is() en attribuutselectors tellen niet mee: die maken een regel
    niet afhankelijk van een element. Klassen die in de code met een
    voorvoegsel worden samengesteld (`"f"+n`, `ar-${x}`) blijven ook staan: een
    naam telt als hij begint met een token dat op '-' eindigt, of als hij zonder
    cijfers aan het eind een token is. @keyframes, @font-face en :root gaan
    altijd mee; @media en @supports houden hun gefilterde inhoud."""
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    voor = tuple(t for t in tokens if t.endswith("-"))

    def naam_ok(n):
        return n in tokens or n.rstrip("0123456789") in tokens or n.startswith(voor)

    def sel_ok(sel):
        kaal = re.sub(r":(?:not|where|is|has)\((?:[^()]|\([^()]*\))*\)", "", sel)
        kaal = re.sub(r"\[[^\]]*\]", "", kaal)
        namen = re.findall(r"[.#](-?[A-Za-z_][\w-]*)", kaal)
        return all(naam_ok(n) for n in namen)

    def blok(tekst):
        uit, i, n = [], 0, len(tekst)
        while i < n:
            open_ = tekst.find("{", i)
            if open_ < 0:
                break
            kop = tekst[i:open_].strip()
            diep, j = 1, open_ + 1
            while j < n and diep:
                diep += {"{": 1, "}": -1}.get(tekst[j], 0); j += 1
            inhoud = tekst[open_ + 1:j - 1]
            i = j
            # losse @-regels zonder blok (@import, @charset) staan vóór de kop
            while kop.startswith("@") and ";" in kop and not kop.startswith(("@media", "@supports", "@container", "@layer")):
                stuk, kop = kop.split(";", 1); uit.append(stuk.strip() + ";"); kop = kop.strip()
            if kop.startswith(("@keyframes", "@-webkit-keyframes", "@font-face", "@property", "@page")):
                uit.append(kop + "{" + inhoud + "}")
            elif kop.startswith(("@media", "@supports", "@container", "@layer")):
                binnen = blok(inhoud)
                if binnen:
                    uit.append(kop + "{" + binnen + "}")
            else:
                goed = [x for x in _selectors(kop) if sel_ok(x)]
                if goed:
                    uit.append(",".join(goed) + "{" + inhoud.strip() + "}")
        return "\n".join(uit)
    return blok(css)


def zonder_cockpitdelen(js):
    """JS zonder de blokken tussen /*@@COCKPIT@@*/ en /*@@/COCKPIT@@*/.

    Daar staat code die alleen de cockpit tekent (de oude prijstegels); awards.html
    roept die nooit aan. Scheelt ~2,6 KB gzip, en de CSS die alleen daar gebruikt
    wordt valt dan ook weg via css_voor."""
    return re.sub(r"/\*@@COCKPIT@@\*/.*?/\*@@/COCKPIT@@\*/", "", js, flags=re.S)


def zonder_commentaarregels(js):
    """JS zonder regels die alleen uit /* ... */-commentaar bestaan (ook over meerdere regels).

    Alleen commentaar dat aan het begin van een regel staat; commentaar achter code blijft.
    Scheelt op awards.html ~8% gzip. node --check (test_bundel_parset) bewaakt dat de code heel blijft."""
    return re.sub(r"(?m)^[ \t]*/\*(?:(?!\*/).)*?\*/[ \t]*\n", "", js, flags=re.S)


def zonder_inspringing(tekst):
    """Zonder witruimte aan het begin van regels en zonder lege regels.

    De regelovergang zelf blijft, dus in HTML-sjablonen blijft er een spatie
    tussen woorden. Voor de CSS en JS van awards.html; node --check
    (test_bundel_parset) bewaakt dat de code heel blijft."""
    return re.sub(r"\n(?:[ \t]*\n)*[ \t]*", "\n", tekst)


def awards_js(tpl=None):
    """De JS van awards.html vóór het weghalen van inspringing: hulpjes uit de
    template + awardsmodule. Met inspringing nog erin is topniveau herkenbaar
    (test_geen_dubbele_declaraties)."""
    tpl = tpl or sjabloon()
    hoofd = tpl[tpl.index("<script>\nconst D = "):]
    _, module_js = module_delen()
    hulp = "\n".join(_top_decl(hoofd, n) for n in AWARDS_HULP)
    return zonder_commentaarregels(hulp + "\ntoonLeagueNamen(D);\n" + zonder_cockpitdelen(module_js) + "\nawardsPaneel();\nracebaan();\n")


def awards_pagina(repo):
    """awards.html: schil + kopscript + gefilterde CSS + hulpjes + awardsmodule.

    Zonder de rest van de cockpit en met data/awards.json in plaats van het
    volledige dashboard.json: ~10x minder om te laden en te draaien."""
    tpl = sjabloon()
    schil = open(os.path.join(HERE, "awards_schil.html"), encoding="utf-8").read()
    kop_eind = tpl.index("</script>") + len("</script>")
    kopscript = tpl[tpl.index("<script>"):kop_eind]
    css_alles = tpl[tpl.index("<style>", kop_eind) + len("<style>"):tpl.index("</style>", kop_eind)]
    js = zonder_inspringing(awards_js(tpl))
    los = ""
    for naam in ("awards_trofeeen.js", "next_app.mjs"):
        with open(os.path.join(HERE, naam), encoding="utf-8") as bron:
            los += bron.read()
    tokens = set(re.findall(r"[A-Za-z_][\w-]*", schil + js + los))
    # Het laadscherm toont hetzelfde menu als de app, met de iconen uit BLADEN in next_app.mjs.
    bladen = re.findall(r'\["(\w+)","(\w+)",\'(<[^\']+)\'\]', los[los.index("const BLADEN="):los.index("]];", los.index("const BLADEN="))+1])
    if len(bladen) != 6:
        raise SystemExit("awards_schil.html: menu voor het laadscherm niet gevonden")
    nav = '<nav class="nx nx-nav sk-nav" aria-hidden="true">%s</nav>' % "".join(
        '<button type="button" tabindex="-1" data-nx="" data-sk="%s"><svg viewBox="0 0 24 24">%s</svg>%s</button>' % (k, d, t) for k, t, d in bladen)
    for merk, deel in (("<!--@@KOPSCRIPT@@-->", kopscript), ("/*@@CSS@@*/", zonder_inspringing(css_voor(zonder_cockpitdelen(css_alles), tokens))),
                       ("/*@@JS@@*/", js), ("<!--@@NAV@@-->", nav), ("__REPO__", repo)):
        if schil.count(merk) != 1:
            raise SystemExit("awards_schil.html: markering %s niet precies één keer" % merk)
        schil = schil.replace(merk, deel)
    # Vingerafdruk per los bestand, zodat een nieuwe pagina nooit een oude app uit de cache pakt.
    def vers(m):
        with open(os.path.join(HERE, m.group(1)), "rb") as f:
            return "scripts/%s?v=%s" % (m.group(1), hashlib.sha256(f.read()).hexdigest()[:10])
    return re.sub(r"scripts/((?:next|arena)[\w.]*\.(?:mjs|css))\?v=0", vers, schil)


def schrijf_awards(web, data, repo):
    """data/awards.json en awards.html: de deelbare awardspagina.

    Mislukt dit, dan geeft het een waarschuwing en blijft de vorige awards.html
    staan. De verversing van de cockpit mag nooit stranden op de awardspagina."""
    try:
        ajson = json.dumps(awards_data(data), ensure_ascii=False, separators=(",", ":"))
        open(os.path.join(web, "data", "awards.json"), "w", encoding="utf-8").write(ajson)
        aw = awards_pagina(repo)
    except (Exception, SystemExit) as fout:  # noqa: BLE001 — bewust breed, zie hierboven
        print("::warning::awards.html niet gebouwd, de vorige blijft staan:", fout)
        return False
    open(os.path.join(web, "awards.html"), "w", encoding="utf-8").write(aw)
    return True


def render(d):
    """Artifactversie: alle data in de pagina gebakken."""
    tpl = sjabloon()
    return tpl.replace("/*__DATA__*/null",
                       json.dumps(d, ensure_ascii=False, separators=(",", ":")))


def render_web(d):
    """Webversie voor Netlify: de pagina haalt de data bij het openen op.

    Waarom dit anders moet dan de artifactversie: daar mag een pagina geen
    externe verzoeken doen, dus is alles ingebakken. Op een eigen domein mag
    dat wel, en dan is het beter ook — de pagina zakt van ruim een megabyte
    naar honderd kilobyte, en je ziet de data van vandaag zonder dat de site
    opnieuw gebouwd hoeft te worden.

    Het script wordt in een async-wrapper gezet zodat we op het ophalen kunnen
    wachten. Dat kan veilig: de pagina gebruikt geen inline onclick-handlers
    die van de globale scope afhangen.
    """
    tpl = sjabloon()
    merk = "<script>\nconst D = /*__DATA__*/null;"
    if merk not in tpl:
        raise SystemExit("Kon het scriptbegin niet vinden in het sjabloon")

    # ── Inloggen en synchroniseren ───────────────────────────────────────
    # Alleen in de webversie. In een artifact wordt elk verzoek naar een
    # externe host geblokkeerd, dus daar zou de knop verschijnen en meteen
    # falen; dan is hem verbergen eerlijker.
    #
    # Deze twee waarden horen publiek te zijn. De beveiliging zit niet in de
    # sleutel maar in de regels op de tabel: iedereen kan alleen bij zijn eigen
    # rij. De service_role-sleutel, die dat wél omzeilt, staat hier niet en
    # hoort nergens in een webpagina.
    sync = ('<script>window.FPL_SYNC={url:"https://pzqplgwyhnldevydhhpd.supabase.co",'
            'anon:"sb_publishable_juwI5GF8x7kfaID2gO2Z9w_nw8ThZXq"};</script>\n'
            # Alleen wie vanuit de cockpit inlogt (?inlog=cockpit) hoort hier uit te komen.
            # Elke andere inloglink, ook een oude of verlopen, hoort bij de awards.
            """<script>/*@@INLOGROUTE@@*/(()=>{
  const p=new URLSearchParams(location.hash.slice(1));
  if((p.get("access_token")||p.get("error_code"))&&new URLSearchParams(location.search).get("inlog")!=="cockpit")
    location.replace("./awards.html"+location.hash);
})();/*@@/INLOGROUTE@@*/</script>\n""")

    kop = sync + """<div id="laadscherm" style="position:fixed;inset:0;display:flex;align-items:center;
  justify-content:center;background:#0A0818;color:#B4ABDC;font:15px -apple-system,
  BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;z-index:999;flex-direction:column;gap:14px">
  <div style="width:34px;height:34px;border:3px solid rgba(168,152,255,.2);
    border-top-color:#8B6CFF;border-radius:50%;animation:tol 1s linear infinite"></div>
  <div>Data van vandaag ophalen…</div>
  <style>@keyframes tol{to{transform:rotate(360deg)}}</style>
</div>
<script>
(async function(){
  /* Waar de data vandaan komt, en waarom in deze volgorde.

     Eerst GitHub zelf. De Action schrijft daar elke ronde verse cijfers naartoe,
     en raw.githubusercontent.com stuurt `access-control-allow-origin: *` met een
     cache van vijf minuten -- dus de pagina mag hem gewoon ophalen en ziet nieuwe
     data binnen minuten. Netlify hoeft daar niets voor te doen.

     Dat laatste is precies waar het misging. Netlify bouwde tot nu toe bij ELKE
     push opnieuw, ook als alleen data/ veranderde, en dat kostte 15 credits per
     keer. Bij acht rondes per dag is dat ruim vierduizend credits per maand voor
     een site die niet verandert. Nu haalt de pagina zijn data rechtstreeks bij
     GitHub en bouwt Netlify alleen nog als de PAGINA zelf wijzigt.

     Daarna het lokale bestand als terugval. Dat blijft nodig: staat de repository
     op privé, dan weigert raw.githubusercontent.com zonder token en moet de site
     op zijn eigen kopie terugvallen in plaats van een foutscherm te tonen. */
  const BRONNENLIJST = [
    window.FPL_DATA_URL,
    "https://raw.githubusercontent.com/__REPO__/main/data/dashboard.json",
    "data/dashboard.json",
  ].filter(Boolean);
  let D, gebruikt = null, fouten = [];
  for (const bron of BRONNENLIJST) {
    try {
      const r = await fetch(bron, {cache: "no-store"});
      if (!r.ok) throw new Error("HTTP " + r.status);
      D = await r.json();
      gebruikt = bron;
      break;
    } catch (e) { fouten.push(bron.replace(/^https:\\/\\/[^/]+/, "") + ": " + e.message); }
  }
  if (!D) {
    document.getElementById("laadscherm").innerHTML =
      '<div style="max-width:460px;text-align:center;line-height:1.6">' +
      '<b style="color:#F0426B;display:block;margin-bottom:8px">De data kon niet geladen worden</b>' +
      'Geprobeerd:<br><code style="font-size:12px">' + fouten.join('<br>') + '</code><br><br>' +
      'Draait de GitHub Action al, en staat <code>data/dashboard.json</code> in je repository?</div>';
    return;
  }
  window.__DATABRON = gebruikt;
  document.getElementById("laadscherm").remove();
"""
    # Het repo-adres staat in ids.json, zodat het niet in de code hoeft te staan
    # en meeverhuist als Justin de repository ooit hernoemt.
    _repo = (_lees("ids.json", {}) or {}).get("github_repo") or "justinspiration/Fpl-cockpit"
    kop = kop.replace("__REPO__", _repo)
    tpl = tpl.replace(merk, kop, 1)
    # het script sluiten met de wrapper erbij
    laatste = tpl.rindex("</script>")
    tpl = tpl[:laatste] + "\n})();\n" + tpl[laatste:]
    return tpl


# Wat de verversing op GitHub nodig heeft om te draaien. Dit stond met de hand
# gekopieerd in de repo en liep achter: xi_opt.py ontbrak, terwijl dashboard.py
# hem importeert — de Action zou dus zijn gestrand op een ImportError. Nu wordt
# de map bij elke bouw gelijkgetrokken, zodat dat niet meer kan gebeuren.
WEB_SCRIPTS = [
    "dashboard.py", "dashboard_template.html", "awards_module.html", "awards_schil.html", "awards_trofeeen.js", "awards_trofeeen.css", "next_app.mjs", "next_regels.mjs", "next_toestel.mjs", "next_geluid.mjs", "next_inlog.mjs", "next_teams.mjs", "next_tijdlijn.mjs", "next_ploeg.mjs", "next_live.mjs", "next_duel.mjs", "next_helft.mjs", "next_stand.mjs", "arena_stemmen.mjs", "next.css", "opta.py", "bouwer.py", "solver.py",
    "xi_opt.py", "fpl.py", "model.py", "minuten_leren.py", "voorspellingen.py",
    "voetbaldata_ophalen.py", "onside_ophalen.py", "odds_verwerk.py", "rotatie.py", "nieuws_ophalen.py",
    "stand.py", "archief.py", "chips.py", "vorm.py",
    "cockpit_jas.py", "cockpit_jas.css", "cockpit_paginas.css", "cockpit_stijl.css", "cockpit_jas.js", "cockpit_laden.js",
    "cockpit_team.js", "cockpit_team.css", "cockpit_reken.mjs",
]
# Gegevens die de scripts nodig hebben maar niet zelf ophalen: jouw id's, de
# spelregels, handmatig geverifieerde blessures en rolwijzigingen, en de
# Opta-uitvoer die je met de hand van theanalyst.com haalt.
WEB_STATE = [
    "ids.json", "regels.json", "starters.json", "team.json", "blessures.json",
    "opta_raw.tsv", "opta_teams.tsv", "seizoen_2025_26.json",
    # ── Laatst bekende goede uitkomst van elke ophaalstap ─────────────────
    # Deze bestanden worden bij elke ronde opnieuw opgehaald, dus in theorie
    # hoeven ze niet mee. In de praktijk wel: mislukt een ophaalstap op
    # GitHub, dan stond er niets. Met een gezaaide versie in de repo degradeert een
    # mislukte ronde naar "de cijfers van gisteren".
    "minutenmodel.json", "minuten_invoer.json", "historie.json",
    "odds.json", "odds_ruw.json", "team_xg.json", "xp_onside.json",
    "stand.json", "vorm.json", "rotatie.json",
    # prijsgeschiedenis: zonder deze twee kan een prijswijziging niet gezien
    # worden, want daar is een vorige stand voor nodig
    "snapshot.json", "snapshot_prev.json",
    "nieuws.json",
    # groeit elke gameweek en is nergens anders vandaan te halen
    "league_archief.json",
]
# Documentatie die met de repo mee moet.
WEB_DOCS = ["OPZETTEN.md", "CHAT-OPZETTEN.md"]


def sync_scripts(web):
    """Zet alles wat de verversing nodig heeft in de repo-map.

    Let op de zelfde-bestandcontrole: op GitHub draait dit script vanuit
    scripts/ met `--web ..`, en dan wijzen bron en doel naar hetzelfde bestand.
    Zonder die controle valt de hele bouw om op een SameFileError.
    """
    import shutil
    doel = os.path.join(web, "scripts")
    os.makedirs(os.path.join(doel, "state"), exist_ok=True)
    n_s = n_d = 0

    def kopieer(bron, naar):
        if not os.path.exists(bron):
            return False
        try:
            if os.path.samefile(bron, naar):
                return True          # al op zijn plek; niets te doen
        except OSError:
            pass                     # doel bestaat nog niet
        shutil.copy2(bron, naar)
        return True

    for naam in WEB_SCRIPTS:
        if kopieer(os.path.join(HERE, naam), os.path.join(doel, naam)):
            n_s += 1
        else:
            print("  LET OP: %s ontbreekt en gaat niet mee naar de repo" % naam)
    for naam in WEB_STATE:
        if kopieer(os.path.join(STATE, naam), os.path.join(doel, "state", naam)):
            n_d += 1
    for naam in WEB_DOCS:
        kopieer(os.path.join(HERE, "netlify", naam), os.path.join(web, naam))
    return n_s, n_d


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=os.path.join(STATE, "dashboard.html"))
    ap.add_argument("--web", metavar="MAP",
                    help="schrijf ook een webversie: index.html plus data/dashboard.json")
    a = ap.parse_args()
    data = build()
    if a.web:
        os.makedirs(os.path.join(a.web, "data"), exist_ok=True)
        try:
            data["prijshistorie"] = prijsverloop(data, os.path.join(a.web, "data"))
        except (OSError, ValueError, TypeError, AttributeError, KeyError) as fout:
            print("::warning::Prijshistorie niet beschikbaar:", fout)
    html = render(data)
    os.makedirs(os.path.dirname(a.out), exist_ok=True)
    open(a.out, "w", encoding="utf-8").write(html)
    print("Dashboard: %s (%.0f KB)" % (a.out, len(html) / 1024.0))
    if a.web:
        os.makedirs(os.path.join(a.web, "data"), exist_ok=True)
        web = "<!doctype html>\n" + render_web(data)
        open(os.path.join(a.web, "index.html"), "w", encoding="utf-8").write(web)
        # Dezelfde pagina als telefoonapp: zelfde code en cijfers, andere jas.
        import cockpit_jas
        open(os.path.join(a.web, "cockpit.html"), "w", encoding="utf-8").write(cockpit_jas.jas(web))
        djson = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
        open(os.path.join(a.web, "data", "dashboard.json"), "w", encoding="utf-8").write(djson)
        verwacht = verwacht_bij(data, _lees("verwacht.json", {}))
        with open(os.path.join(STATE, "verwacht.json"), "w", encoding="utf-8") as f:
            json.dump(verwacht, f, ensure_ascii=False, separators=(",", ":"))
        schrijf_awards(a.web, {**data, "verwacht": verwacht}, (_lees("ids.json", {}) or {}).get("github_repo") or "justinspiration/Fpl-cockpit")
        n_s, n_d = sync_scripts(a.web)
        print("Webversie:  %s/index.html (%.0f KB) + data/dashboard.json (%.0f KB)"
              % (a.web, len(web) / 1024.0, len(djson) / 1024.0))
        print("            scripts/ bijgewerkt: %d scripts, %d gegevensbestanden" % (n_s, n_d))
    print("  GW%s-38 | deadline %s | %d spelers | squad %d"
          % (data["gw"], data["deadline_nl"], len(data["db"]), len(data["squad"])))
    print("  Opta: %d spelers gekoppeld | promovendi omgerekend: %s"
          % (data["opta_meta"]["gekoppeld"], ", ".join(data["opta_meta"]["promovendi"])))

