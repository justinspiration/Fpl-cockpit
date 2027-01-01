#!/usr/bin/env python3
"""Vaste verversrondes rond elke deadline: drie uur, een uur en twintig minuten ervoor,
en drie kwartier en anderhalf uur erna.

GitHub slaat geplande rondes soms uren over. Juist voor de deadline komt het
blessurenieuws binnen, dus dan wacht een aparte taak (deadline.yml) het moment af.
Erna zet FPL de teams klaar; dan moet de cockpit door naar de volgende gameweek.

deadline.py nodig          ->  "ja" als er binnen tien uur een deadline is, of net een was
deadline.py wacht [begin]  ->  slaapt tot het volgende moment en zegt dan "nu"; "klaar" als
                               er niets meer komt, "later" als de taak te lang loopt
"""
import sys
import time
from datetime import datetime

import archief

UUR = 3600
VOORAF = (3 * UUR, UUR, 20 * 60, -45 * 60, -90 * 60)     # onder nul: na de deadline
BINNEN, DUUR = 10 * UUR, 5.5 * UUR


def deadlines():
    bs = archief.get(archief.BASE + "/bootstrap-static/") or {}
    return [datetime.fromisoformat(e["deadline_time"].replace("Z", "+00:00")).timestamp()
            for e in bs.get("events", []) if e.get("deadline_time")]


def volgende(tijden, nu):
    """Het eerstvolgende moment om te verversen, of None als dat verder dan tien uur weg is."""
    m = [d - v for d in tijden for v in VOORAF if d - v > nu + 60 and d - nu <= BINNEN]
    return min(m, default=None)


def wacht(begin, haal=deadlines, klok=time.time, slaap=time.sleep):
    moment = volgende(haal(), klok())
    if moment is None:
        return "klaar"
    if moment > begin + DUUR:
        slaap(max(0, begin + DUUR - klok()))
        return "later"
    slaap(max(0, moment - klok()))
    return "nu"


if __name__ == "__main__":
    if sys.argv[1:] == ["nodig"]:
        print("ja" if volgende(deadlines(), time.time()) else "nee")
    else:
        print(wacht(float(sys.argv[2]) if len(sys.argv) > 2 else time.time()))
