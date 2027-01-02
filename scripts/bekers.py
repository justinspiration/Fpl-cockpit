#!/usr/bin/env python3
"""Lege en dubbele gameweeks als kans, niet als feit.

Een club in de finale van de EFL Cup speelt zijn competitieduel van dat weekend op een ander moment; een club in de
halve finale van de FA Cup ook. Welke clubs dat worden weten we nog niet, dus loten we het: wie doorgaat volgt uit de
ploegsterktes, wanneer het duel wordt ingehaald uit scripts/state/dubbele_weken.json (met bron). Zodra FPL een duel
verplaatst staat het gewoon in het programma en doet het hier niets meer.
"""
import math

TWEEDE = 0.9              # het tweede duel in een week telt iets minder: rust


def door(a, b, teams):
    """Kans dat a van b wint over twee duels, met Poisson op de ploegsterktes. Gelijk is een muntje."""
    gem = sum(t["xga"] for t in teams.values()) / len(teams)
    lam = lambda x, y: 2 * teams[x]["xgf"] / 38.0 * teams[y]["xga"] / gem          # thuis 1,1 en uit 0,9: samen 2
    la, lb = lam(a, b), lam(b, a)
    p = lambda k, l: math.exp(-l) * l ** k / math.factorial(k)
    return sum(p(i, la) * p(j, lb) * (1 if i > j else .5) for i in range(20) for j in range(i + 1))


def finale(beker, teams):
    """{club: kans op de EFL Cup-finale}. finalisten in het bestand gaat voor."""
    uit = {}
    for c in beker.get("finalisten") or []:
        uit[c] = 1.0
    if not uit:
        for a, b in beker.get("halve_finales") or []:
            if a in teams and b in teams:
                uit[a] = door(a, b, teams)
                uit[b] = 1 - uit[a]
    return uit


def inhaal(beker, club):
    """{gameweek: kans} voor het ingehaalde duel van deze finalist."""
    return {int(g): float(k) for g, k in ((beker.get("inhaal") or {}).get(club) or (beker.get("inhaal") or {}).get("anders") or {}).items()}


def tegenstander(fx, club, g):
    d = (fx.get(club) or {}).get(str(g)) or []
    return d[0][0] if len(d) == 1 else None


def verschoven(beker, fx, teams):
    """Wat we van de EFL Cup verwachten: {club: [(van, naar, kans)]}, ook voor de tegenstander van de finalist."""
    van, uit = beker.get("finale_gw"), {}
    for c, k in finale(beker, teams).items():
        opp = tegenstander(fx, c, van) if van else None
        for g, w in inhaal(beker, c).items() if opp else []:
            for x in (c, opp):
                uit.setdefault(x, []).append((van, g, k * w))
    return uit


def verwacht(spelers, beker, fx, teams):
    """Verwachte punten met de kans op verplaatsing erin. Geeft per speler een nieuwe lijst; de rest blijft gelijk."""
    v = verschoven(beker, fx, teams)
    uit = {}
    for i, s in spelers.items():
        gw = dict(s["gw"])
        for van, naar, k in v.get(s["t"], []):
            if van in s["gw"] and naar in gw:
                gw[van] -= k * s["gw"][van]
                gw[naar] += k * TWEEDE * s["gw"][van]
        uit[i] = dict(s, gw=gw) if s["t"] in v else s
    return uit


def loot(rng, beker, fx, teams, gws):
    """Eén manier waarop het kan lopen: [(club, van, naar)]. Alleen voor wat nog niet in het programma staat."""
    uit, van = [], beker.get("finale_gw")
    kies = lambda p: int(rng.choice(list(p), p=[w / sum(p.values()) for w in p.values()]))
    if van in gws:
        vast = [c for c in beker.get("finalisten") or []]
        if not vast:
            kans = finale(beker, teams)
            vast = [a if rng.random() < kans[a] else b for a, b in beker.get("halve_finales") or [] if a in kans]
        for c in vast:
            opp, p = tegenstander(fx, c, van), inhaal(beker, c)
            if opp and p:
                naar = kies(p)
                uit += [(x, van, naar) for x in (c, opp)]
    half, p = beker.get("fa_halve_gw"), {int(g): w for g, w in (beker.get("fa_inhaal") or {}).items()}
    if half in gws and p:
        clubs = [c for c in teams if tegenstander(fx, c, half)]
        w = [(teams[c]["xgf"] / teams[c]["xga"]) ** 1.5 for c in clubs]
        if len(clubs) >= 4:
            for c in rng.choice(clubs, 4, replace=False, p=[x / sum(w) for x in w]):
                opp = tegenstander(fx, c, half)
                if all(x[0] != c or x[1] != half for x in uit):           # twee halvefinalisten kunnen tegen elkaar staan
                    naar = kies(p)
                    uit += [(x, half, naar) for x in (str(c), opp)]
    return uit
