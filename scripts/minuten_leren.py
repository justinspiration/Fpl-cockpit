#!/usr/bin/env python3
"""Leert elke week opnieuw wie er speelt, uit de gespeelde gameweeks van dit seizoen.

Invoer: state/minuten_invoer.json (per gameweek wat we voor de deadline wisten: positie,
prijs, eigendom, status, speelkans en club; voorspellingen.py vult dat aan) en
state/historie.json (wat er echt gebeurde). Uitvoer: state/minutenmodel.json, met voor
elke week vooruit de kans op spelen en de kans op 60 minuten.

Gebruik:  python3 minuten_leren.py
"""
import json
import os
import sys
import time

import numpy as np

import model

STATE = model.STATE
VOORUIT = 6          # 0 = eerstvolgende gameweek; verder dan vijf weken blijft gelijk
MINIMUM = 1500       # regels waarmee leren zin heeft
REM = 3.3            # houdt de gewichten klein (L2), gekozen in de toets


def lees(naam):
    with open(os.path.join(STATE, naam), encoding="utf-8") as f:
        return json.load(f)


def geleerd(X, y):
    """Logistische regressie met L2, op gestandaardiseerde kenmerken."""
    m, s = X.mean(0), X.std(0)
    s[s == 0] = 1.0
    Z = np.c_[np.ones(len(X)), (X - m) / s]
    w, straf = np.zeros(Z.shape[1]), np.r_[0.0, np.full(X.shape[1], REM)]
    for _ in range(40):
        p = 1 / (1 + np.exp(-np.clip(Z @ w, -30, 30)))
        stap = np.linalg.solve((Z * (p * (1 - p))[:, None]).T @ Z + np.diag(straf + 1e-9), Z.T @ (y - p) - straf * w)
        w += stap
        if np.abs(stap).max() < 1e-7:
            break
    return {"b": round(float(w[0]), 5), "w": [round(float(v), 5) for v in w[1:]],
            "m": [round(float(v), 5) for v in m], "s": [round(float(v), 5) for v in s]}


def regels(invoer, historie, tot=99):
    """Per vooruitblik de kenmerken en de uitkomst, alleen uit gameweeks voor `tot`."""
    sp, gws = historie["spelers"], [g for g in historie["gws"] if g < tot and g not in (historie.get("voorlopig") or [])]
    uit = [([], [], []) for _ in range(VOORUIT)]
    # Blanks en dubbele gameweeks zeggen niets over de speler zelf.
    top = {}
    for sg, rij in invoer["per_gw"].items():
        for pid, r in rij.items():
            m = ((sp.get(pid) or {}).get(sg) or {}).get("min") or 0
            top[(r[5], int(sg))] = max(top.get((r[5], int(sg)), 0), m)
    for sg, rij in invoer["per_gw"].items():
        g = int(sg)
        eerder = [k for k in historie["gws"] if k < g]
        for pid, (pos, prijs, eig, status, kans, club) in rij.items():
            h = sp.get(pid) or {}
            voor = [k for k in eerder if top.get((club, k), 90) > 0]
            x = model.kenmerken(model.met_afwezig(h, voor, invoer["per_gw"], pid), pos, prijs, eig, status, kans)
            for v in range(VOORUIT):
                if g + v in gws and 0 < top.get((club, g + v), 90) <= 95:
                    m = (h.get(str(g + v)) or {}).get("min") or 0
                    uit[v][0].append(x); uit[v][1].append(m > 0); uit[v][2].append(m >= 60)
    return uit


def leer(invoer, historie, tot=99):
    blokken, n = [], []
    for X, speelt, zestig in regels(invoer, historie, tot):
        if len(X) < MINIMUM:
            break
        X = np.array(X, float)
        blokken.append({"speelt": geleerd(X, np.array(speelt, float)), "zestig": geleerd(X, np.array(zestig, float))})
        n.append(len(X))
    return {"kenmerken": model.KENMERKEN, "regels": n, "vooruit": blokken}


def main():
    uit = leer(lees("minuten_invoer.json"), lees("historie.json"))
    if not uit["vooruit"]:
        sys.exit("minutenmodel: te weinig gespeelde gameweeks, het vorige blijft staan")
    uit = {"bron": "FPL-data, gespeelde gameweeks van dit seizoen",
           "geleerd": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), **uit}
    pad = os.path.join(STATE, "minutenmodel.json")
    if os.path.exists(pad):
        oud = lees("minutenmodel.json")
        if oud.get("regels") == uit["regels"] and oud.get("kenmerken") == uit["kenmerken"]:
            print("Minutenmodel: niets nieuws om van te leren")
            return
    with open(pad + ".nieuw", "w", encoding="utf-8") as f:
        json.dump(uit, f, ensure_ascii=False, indent=1)
    os.replace(pad + ".nieuw", pad)
    print("Minutenmodel: geleerd van %d regels, %d weken vooruit" % (uit["regels"][0], len(uit["vooruit"])))


if __name__ == "__main__":
    main()
