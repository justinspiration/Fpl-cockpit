"""Controleer de publicatie tegen de FPL-snapshots, zonder die te wijzigen."""
import json
from collections import Counter, defaultdict
from pathlib import Path

if __package__:
    from . import arena, awards
else:
    import arena
    import awards


def eis(ok, reden):
    if not ok:
        raise ValueError(reden)


def controleer(data, historie):
    arch = data["archief"]["gameweeks"]
    weken = data["awards"]["gameweeks"]
    seizoen = data["awards"]["seizoen"]
    eis(weken and set(arch) == set(weken), "Gameweeks ontbreken in archief of awards")
    richting = {k: hoog for k, _, _, hoog in awards.CATEGORIEEN}
    records = {}
    telling = defaultdict(Counter)
    aantal = 0
    for g in sorted(weken, key=int):
        blok = weken[g]
        ms = arch[g]["managers"]
        label = f"GW{g}"
        eis(blok["opgehaald"] and blok["opgehaald"] == arch[g]["opgehaald"]
            and blok["voorlopig"] == bool(arch[g].get("voorlopig")), label + " verouderde awards")
        bezit = Counter(p["id"] for m in ms for p in m["picks"])
        punten = {p["id"]: p["pt"] for m in ms for p in m["picks"]}
        scores = {}
        verwacht = defaultdict(dict)
        onbekend = set()
        for m in ms:
            e = str(m["entry"])
            bron = f"{label} manager {e}"
            ps = m["picks"]
            xi = [p for p in ps if p["basis"]]
            eis(len({p["id"] for p in ps}) == len(ps) == 15 and e not in scores, bron+" selectie")
            eis(all(p["pt"] is not None and p["pt"] == punten[p["id"]] for p in ps), bron+" spelerpunten")
            caps = [p["pt"] for p in ps if p["cap"]]
            # Als ook de vice niet speelde kent FPL geen multiplier toe.
            eis(len(caps) <= 1 and (caps or m["cap"] is None), bron+" aanvoerder")
            cap = caps[0] if caps else 0
            factor = 3 if m["chip"] == "3xc" else 2
            kans = sorted((bezit[p["id"]], -p["pt"]) for p in xi if p["pt"] >= 6)
            scores[e] = m["punten"] - m["straf"]
            bonus = 0
            for p in ps:
                if p["min"]:
                    rij = historie.get(str(p["id"]), {}).get(g)
                    eis(rij and isinstance(rij.get("uit"), dict), bron+" bonusbron ontbreekt")
                    # Historie bewaart in een aanwezige rij alleen niet-nul velden.
                    eis(rij.get("pt", 0) == p["pt"], bron+" punten wijken af van historie")
                    if p["basis"]:
                        bonus += rij["uit"].get("bonus", 0)
            waarden = dict(score=scores[e], aanvoerder=cap*factor, bonus=bonus,
                           bandfout=max(0, (max(p["pt"] for p in xi)-cap)*(factor-1)),
                           gok=-kans[0][1]*(len(ms)+1-kans[0][0]) if kans else 0,
                           bank=0 if m["chip"] == "bboost" else sum(p["pt"] for p in ps if not p["basis"]),
                           club=max(Counter(p["t"] for p in xi).values()),
                           nullen=sum(p["pt"] <= 2 for p in xi),
                           meeloper=round(sum(bezit[p["id"]]-1 for p in ps)/((len(ms)-1)*len(ps))*100),
                           muur=sum(p["pt"] for p in xi if p["p"] in ("DEF","GKP")))
            if m.get("waarde"):
                waarden["waarde"] = m["waarde"]
            oud = next((x for t in (1, 2) for x in arch.get(str(int(g)-t), {}).get("managers", [])
                        if str(x["entry"]) == e and x["chip"] != "freehit"), None)
            if oud and m["chip"] not in ("freehit", "wildcard"):
                ids = {p["id"] for p in oud["picks"]}
                uit = ids - {p["id"] for p in ps}
                verkocht = []
                for i in uit:
                    pt = historie.get(str(i), {}).get(g, {}).get("pt")
                    verkocht.append(pt if pt is not None else punten.get(i))
                if None in verkocht:
                    onbekend.add(e)
                elif uit:
                    waarden["transfer"] = sum(p["pt"] for p in ps if p["id"] not in ids)-sum(verkocht)-m["straf"]
            for k, v in waarden.items():
                verwacht[k][e] = v

        if onbekend:
            verwacht.setdefault("transfer", {})  # categorie blijft zichtbaar bij ontbrekende verkoopscores
        cats = {c["sleutel"]: c for c in blok["categorieen"]}
        eis(len(cats) == len(blok["categorieen"]) and cats.keys() == verwacht.keys(), label+" categorieën")
        eis(set(cats.get("transfer", {}).get("onbekend", {})) == onbekend, label+" onbekende verkoopscores")
        for k, c in cats.items():
            w = verwacht[k]
            fout = f"{label} {k}"
            eis({e: r["waarde"] for e, r in c["alles"].items()} == w, fout+" punten")
            aantal += len(w)
            gelijk = len(set(w.values())) <= 1
            eis(c["gelijk"] == gelijk, fout+" gelijke stand")
            for kant, soort in (("winnaar","beste"), ("verliezer","slechtste")):
                if gelijk:
                    eis(not c.get(kant), fout+" onterechte prijs")
                    continue
                hoog = richting[k] == (kant == "winnaar")
                waarde = (max if hoog else min)(w.values())
                ids = [e for e in w if w[e] == waarde]
                eis(c[kant]["waarde"] == waarde and sorted(c[kant]["entries"]) == sorted(ids), fout+" gedeelde prijs")
                if blok["voorlopig"]:
                    continue
                if k != "transfer" or (waarde > 0 if hoog else waarde < 0):
                    for e in ids:
                        telling[e, kant][k] += 1
                key = (k, soort)
                if key not in records or (waarde > records[key][0] if hoog else waarde < records[key][0]):
                    records[key] = (waarde, [])
                if records[key][0] == waarde:
                    records[key][1].append((int(g), sorted(c[kant]["teams"])))
        controleer_arena(data["arena"], int(g), scores, blok["voorlopig"])

    eis(len(records) == len(seizoen["records"]), "Aantal records")
    for r in seizoen["records"]:
        key = (r["categorie"], r["kant"])
        echt = [(h["gw"], sorted(h["teams"])) for h in r["houders"]]
        eis(records.pop(key, None) == (r["waarde"], echt), f"Record {key}")
    for m in seizoen["tabel"]:
        for kant, veld in (("winnaar","gewonnen"), ("verliezer","verloren")):
            tel = telling.pop((str(m["entry"]), kant), Counter())
            eis(tel == Counter(m[veld]) and sum(tel.values()) == m[veld+"_totaal"], veld+" seizoen")
        eis(m["saldo"] == m["gewonnen_totaal"]-m["verloren_totaal"], "Seizoenssaldo")
    eis(not telling, "Manager ontbreekt in seizoensstand")
    return aantal


