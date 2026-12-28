#!/usr/bin/env python3
"""Wacht tot een gameweek klaar is, zodat de awards dezelfde avond online staan.

wacht.py nodig  ->  "ja" als de laatste wedstrijd van een gameweek die nog niet
                    in het archief staat bijna begint, bezig is of net voorbij is
wacht.py wacht  ->  "klaar" zodra alle punten er zijn, "later" als deze taak te
                    lang duurt, "niets" als er niets te wachten valt
"""
import sys
import time
from datetime import datetime

import archief

UUR = 3600
VOORAF, ERNA = 12 * UUR, 24 * UUR       # hoe ver rond de laatste aftrap we wachten
DUUR, TUSSEN = 5.5 * UUR, 4 * 60        # hoe lang één taak wacht, en hoe vaak hij kijkt


def laatste_aftrap(fx):
    t = [f["kickoff_time"] for f in fx or [] if f.get("kickoff_time")]
    return datetime.fromisoformat(max(t).replace("Z", "+00:00")).timestamp() if t else None


def moet(fx, bewaard, nu):
    t = laatste_aftrap(fx)
    return not bewaard and t is not None and t - VOORAF <= nu <= t + ERNA


def pauze(fx, nu):
    """Tot het einde van de laatste wedstrijd hoeven we niet te kijken."""
    return max(TUSSEN, (laatste_aftrap(fx) or 0) + 1.75 * UUR - nu)


def wedstrijden():
    """De gameweek waarvan de deadline als laatste voorbij is, en zijn wedstrijden."""
    bs = archief.get(archief.BASE + "/bootstrap-static/") or {}
    g = next((e["id"] for e in bs.get("events", []) if e.get("is_current")), None)
    return g, (archief.get("%s/fixtures/?event=%d" % (archief.BASE, g)) or []) if g else []


def wacht(haal=wedstrijden, weken=None, klok=time.time, slaap=time.sleep):
    weken = archief.laad()["gameweeks"] if weken is None else weken
    begin = klok()
    while klok() - begin < DUUR:
        # Eerst slapen: mislukte de vorige ronde, dan starten we er niet de ene na de andere.
        g, fx = haal()
        if g and fx and not moet(fx, str(g) in weken, klok()):
            return "niets"
        slaap(min(pauze(fx, klok()), max(1, begin + DUUR - klok())))
        g, fx = haal()
        if archief.compleet(fx):
            return "klaar"
    return "later"


if __name__ == "__main__":
    if sys.argv[1:] == ["nodig"]:
        g, fx = wedstrijden()
        print("ja" if g and moet(fx, str(g) in archief.laad()["gameweeks"], time.time()) else "nee")
    else:
        print(wacht())
