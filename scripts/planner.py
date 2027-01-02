"""Het beste plan over meerdere gameweeks: transfers, chips, opstelling en aanvoerder in één keer.

Eén wiskundig model (gemengd geheeltallig, HiGHS) kiest alles tegelijk, want een transfer
van nu hangt af van de chip van straks. Alleen rekenwerk: geen bestanden, geen netwerk.
transferplan.py maakt er het advies van en naspelen.py speelt de plannen na.

Regels (state/regels.json): 15 spelers, geldige opstelling, hooguit 3 per club, hooguit vijf
vrije transfers, -4 per extra transfer, één chip per gameweek. Na een Wildcard of Free Hit
houd je hetzelfde aantal vrije transfers. Van Justin: geen keeperstransfers (behalve met een
Wildcard of Free Hit) en hooguit twee keepers of verdedigers van dezelfde club.
"""
VORM = {"GKP": (2, 1, 1), "DEF": (5, 3, 5), "MID": (5, 2, 5), "FWD": (3, 1, 3)}
HIT, MAX_VRIJ = 4, 5
VERVAL = 0.94             # een punt verder weg telt minder mee: er kan nog van alles veranderen
BANK = {"GKP": 0.03, "DEF": 0.12, "MID": 0.12, "FWD": 0.12}     # hoe vaak een bankspeler invalt
VRIJ_WAARDE = 1.0         # wat een bewaarde transfer aan het eind nog waard is
MOEITE = 0.5              # elke transfer moet zichzelf terugverdienen, want onze verwachting is geen zekerheid
HIT_MARGE = 2.0           # een extra transfer kost 4 punten en moet er dus minstens 6 opleveren
BLIJFT = 4                # zo veel weken blijft een nieuwe speler, en zo lang koop je een verkochte niet terug
CHIPS = ("wildcard", "freehit", "bboost", "3xc")


def _solver(tijd, gat):
    import pulp
    try:
        o = pulp.HiGHS(msg=False, timeLimit=tijd, gapRel=gat, threads=1)
        if o.available():
            return o
    except Exception:
        pass
    return pulp.PULP_CBC_CMD(msg=False, timeLimit=tijd, gapRel=gat)