def controleer_arena(a, g, scores, voorlopig):
    if g < a["start_gw"]:
        return
    duels = a["duels"][str(g)]
    paren = arena.paren_voor(g, a["entries"], a["start_gw"])
    eis([(d["a"], d["b"]) for d in duels] == list(paren), f"GW{g} Arena indeling")
    for d in duels:
        x, y = d["a"], d["b"]
        gespeeld = x in scores and y in scores
        eis(d["gespeeld"] == gespeeld, f"GW{g} Arena deelname")
        if gespeeld:
            sx, sy = scores[x], scores[y]
            winnaar = x if sx > sy else y if sy > sx else None
            eis((d["sa"],d["sb"],d.get("winnaar"),d["voorlopig"]) == (sx,sy,winnaar,voorlopig),
                f"GW{g} Arena uitslag {x} tegen {y}")


if __name__ == "__main__":
    root = Path(__file__).resolve().parent
    data = json.loads((root.parent/"data/awards.json").read_text(encoding="utf8"))
    historie = json.loads((root/"state/historie.json").read_text(encoding="utf8"))
    archief = json.loads((root/"state/league_archief.json").read_text(encoding="utf8"))
    eis(archief["gameweeks"] == data["archief"]["gameweeks"], "Gepubliceerde teams wijken af van het archief")
    print(controleer(data, historie["spelers"]), "awardwaarden gecontroleerd")
