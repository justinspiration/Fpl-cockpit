"""Speelt de rest van het seizoen duizenden keren na, duel voor duel.

Per wedstrijd loten we de doelpunten van beide clubs. Die doelpunten verdelen we over de
spelers die dan op het veld staan, en daaruit volgen goals, assists, clean sheets, tegen-
goals, reddingen, verdedigende acties, bonus en kaarten. Zo hangen de punten samen zoals in
het echt: scoort Arsenal, dan scoren hun aanvallers allemaal vaker en verliest de keeper van
de tegenstander zijn clean sheet. Alle teams in de league krijgen in elke naspeling dezelfde
wedstrijden, dus ook wie dezelfde spelers heeft stijgt en daalt samen.

Alleen rekenwerk (numpy): geen bestanden, geen netwerk. Gebruikt door transferplan.py.
"""
import numpy as np

import model as MODEL

RUIS_CLUB = 0.12          # zo ver kan een club structureel beter of slechter zijn dan gedacht
RUIS_SPELER = 0.18        # idem voor een speler


def speel(spelers, fx, gws, n=4000, zaad=1):
    """Punten en speeltijd van alle spelers in alle naspelingen.

    spelers  {id: {p, t, p90, vol, basis, duels: {gw: [[tegenstander, thuis, speelt, zestig]]}, gw: {gw: punten}}}
    fx       {club: {gw: [{opp, thuis, xg, xga}]}}
    Uit: {ids, plek: {id: kolom}, punten: [naspeling, speler, gw], mee: zelfde vorm, controle}
    """
    rng = np.random.default_rng(zaad)
    ids = sorted(spelers)
    plek = {i: k for k, i in enumerate(ids)}
    clubs = sorted(fx)
    aanval = {c: np.exp(rng.normal(0, RUIS_CLUB, n) - RUIS_CLUB ** 2 / 2) for c in clubs}
    achter = {c: np.exp(rng.normal(0, RUIS_CLUB, n) - RUIS_CLUB ** 2 / 2) for c in clubs}
    vorm = np.exp(rng.normal(0, RUIS_SPELER, (n, len(ids))) - RUIS_SPELER ** 2 / 2)
    P = np.zeros((n, len(ids), len(gws)), np.float32)
    M = np.zeros((n, len(ids), len(gws)), bool)
    per_club = {}
    for i in ids:
        per_club.setdefault(spelers[i]["t"], []).append(i)
    afwijking = []
    for w, g in enumerate(gws):
        for thuis in clubs:
            for duel in fx[thuis].get(g) or []:
                if not duel["thuis"]:
                    continue
                uit = duel["opp"]
                lh = duel["xg"] * aanval[thuis] * achter.get(uit, 1.0)
                la = duel["xga"] * aanval.get(uit, 1.0) * achter[thuis]
                gh, ga = rng.poisson(lh), rng.poisson(la)
                for club, opp, voor, tegen, lam, ltegen in ((thuis, uit, gh, ga, duel["xg"], duel["xga"]),
                                                            (uit, thuis, ga, gh, duel["xga"], duel["xg"])):
                    over, over_a = voor.copy(), voor.copy()
                    kans_over, kans_over_a = np.ones(n), np.ones(n)
                    for i in sorted(per_club.get(club, [])):
                        s = spelers[i]
                        rij = next((d for d in s["duels"].get(g, []) if d[0] == opp and bool(d[1]) == (club == thuis)), None)
                        if rij is None or rij[2] <= 0:
                            continue
                        k, p9, pos = plek[i], s["p90"], s["p"]
                        u = rng.random(n)
                        uur, mee = u < rij[3], u < rij[2]
                        deel = np.where(uur, s["vol"], 22.0) / 90.0 * mee
                        f = max(0.4, min(2.0, lam / s["basis"])) if s.get("basis") else 1.0
                        # Zijn deel van de goals van zijn club; wat een ander al had kan niet nog eens.
                        kg = np.minimum(0.95, p9["xg"] * f * deel * vorm[:, k] / lam)
                        goals = rng.binomial(over, np.clip(kg / np.maximum(kans_over, 0.05), 0, 1))
                        over, kans_over = over - goals, kans_over - kg
                        ka = np.minimum(0.95, p9["xa"] * MODEL.ASSIST * f * deel * vorm[:, k] / lam)
                        assists = rng.binomial(over_a, np.clip(ka / np.maximum(kans_over_a, 0.05), 0, 1))
                        over_a, kans_over_a = over_a - assists, kans_over_a - ka
                        pt = mee + uur + goals * MODEL.GOAL[pos] + assists * 3 - (rng.random(n) < 0.12 * deel)
                        pt = pt + MODEL.NUL[pos] * (uur & (tegen == 0))
                        if pos in ("GKP", "DEF"):
                            pt = pt - rng.binomial(tegen, np.clip(deel, 0, 1)) // 2
                        if pos == "GKP":
                            pt = pt + rng.poisson(p9["sv"] * ltegen / 1.4 * deel) // 3
                        else:
                            pt = pt + 2 * (uur & (rng.random(n) < MODEL.drempelkans(p9["dc"] * s["vol"] / 90.0, MODEL.DREMPEL[pos])))
                        raak = goals + assists
                        bonus = np.where(raak > 0, np.minimum(3, np.round(1.1 * raak + rng.random(n) * 1.2)),
                                         (rng.random(n) < p9["bo"] * 0.3 * deel) * rng.integers(1, 4, n))
                        P[:, k, w] += pt + bonus * mee
                        M[:, k, w] |= mee
    # Het rekenmodel en deze naspeling rekenen elk op hun eigen manier. Het verschil bewaren we
    # als controle; daarna trekken we het gemiddelde gelijk, zodat plan en kans hetzelfde zeggen.
    for i in ids:
        for w, g in enumerate(gws):
            doel, k = spelers[i]["gw"].get(g, 0.0), plek[i]
            mee = M[:, k, w]
            if mee.any():
                verschil = doel - P[:, k, w].mean()
                if doel >= 3:
                    afwijking.append(verschil)
                P[mee, k, w] += verschil / mee.mean()
    a = np.array(afwijking) if afwijking else np.zeros(1)
    return {"ids": ids, "plek": plek, "gws": list(gws), "punten": P, "mee": M, "n": n,
            "controle": {"gemiddeld": round(float(a.mean()), 2), "spreiding": round(float(a.std()), 2), "aantal": len(afwijking)}}


