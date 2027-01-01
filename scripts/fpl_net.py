# -*- coding: utf-8 -*-
"""JSON ophalen bij FPL, met geduld.

Rond elke deadline antwoordt FPL een paar minuten niet of met een storing. Op
1 januari 2027 mislukte daardoor de eerste verversing na de deadline op één trage
aanroep. Een tijdelijke storing proberen we nu opnieuw; een echt antwoord zoals
404 (de picks zijn nog niet openbaar) niet.
"""
import json
import time
import urllib.error
import urllib.request

WACHT = (5, 15, 30, 45)      # seconden tussen de pogingen
# Alle wachttijd van één script samen: zo blijft het binnen zijn tijdslimiet als
# FPL langer plat ligt en tientallen adressen tegelijk niet antwoorden.
BUDGET = 120
_gewacht = 0


def tijdelijk(fout):
    if isinstance(fout, urllib.error.HTTPError):
        return fout.code == 429 or fout.code >= 500
    return isinstance(fout, (OSError, ValueError))


def haal_json(url, koppen, timeout=30):
    global _gewacht
    for pauze in WACHT + (None,):
        try:
            with urllib.request.urlopen(
                    urllib.request.Request(url, headers=koppen), timeout=timeout) as r:
                return json.load(r)
        except Exception as fout:
            if pauze is None or not tijdelijk(fout) or _gewacht + pauze > BUDGET:
                raise
            print("  [fpl] %s antwoordt niet (%s), over %d s opnieuw" % (url, fout, pauze))
            _gewacht += pauze
            time.sleep(pauze)
