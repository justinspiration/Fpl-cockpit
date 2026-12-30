"""Wat leverde elke chip echt op? Alleen gemeten punten, niets geschat.

Per chip vergelijken we met dezelfde week zonder de chip:
  3xc       wat de aanvoerder extra gaf boven de gewone dubbele punten
  bboost    de punten van de vier op de bank
  freehit   het gespeelde team min het team van de week ervoor
  wildcard  het team in de eerste vier weken min het team van ervoor, als dat
            niet was veranderd. Een week met een Free Hit telt daarin niet mee.
Het oude team houdt dezelfde opstelling en aanvoerder, met automatische wissels
volgens de regels van FPL. Strafpunten tellen mee, andere chips niet."""

WEKEN = 4


def _wissel():
    from archief import wissel
    return wissel


def oud_team(m, g, spelers):
    """Score van selectie m in gameweek g, met automatische wissels en de vice."""
    def wk(i):
        return (spelers.get(str(i)) or {}).get(str(g)) or {}
    pos = {p["id"]: p["p"] for p in m["picks"]}
    n = 0
    picks = []
    for p in sorted(m["picks"], key=lambda p: not p["basis"]):
        n += 1
        picks.append({"element": p["id"], "position": n, "multiplier": (2 if p["cap"] else 1) if n <= 11 else 0,
                      "is_captain": bool(p["cap"]), "is_vice_captain": p["id"] == m.get("vice")})
    uit = _wissel()(picks, lambda i: (pos.get(i), (wk(i).get("min") or 0) > 0))
    return sum((wk(p["element"]).get("pt") or 0) * p["multiplier"] for p in uit)


def kaal(m):
    """Score zonder chip: de basis plus één keer extra voor de aanvoerder, min straf."""
    return sum(p["pt"] * (2 if p["cap"] else 1) for p in m["picks"] if p["basis"]) - (m.get("straf") or 0)


def _weken(archief, historie, tot):
    spelers = (historie or {}).get("spelers") or {}
    bekend = {g for s in spelers.values() for g in s}
    weken = {int(g): w for g, w in ((archief or {}).get("gameweeks") or {}).items()
             if not w.get("voorlopig") and str(g) in bekend and int(g) <= tot}
    return spelers, {g: {str(m["entry"]): m for m in w.get("managers") or []} for g, w in weken.items()}


def verkocht(archief, historie, tot=99):
    """Per manager de speler die na zijn vertrek het meest scoorde: {entry: {id, n, t, gw, pt}}.

    Een Free Hit telt niet als verkoop, en wie later terugkwam ook niet."""
    spelers, per = _weken(archief, historie, tot)
    uit = {}
    for e in sorted({e for w in per.values() for e in w}):
        vorig, weg = {}, {}
        for g in sorted(per):
            m = per[g].get(e)
            if not m or m.get("chip") == "freehit":
                continue
            nu = {p["id"]: p for p in m["picks"]}
            for i in nu:
                weg.pop(i, None)
            for i, p in vorig.items():
                if i not in nu:
                    weg[i] = {"id": i, "n": p["n"], "t": p["t"], "gw": g}
            vorig = nu
        for x in weg.values():
            wk = spelers.get(str(x["id"])) or {}
            x["pt"] = sum((wk.get(str(g)) or {}).get("pt") or 0 for g in per if g >= x["gw"])
        if weg:
            uit[e] = max(weg.values(), key=lambda x: (x["pt"], -x["gw"]))
    return uit


def helft(archief, historie, tot=19):
    """Wat de Wrapped van de eerste helft nodig heeft en niet in het archief zelf staat."""
    return {"chips": chips(archief, historie, tot), "ex": verkocht(archief, historie, tot)}


def chips(archief, historie, tot=99):
    """[{entry, gw, chip, winst, ...}], alleen van weken die vaststaan."""
    spelers, per = _weken(archief, historie, tot)
    uit = []
    for g in sorted(per):
        for e, m in per[g].items():
            c = m.get("chip")
            r = {"entry": e, "gw": g, "chip": c}
            if c == "3xc":
                p = next((p for p in m["picks"] if p["cap"]), None)
                if not p:
                    continue
                r.update(winst=p["pt"], id=p["id"], n=p["n"], t=p["t"])
            elif c == "bboost":
                b = [p for p in m["picks"] if not p["basis"]]
                r.update(winst=sum(p["pt"] for p in b), bank=[[p["n"], p["pt"], p["t"]] for p in b])
            elif c in ("freehit", "wildcard"):
                vorig = next((per[x][e] for x in sorted(per, reverse=True)
                              if x < g and e in per[x] and per[x][e].get("chip") != "freehit"), None)
                if not vorig:
                    continue
                doel = [g] if c == "freehit" else [x for x in range(g, g + WEKEN)
                                                   if x in per and e in per[x] and per[x][e].get("chip") != "freehit"]
                nieuw, oud = sum(kaal(per[x][e]) for x in doel), sum(oud_team(vorig, x, spelers) for x in doel)
                r.update(winst=nieuw - oud, nieuw=nieuw, oud=oud, weken=len(doel),
                         af=c == "freehit" or g + WEKEN - 1 <= max(per))
            else:
                continue
            uit.append(r)
    return uit