def weekscore(sim, spelers, rij, w):
    """Punten van één team in gameweek-kolom w, in elke naspeling: met automatische wissels,
    de reserve-aanvoerder en de chip. rij: {elf, bank_ids, cap, vice, chip, hits}."""
    P, M, plek = sim["punten"][:, :, w], sim["mee"][:, :, w], sim["plek"]
    n = sim["n"]
    elf = [i for i in rij["elf"] if i in plek]
    tot = sum((P[:, plek[i]] for i in elf), np.zeros(n, np.float32))
    if rij.get("chip") == "bboost":
        tot = tot + sum(P[:, plek[i]] for i in rij["bank_ids"] if i in plek)
    else:
        weg = {pos: sum((~M[:, plek[i]] for i in elf if spelers[i]["p"] == pos), np.zeros(n, int)).astype(int)
               for pos in ("GKP", "DEF", "MID", "FWD")}
        heeft = {pos: np.full(n, sum(spelers[i]["p"] == pos for i in rij["elf"])) for pos in weg}
        laag = {"DEF": 3, "MID": 2, "FWD": 1}
        for i in rij["bank_ids"]:
            if i not in plek:
                continue
            pos, mee, k = spelers[i]["p"], M[:, plek[i]].copy(), P[:, plek[i]]
            if pos == "GKP":
                erin = mee & (weg["GKP"] > 0)
                weg["GKP"] = weg["GKP"] - erin
                tot = tot + k * erin
                continue
            for q in [pos] + [x for x in laag if x != pos]:
                erin = mee & (weg[q] > 0)
                if q != pos:
                    erin &= heeft[q] > laag[q]
                weg[q] = weg[q] - erin
                heeft[q] = heeft[q] - erin
                heeft[pos] = heeft[pos] + erin
                tot = tot + k * erin
                mee &= ~erin
    keer = 2 if rij.get("chip") == "3xc" else 1
    c, v = rij["cap"], rij["vice"]
    if c in plek:
        tot = tot + keer * P[:, plek[c]]
        if v in plek:
            tot = tot + keer * P[:, plek[v]] * ~M[:, plek[c]]
    return tot - 4 * (rij.get("hits") or 0)


def weekscores(sim, spelers, plan):
    """Alle gameweeks van een plan: [naspeling, gw]."""
    kol = {g: w for w, g in enumerate(sim["gws"])}
    return np.stack([weekscore(sim, spelers, r, kol[r["gw"]]) for r in plan], axis=1)


def plekken(totalen):
    """Kans op plek 1 en op de eerste drie per team. totalen: {naam: [naspeling]}. Gelijk aan de
    top telt half, een derde enzovoort."""
    namen = list(totalen)
    T = np.stack([totalen[k] for k in namen], axis=1)
    top = T >= T.max(axis=1, keepdims=True) - 1e-6
    een = (top / top.sum(axis=1, keepdims=True)).mean(axis=0)
    rang = (T[:, :, None] < T[:, None, :]).sum(axis=2) + 1
    return {k: {"een": float(een[j]), "drie": float((rang[:, j] <= 3).mean()),
                "plek": float(rang[:, j].mean()), "punten": float(T[:, j].mean())} for j, k in enumerate(namen)}
