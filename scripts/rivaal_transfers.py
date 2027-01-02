#!/usr/bin/env python3
"""Wat gaan de rivalen deze week doen? Hun transfers en chips zie je pas na de deadline, dus loten we ze.

De keuzes volgen uit wat deze tien managers in GW7 tot en met GW18 deden (115 weken zonder Wildcard of Free Hit).
Wie erin komt hangt af van de verwachte punten over vijf weken, hoeveel mensen hem hebben en vooral hoe hard dat
aantal stijgt. Wie eruit gaat is meestal de speler die iedereen verkoopt. Zie docs/REKENMODEL.md voor de toets.
"""
import numpy as np

AANTAL = (.29, .47, .20, .04)          # kans op 0, 1, 2 of 3 transfers
ERIN = (1.06, 1.02, 4.77)              # punten per week, log(bezit), stijging van log(bezit)
ERUIT = (-.38, -6.0)                   # punten per week, stijging van log(bezit)
CHIP = .14                             # kans dat iemand met chips er deze week een speelt: 10 keer in 70 weken
WEKEN = 5
MAX_CLUB = 3


def kenmerken(spelers, gw, bezit, was):
    """{id: (punten per week, log bezit, stijging)}. bezit en was: {id: procent}, nu en bij de vorige deadline."""
    lg = lambda x: float(np.log1p(max(0.0, x or 0)))
    uit = {}
    for i, s in spelers.items():
        xp = [v for g, v in s["gw"].items() if gw <= g < gw + WEKEN]
        uit[i] = (sum(xp) / max(1, len(xp)), lg(bezit.get(i)), lg(bezit.get(i)) - lg(was[i]) if i in was else 0.0)
    return uit


def _kies(rng, ids, w):
    w = np.exp(np.array(w) - max(w))
    return ids[int(rng.choice(len(ids), p=w / w.sum()))]


def loot(rng, m, spelers, K, kans=AANTAL):
    """Eén manier waarop manager m deze week wisselt: [(eruit, erin)]."""
    squad, bank, uit = list(m["squad"]), float(m["bank"]), []
    n = int(rng.choice(len(kans), p=np.array(kans) / sum(kans)))
    for _ in range(min(n, int(m.get("vrij") or 1) + 1)):
        weg = [i for i in squad if i in K and spelers[i]["p"] != "GKP" and i not in {b for _a, b in uit}]
        if not weg:
            break
        u = _kies(rng, weg, [ERUIT[0] * K[i][0] + ERUIT[1] * K[i][2] for i in weg])
        geld = bank + spelers[u].get("verkoop", spelers[u]["c"])
        per = {}
        for i in squad:
            if i != u and i in spelers:
                per[spelers[i]["t"]] = per.get(spelers[i]["t"], 0) + 1
        al = {a for a, _b in uit}
        kan = [i for i, s in spelers.items() if s["p"] == spelers[u]["p"] and i not in squad and i not in al and s["c"] <= geld + 1e-6
               and s["status"] in ("a", "d") and per.get(s["t"], 0) < MAX_CLUB and K[i][0] >= 1]
        if not kan:
            continue
        b = _kies(rng, kan, [sum(a * x for a, x in zip(ERIN, K[i])) for i in kan])
        squad[squad.index(u)], bank = b, round(geld - spelers[b]["c"], 1)
        uit.append((u, b))
    return uit


def kansen(rng, m, spelers, K, keer=400):
    """({erin: kans}, {eruit: kans}) over veel lotingen."""
    inn, weg = {}, {}
    for _ in range(keer):
        for u, b in loot(rng, m, spelers, K):
            weg[u], inn[b] = weg.get(u, 0) + 1 / keer, inn.get(b, 0) + 1 / keer
    top = lambda d: dict(sorted(d.items(), key=lambda x: -x[1]))
    return top(inn), top(weg)


def scenarios(rng, m, spelers, K, gws, later, aantal=24):
    """Teams waarmee deze rivaal kan starten, elk even waarschijnlijk: [{elf, bank, chip, kost}]. In een op de zeven
    speelt hij een chip; kost is wat die chip later waard was geweest."""
    import planner as P
    import rivalen as R
    xp, uit = {i: s["gw"] for i, s in spelers.items()}, []

    def erbij(ids, chip=None):
        o = P.opstelling(spelers, xp, ids, gws[0])
        uit.append({"elf": o["elf"], "bank": o["bank_ids"], "vice": o["vice"], "chip": chip if chip in ("bboost", "3xc") else None,
                    "kost": round(float((later.get(chip) or (0,))[0]), 1) if chip else 0})
    for _ in range(aantal):
        ruil = dict(loot(rng, m, spelers, K))
        erbij([ruil.get(i, i) for i in m["squad"]])
    chips = list(m.get("chips") or [])
    for n in range(round(aantal * CHIP / (1 - CHIP)) if chips else 0):
        chip, ids = chips[n % len(chips)], list(m["squad"])
        if chip in ("freehit", "wildcard"):
            kijk = gws[:1 if chip == "freehit" else 6]
            t = R.tabel(spelers, xp, kijk, [set(ids)], ruis={i: float(np.exp(rng.normal(0, .12))) for i in spelers})
            nieuw, _geld = R._bouw(t, [t["nr"][i] for i in ids if i in t["nr"]], float(m["bank"]), 0, len(kijk))
            ids = [t["ids"][k] for k in nieuw]
        erbij(ids, chip)
    return uit
