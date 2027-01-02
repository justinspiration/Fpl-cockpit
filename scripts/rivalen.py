"""Hoe een verstandige manager de rest van het seizoen speelt: snel genoeg om voor alle tien
de teams in de league uit te rekenen.

Elke week kijkt deze manager naar de beste losse transfer over de komende weken en doet hem
alleen als hij genoeg oplevert. Hij zet de beste elf op, kiest de beste aanvoerder en speelt
zijn Wildcard in een gegeven week. planner.py rekent nauwkeuriger, maar kost per team seconden
in plaats van milliseconden. Zo krijgen je rivalen geen stilstaand team: dan zou jouw kans veel
te hoog uitvallen. Alleen rekenwerk (numpy): geen bestanden, geen netwerk.
"""
import numpy as np

from planner import VORM, MAX_VRIJ, HIT

POS = list(VORM)
LAAG = [VORM[p][1] for p in POS]
HOOG = [VORM[p][2] for p in POS]
VOORUIT = 6               # zo veel weken kijkt hij vooruit
VERVAL = 0.88
VERS = 2.5                # zoveel extra moet het opleveren om iemand te verkopen die er net is
BANK = 0.1                # waarde van een bankspeler, als deel van zijn punten


def tabel(spelers, xp, gws, squads=(), ruis=None):
    """Alles in kolommen. ruis {id: factor}: de eigen kijk van deze manager op een speler."""
    nodig = set().union(*squads) if squads else set()
    ids = [i for i in spelers if i in nodig or max((xp.get(i, {}).get(g, 0) for g in gws), default=0) >= 2]
    E = np.array([[xp.get(i, {}).get(g, 0.0) for g in gws] for i in ids], float)
    if ruis is not None:
        E = E * np.array([ruis.get(i, 1.0) for i in ids])[:, None]
    clubs = {c: k for k, c in enumerate(sorted({spelers[i]["t"] for i in ids}))}
    return {"ids": ids, "nr": {i: k for k, i in enumerate(ids)}, "E": E, "gws": list(gws),
            "pos": np.array([POS.index(spelers[i]["p"]) for i in ids]),
            "club": np.array([clubs[spelers[i]["t"]] for i in ids]),
            "koop": np.array([spelers[i]["c"] for i in ids], float),
            "verk": np.array([spelers[i].get("verkoop", spelers[i]["c"]) for i in ids], float),
            "weg": np.array([spelers[i].get("status", "a") in ("u", "n") for i in ids])}


def beste_elf(e, pos, team, moet=None):
    """(som van de beste elf, elf). moet: deze speler staat er hoe dan ook in."""
    rij = sorted(team, key=lambda i: (i != moet, -e[i]))
    n, elf, rest = [0] * 4, [], []
    for i in rij:
        p = pos[i]
        if n[p] < LAAG[p] or i == moet:
            elf.append(i)
            n[p] += 1
        else:
            rest.append(i)
    for i in rest:
        if len(elf) == 11:
            break
        if n[pos[i]] < HOOG[pos[i]]:
            elf.append(i)
            n[pos[i]] += 1
    return sum(e[i] for i in elf), elf


def _ruil(t, team, bank, w0, weken, keeper=False, druk=None):
    """Beste losse ruil: (winst, eruit, erin). druk: punten die een miljoen kost; dan telt het
    budget niet als grens maar als prijs (voor _bouw). De punten van een nieuwe speler tellen alleen als
    hij de elf haalt; als aanvoerder tellen ze dubbel."""
    E, pos, club, koop, verk = t["E"], t["pos"], t["club"], t["koop"], t["verk"]
    W = [w for w in range(w0, min(len(t["gws"]), w0 + weken))]
    macht = np.array([VERVAL ** (w - w0) for w in W])
    nu = sum(m * _waarde(E[:, w], pos, team) for m, w in zip(macht, W))
    per_club = np.bincount(club[team], minlength=club.max() + 1)
    achter = np.bincount(club[[i for i in team if pos[i] < 2]], minlength=club.max() + 1)
    beste = (0.0, None, None)
    vrij = ~t["weg"]
    vrij[team] = False
    for uit in team:
        if pos[uit] == 0 and not keeper:
            continue
        kan = vrij & (pos == pos[uit])
        if druk is None:
            kan &= koop <= bank + verk[uit] + 1e-9
        kan &= per_club[club] - (club == club[uit]) < 3
        if pos[uit] < 2:
            kan &= achter[club] - (club == club[uit]) < 2
        J = np.flatnonzero(kan)
        if not len(J):
            continue
        rest = [i for i in team if i != uit]
        tot = np.full(len(J), -(t.get("vers") or {}).get(uit, 0.0))
        for m, w in zip(macht, W):
            e = E[:, w].copy()
            x, e[uit] = e[J], 0.0                     # de vertrekker als lege plek
            zonder, elf = beste_elf(e, pos, rest + [uit])
            met, _ = beste_elf(e, pos, rest + [uit], moet=uit)
            cap = max(e[i] for i in elf)
            som = sum(e[i] for i in rest)
            in_elf = np.maximum(zonder, met + x)
            tot += m * (in_elf * (1 - BANK) + BANK * (som + x) + np.maximum(cap, x))
        if druk is not None:
            tot -= druk * (koop[J] - verk[uit])
        k = int(tot.argmax())
        if tot[k] - nu > beste[0] + 1e-9:
            beste = (float(tot[k] - nu), uit, int(J[k]))
    return beste