def kandidaten(spelers, xp, gws, squad, per_pos=14, goedkoop=3):
    """Je eigen vijftien, de besten per positie, de besten voor hun prijs en wat goedkope spelers."""
    som = {i: sum(xp.get(i, {}).get(g, 0.0) for g in gws) for i in spelers}
    uit = set(squad)
    for pos in VORM:
        ids = [i for i, p in spelers.items() if p["p"] == pos and som[i] > 0]
        n = 4 if pos == "GKP" else per_pos
        uit |= set(sorted(ids, key=lambda i: -som[i])[:n])
        uit |= set(sorted(ids, key=lambda i: -(som[i] - 0.55 * len(gws) * spelers[i]["c"]))[:n // 2])
        speelt = [i for i in ids if som[i] >= 1.8 * len(gws)]
        uit |= set(sorted(speelt, key=lambda i: (spelers[i]["c"], -som[i]))[:goedkoop])
    return sorted(uit)


def _team(m, pulp, spelers, x, s, c, vol):
    """Regels voor één gameweek. vol: 1, of 0 in een Free Hit-week (dan telt dit elftal niet)."""
    m += pulp.lpSum(s.values()) == 11 * vol
    m += pulp.lpSum(c.values()) == vol
    for pos, (n, lo, hi) in VORM.items():
        ids = [i for i in x if spelers[i]["p"] == pos]
        m += pulp.lpSum(x[i] for i in ids) == n
        m += pulp.lpSum(s[i] for i in ids) >= lo * vol
        m += pulp.lpSum(s[i] for i in ids) <= hi * vol
    for club in {spelers[i]["t"] for i in x}:
        ids = [i for i in x if spelers[i]["t"] == club]
        m += pulp.lpSum(x[i] for i in ids) <= 3
        m += pulp.lpSum(x[i] for i in ids if spelers[i]["p"] in ("GKP", "DEF")) <= 2
    for i in x:
        m += s[i] <= x[i]
        m += c[i] <= s[i]


def vrij_team(spelers, xp, g, budget, tijd=10):
    """Het beste team voor alleen gameweek g binnen het budget (Free Hit): (punten, ids, aanvoerder)."""
    import pulp
    e = {i: xp.get(i, {}).get(g, 0.0) for i in spelers}
    ids = set()
    for pos in VORM:
        rij = [i for i, p in spelers.items() if p["p"] == pos]
        ids |= set(sorted(rij, key=lambda i: -e[i])[:22]) | set(sorted(rij, key=lambda i: (spelers[i]["c"], -e[i]))[:3])
    V = pulp.LpVariable.dicts
    m = pulp.LpProblem("vrij", pulp.LpMaximize)
    x, s, c = V("x", ids, cat="Binary"), V("s", ids, 0, 1), V("c", ids, 0, 1)
    m += pulp.lpSum(e[i] * (s[i] + c[i] + BANK[spelers[i]["p"]] * (x[i] - s[i])) for i in ids)
    _team(m, pulp, spelers, x, s, c, 1)
    m += pulp.lpSum(spelers[i]["c"] * x[i] for i in ids) <= budget
    m.solve(_solver(tijd, 0.001))
    if pulp.LpStatus[m.status] != "Optimal":
        return None
    return (pulp.value(m.objective), [i for i in ids if x[i].value() > .5],
            max(ids, key=lambda i: c[i].value()))


def los(spelers, xp, squad, bank, vrij, gws, chips=(), vrijteams=None, later=None, nadruk=None,
        rollen=False, vast=None, verbied=None, niet_weg=None, max_week=3, verval=VERVAL, moeite=MOEITE,
        marge=HIT_MARGE, tijd=40, gat=0.0005,
        per_pos=14):
    """Het beste plan over `gws`.

    spelers  {id: {p, t, c, verkoop?}}; verkoop is wat je ervoor terugkrijgt
    xp       {id: {gameweek: verwachte punten}}
    chips    welke chips nog over zijn; vrijteams {gameweek: vrij_team()} voor de Free Hit
    later    {chip: punten} die een chip oplevert als je hem bewaart tot na deze weken
    nadruk   {id: factor}: telt zijn punten zwaarder of lichter mee (om van rivalen af te wijken)
    vast     {chip: gameweek} dwingt een chip af; verbied {gameweek: {chips}} sluit hem daar uit
    niet_weg {id: punten}: drempel om deze speler in de eerste week te verkopen
    rollen   geen transfer in de eerste week
    """
    import pulp
    K = kandidaten(spelers, xp, gws, squad, per_pos)
    e = lambda i, g: xp.get(i, {}).get(g, 0.0) * ((nadruk or {}).get(i, 1.0))
    koop = {i: spelers[i]["c"] for i in K}
    verk = {i: spelers[i].get("verkoop", koop[i]) for i in K}
    chips, later, vast = [c for c in CHIPS if c in chips], later or {}, vast or {}
    V = pulp.LpVariable.dicts
    m = pulp.LpProblem("plan", pulp.LpMaximize)
    x = {g: V("x%d" % g, K, cat="Binary") for g in gws}
    s, c, ti, to, bb, tc = ({g: V("%s%d" % (n, g), K, 0, 1) for g in gws} for n in ("s", "c", "ti", "to", "bb", "tc"))
    ch = {k: V("ch_" + k.replace("3", "t"), gws, cat="Binary") for k in CHIPS}
    fv, hit, geld = V("fv", gws, 0, MAX_VRIJ), V("hit", gws, 0), V("geld", gws, 0)
    doel = []
    for n, g in enumerate(gws):
        w, a = verval ** n, gws[n - 1] if n else None
        doel += [w * e(i, g) * (s[g][i] + c[g][i] + tc[g][i] + bb[g][i]
                                + BANK[spelers[i]["p"]] * (x[g][i] - s[g][i] - bb[g][i])) for i in K]
        doel.append(-(HIT + marge) * w * hit[g])
        wc, fh = ch["wildcard"][g], ch["freehit"][g]
        if (vrijteams or {}).get(g):
            doel.append(w * vrijteams[g][0] * fh)
        else:
            m += fh == 0
        _team(m, pulp, spelers, x[g], s[g], c[g], 1 - fh)
        for i in K:
            m += x[g][i] == ((1 if i in squad else 0) if a is None else x[a][i]) + ti[g][i] - to[g][i]
            m += tc[g][i] <= c[g][i]
            m += bb[g][i] <= x[g][i] - s[g][i]
            if spelers[i]["p"] == "GKP":
                m += ti[g][i] <= wc
                m += to[g][i] <= wc
        m += pulp.lpSum(tc[g].values()) == ch["3xc"][g]
        m += pulp.lpSum(bb[g].values()) <= 4 * ch["bboost"][g]
        m += pulp.lpSum(ch[k][g] for k in CHIPS) <= 1
        nt = pulp.lpSum(ti[g].values())
        m += nt <= max_week * (1 - fh) + 15 * wc
        doel.append(-moeite * nt)
        m += hit[g] >= nt - fv[g] - 15 * wc
        m += geld[g] == (bank if a is None else geld[a]) + pulp.lpSum(verk[i] * to[g][i] - koop[i] * ti[g][i] for i in K)
        if a is None:
            m += fv[g] == vrij
        else:
            m += fv[g] <= fv[a] - pulp.lpSum(ti[a].values()) + hit[a] + 1 + 15 * ch["wildcard"][a]
            m += fv[g] <= fv[a] + 1 - ch["wildcard"][a] - ch["freehit"][a]
    for n, g in enumerate(gws):                  # geen heen-en-weer: kopen en verkopen kost elke keer een transfer
        straks = gws[n + 1:n + BLIJFT]
        if straks:
            wc = pulp.lpSum(ch["wildcard"][h] for h in straks)
            for i in K:
                m += ti[g][i] + pulp.lpSum(to[h][i] for h in straks) <= 1 + wc
                m += to[g][i] + pulp.lpSum(ti[h][i] for h in straks) <= 1 + wc
    if rollen:
        m += pulp.lpSum(ti[gws[0]].values()) == 0
    for i, pt in (niet_weg or {}).items():
        if i in squad:
            doel.append(-pt * to[gws[0]][i])
    for k in CHIPS:
        tot = pulp.lpSum(ch[k].values())
        if k not in chips:
            m += tot == 0
        elif k in vast:
            m += tot == (1 if vast[k] in gws else 0)
            if vast[k] in gws:
                m += ch[k][vast[k]] == 1
        else:
            m += tot <= 1
        for g in gws:
            if k in (verbied or {}).get(g, ()):
                m += ch[k][g] == 0
        if k in chips:
            doel.append(later.get(k, 0.0) * (1 - tot))
    z = gws[-1]
    over = V("over", ["z"], 0, MAX_VRIJ)["z"]     # vrije transfers die je na de laatste week nog hebt
    m += over <= fv[z] - pulp.lpSum(ti[z].values()) + hit[z] + 1 + 15 * ch["wildcard"][z]
    m += over <= fv[z] + 1 - ch["wildcard"][z] - ch["freehit"][z]
    doel.append(VRIJ_WAARDE * verval ** len(gws) * over)
    m += pulp.lpSum(doel)
    m.solve(_solver(tijd, gat))
    if pulp.LpStatus[m.status] != "Optimal" or x[gws[0]][K[0]].value() is None:
        return None
    return _plan(spelers, xp, squad, gws, K, x, s, c, ti, to, ch, fv, hit, geld, vrijteams, pulp.value(m.objective))


def _plan(spelers, xp, squad, gws, K, x, s, c, ti, to, ch, fv, hit, geld, vrijteams, waarde):
    aan = lambda v: (v.value() or 0) > 0.5
    plan = []
    for g in gws:
        chip = next((k for k in CHIPS if aan(ch[k][g])), None)
        volg = {pos: n for n, pos in enumerate(VORM)}
        orde = lambda ids: sorted(ids, key=lambda i: (volg[spelers[i]["p"]], -spelers[i]["c"]))
        ids = [i for i in K if aan(x[g][i])]
        rij = {"gw": g, "chip": chip, "uit_id": orde(i for i in K if aan(to[g][i])),
               "in_id": orde(i for i in K if aan(ti[g][i])), "hits": int(round(hit[g].value() or 0)),
               "vrij": int(round(fv[g].value() or 0)), "bank": round(geld[g].value() or 0, 1), "team": ids}
        if chip == "freehit":
            rij["vrijteam"] = list(vrijteams[g][1])
        rij.update(opstelling(spelers, xp, rij.get("vrijteam") or ids, g))
        plan.append(rij)
    return {"waarde": round(waarde, 2), "plan": plan}


def opstelling(spelers, xp, ids, g):
    """De beste elf, de bank op volgorde en aanvoerder plus reserve, voor een gegeven vijftien."""
    e = lambda i: xp.get(i, {}).get(g, 0.0)
    per = {pos: sorted((i for i in ids if spelers[i]["p"] == pos), key=lambda i: -e(i)) for pos in VORM}
    elf = [i for pos, (_n, lo, _hi) in VORM.items() for i in per[pos][:lo]]
    rest = sorted((i for pos, (_n, lo, hi) in VORM.items() for i in per[pos][lo:hi]), key=lambda i: -e(i))
    elf += rest[:11 - len(elf)]
    bank = sorted((i for i in ids if i not in elf), key=lambda i: (spelers[i]["p"] == "GKP", -e(i)))
    band = sorted((i for i in elf if spelers[i]["p"] != "GKP"), key=lambda i: -e(i))
    return {"elf": elf, "bank_ids": bank, "cap": band[0], "vice": band[1],
            "punten": round(sum(map(e, elf)) + e(band[0]), 2)}
