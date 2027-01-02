#!/usr/bin/env python3
"""De nieuwsronde: op de dag van elke deadline alle twintig clubs langs, met bron.

Zelf weten wie er begint is de grootste winst die er nog in de cijfers zit: gemeten ongeveer 1,1 punt per week.
FPL loopt achter bij rust, rolwissels en twijfelgevallen; een trainer zegt het eerst op de persconferentie.

    python3 scripts/nieuwsronde.py wie               wie je per club moet nakijken, de belangrijkste eerst
    python3 scripts/nieuwsronde.py zet ronde.json    de uitkomst keuren en in state/starters.json zetten

ronde.json: {"clubs": {"ARS": {"bron": url, "datum": "JJJJ-MM-DD", "kort": "..."}, ... alle 20},
             "spelers": {"Saka|ARS": {"minuten_factor": 0.4, "reden": "...", "bron": url, "datum": "...", "gw": 20}}}
minuten_factor is de kans dat hij een uur of langer speelt als hij fit is. Met gw telt het alleen die week (rust),
zonder gw vier weken (een nieuwe rol). Geen nieuws over een speler? Dan niets invullen: het model weet dat al.
"""
import datetime as dt
import json
import os
import sys

HIER = os.path.dirname(os.path.abspath(__file__))
STATE = os.path.join(HIER, "state", "starters.json")
DATA = os.path.join(os.path.dirname(HIER), "data")
OUD = 5                   # nieuws van langer geleden gaat niet over dit duel


def lees(pad):
    with open(pad, encoding="utf-8") as f:
        return json.load(f)


def wie(d):
    """{club: [(gewicht, naam, wat we nu denken)]}: wie in een team van de league zit of kandidaat is."""
    T = d.get("transferplan") or {}
    tel, ik = {}, set()
    for m in (T.get("meter") or {}).get("teams") or []:
        for i in m["elf"] + m["bank"]:
            tel[i] = tel.get(i, 0) + 1
            if m["ik"]:
                ik.add(i)
    plan = {i for r in (T.get("beste") or {}).get("plan") or [] for i in r.get("in_id") or []} | {c["id"] for c in T.get("curve") or []}
    uit = {}
    for p in d["db"]:
        g = (10 if p["id"] in ik else 0) + (6 if p["id"] in plan else 0) + tel.get(p["id"], 0)
        onzeker = p["status"] != "a" or p.get("minbron") or 25 <= (p.get("p60") or 0) <= 85
        if g and (onzeker or p["id"] in ik or p["id"] in plan):
            uit.setdefault(p["t"], []).append((g, p["n"], "uur spelen %s%%%s%s" % (
                p.get("p60"), ", FPL: " + p["news"] if p.get("news") else "", ", met de hand" if p.get("minbron") else "")))
    return {c: sorted(uit.get(c, []), key=lambda x: -x[0]) for c in sorted({p["t"] for p in d["db"]})}


def keur(ronde, d, vandaag):
    """Alles wat er mis is aan een ronde. Leeg betekent goed."""
    clubs, namen = {p["t"] for p in d["db"]}, {}
    for p in d["db"]:
        namen["%s|%s" % (p["n"], p["t"])] = namen.get("%s|%s" % (p["n"], p["t"]), 0) + 1
    fout = ["%s ontbreekt" % c for c in sorted(clubs - set(ronde.get("clubs") or {}))]
    fout += ["%s is geen club" % c for c in sorted(set(ronde.get("clubs") or {}) - clubs)]

    def bron(wat, x):
        if not str(x.get("bron") or "").startswith("https://"):
            fout.append("%s: geen bron" % wat)
        try:
            dagen = (vandaag - dt.date.fromisoformat(str(x.get("datum")))).days
            if not 0 <= dagen <= OUD:
                fout.append("%s: bron van %s" % (wat, x.get("datum")))
        except ValueError:
            fout.append("%s: geen datum" % wat)
    for c, x in (ronde.get("clubs") or {}).items():
        bron(c, x)
    for k, x in (ronde.get("spelers") or {}).items():
        bron(k, x)
        if namen.get(k) != 1:
            fout.append("%s: %s in de spelerslijst" % (k, "staat niet" if k not in namen else "staat dubbel"))
        f = x.get("minuten_factor")
        if isinstance(f, bool) or not isinstance(f, (int, float)) or not 0 <= f <= 1:
            fout.append("%s: minuten_factor moet tussen 0 en 1 liggen" % k)
        if not x.get("reden"):
            fout.append("%s: geen reden" % k)
        if x.get("gw") not in (None, d["gw"]):
            fout.append("%s: gaat over GW%s" % (k, x.get("gw")))
    return fout


def zet(starters, ronde, d, nu):
    """Het nieuwe starters.json. Nieuws voor één week uit een vorige ronde vervalt."""
    oud = {k: v for k, v in (starters.get("spelers") or {}).items() if v.get("gw") in (None, d["gw"])}
    return {**starters, "bijgewerkt": nu.date().isoformat(), "spelers": {**oud, **(ronde.get("spelers") or {})},
            "nieuwsronde": {"gw": d["gw"], "klaar_op": nu.strftime("%Y-%m-%dT%H:%MZ"), "clubs": ronde["clubs"]}}


def main():
    d, nu = lees(os.path.join(DATA, "dashboard.json")), dt.datetime.now(dt.timezone.utc)
    if sys.argv[1:2] == ["zet"] and len(sys.argv) == 3:
        ronde = lees(sys.argv[2])
        fout = keur(ronde, d, nu.date())
        if fout:
            sys.exit("[nieuwsronde] niet opgeslagen:\n  " + "\n  ".join(fout))
        nieuw = zet(lees(STATE), ronde, d, nu)
        with open(STATE, "w", encoding="utf-8") as f:
            json.dump(nieuw, f, ensure_ascii=False, indent=2)
        return print("[nieuwsronde] GW%d: %d clubs, %d spelers aangepast" % (d["gw"], len(ronde["clubs"]), len(ronde.get("spelers") or {})))
    print("GW%d, deadline %s" % (d["gw"], d["deadline_utc"]))
    for c, rij in wie(d).items():
        print("%s\n%s" % (c, "\n".join("   %-18s %s" % (n, w) for _g, n, w in rij[:8]) or "   niemand in de league"))


if __name__ == "__main__":
    main()