def _waarde(e, pos, team):
    som, elf = beste_elf(e, pos, team)
    return som * (1 - BANK) + BANK * sum(e[i] for i in team) + max(e[i] for i in elf)


def _bouw(t, team, bank, w0, weken, rondes=30):
    """Nieuw team met een Wildcard of Free Hit. Losse ruilen lopen vast op het budget, daarom zoeken
    we eerst de prijs per miljoen waarbij het beste team precies betaalbaar is."""
    def ruil(team, bank, druk, rondes):
        t2, team = dict(t, verk=t["verk"].copy()), list(team)
        for _ in range(rondes):
            winst, uit, erin = _ruil(t2, team, bank, w0, weken, keeper=True, druk=druk)
            if uit is None or winst < 0.05:
                break
            bank = round(bank + t2["verk"][uit] - t["koop"][erin], 1)
            t2["verk"][erin] = t["koop"][erin]
            team = [i for i in team if i != uit] + [erin]
        return team, bank
    waarde = lambda ids: sum(VERVAL ** k * _waarde(t["E"][:, w], t["pos"], ids)
                             for k, w in enumerate(range(w0, min(len(t["gws"]), w0 + weken))))
    keus = [ruil(team, bank, None, rondes)]
    laag, hoog = 0.0, 1.2 * weken
    for _ in range(6):
        druk = (laag + hoog) / 2
        nieuw, geld = ruil(team, bank, druk, rondes)
        if geld < 0:
            laag = druk
        else:
            hoog = druk
            keus.append(ruil(nieuw, geld, None, 8))
    # Wie al in het team zat houdt zijn verkoopprijs; nagerekend ten opzichte van het begin.
    goed = []
    for ids, _geld in keus:
        geld = round(bank + sum(t["verk"][i] for i in team if i not in ids) - sum(t["koop"][i] for i in ids if i not in team), 1)
        if geld >= 0:
            goed.append((waarde(ids), ids, geld))
    _w, ids, geld = max(goed, key=lambda x: x[0]) if goed else (0, list(team), bank)
    return ids, geld


def beleid(t, squad, bank, vrij, w0=0, wildcard=None, drempel=1.5, spaar=0.6, vers=()):
    """Speelt vanaf kolom w0 tot het eind. Uit: rijen zoals planner.los(), met ids.

    drempel  zoveel moet een vrije transfer over de komende weken opleveren
    vers     spelers die hij net heeft gekocht: die gaan niet zomaar weer weg
    spaar    zoveel lager wordt de drempel per extra transfer die hij al bewaard heeft"""
    nr, ids, pos = t["nr"], t["ids"], t["pos"]
    t = dict(t, verk=t["verk"].copy())
    team, plan = [nr[i] for i in squad], []
    sinds = {nr[i]: w0 - 1 for i in vers if i in nr}
    for w in range(w0, len(t["gws"])):
        uit_, in_, chip, begin = [], [], None, vrij
        weken = VOORUIT
        t["vers"] = {i: VERS for i, k in sinds.items() if w - k < 4}
        if wildcard == t["gws"][w]:
            t["vers"] = {}
            nieuw, bank = _bouw(t, team, bank, w, weken + 2)
            uit_, in_, chip = [i for i in team if i not in nieuw], [i for i in nieuw if i not in team], "wildcard"
            team = nieuw
            for i in in_:
                t["verk"][i], sinds[i] = t["koop"][i], w
        else:
            while vrij > 0:
                winst, uit, erin = _ruil(t, team, bank, w, weken)
                if uit is None or winst < max(0.3, drempel - spaar * (vrij - 1)):
                    break
                bank = round(bank + t["verk"][uit] - t["koop"][erin], 1)
                t["verk"][erin], sinds[erin] = t["koop"][erin], w
                t["vers"][erin] = 99.0
                team = [i for i in team if i != uit] + [erin]
                uit_.append(uit)
                in_.append(erin)
                vrij -= 1
            vrij = min(MAX_VRIJ, vrij + 1)
        rij = zet_op(t, team, w)
        rij.update(gw=t["gws"][w], chip=chip, hits=0, vrij=begin, bank=bank, team=[ids[i] for i in team],
                   uit_id=[ids[i] for i in uit_], in_id=[ids[i] for i in in_])
        plan.append(rij)
    return plan


def zet_op(t, team, w):
    e, pos, ids = t["E"][:, w], t["pos"], t["ids"]
    _som, elf = beste_elf(e, pos, team)
    band = sorted((i for i in elf if pos[i] > 0), key=lambda i: -e[i])
    bank = sorted((i for i in team if i not in elf), key=lambda i: (pos[i] == 0, -e[i]))
    return {"elf": [ids[i] for i in elf], "bank_ids": [ids[i] for i in bank],
            "cap": ids[band[0]], "vice": ids[band[1]], "punten": round(float(_som + e[band[0]]), 2)}
