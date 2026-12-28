"""Tests voor scripts/archief.py en scripts/wacht.py. Draaien: python3 -m unittest tests/test_archief.py"""
import contextlib
import copy
import io
import json
import os
import random
import subprocess
import sys
import tempfile
import unittest
from unittest import mock

HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HIER, "..", "scripts"))
import archief  # noqa: E402
import wacht  # noqa: E402

POS = ["GKP"] + ["DEF"] * 4 + ["MID"] * 4 + ["FWD"] * 2 + ["GKP", "DEF", "MID", "FWD"]


def duel(klaar=False, voorlopig=True, bonus=True, aftrap="2026-12-27T19:00:00Z"):
    return {"finished": klaar, "finished_provisional": voorlopig, "kickoff_time": aftrap,
            "stats": [{"identifier": "bonus", "h": [{"element": 1, "value": 3}] if bonus else [], "a": []}]}


def picks(cap=11, vice=10, factor=2, bank=0):
    return [{"element": i, "position": i, "multiplier": factor if i == cap else 1 if i <= 11 else bank,
             "is_captain": i == cap, "is_vice_captain": i == vice} for i in range(1, 16)]


class Compleet(unittest.TestCase):
    def test_bonus_maakt_de_week_compleet(self):
        self.assertTrue(archief.compleet([duel(), duel(klaar=True, bonus=False)]))
        self.assertFalse(archief.compleet([duel(), duel(bonus=False)]))
        self.assertFalse(archief.compleet([duel(), duel(voorlopig=False)]))
        self.assertFalse(archief.compleet([]))


class Wissel(unittest.TestCase):
    def test_gelijk_aan_de_app(self):
        """Dezelfde teams door wissels.mjs: volgorde en vermenigvuldigers moeten gelijk zijn."""
        rnd, gevallen = random.Random(7), []
        for _ in range(400):
            basis = [0] * 11
            f = rnd.choice([(3, 4, 3), (3, 5, 2), (4, 4, 2), (5, 4, 1), (5, 2, 3), (4, 5, 1)])
            rest = [5 - f[0], 5 - f[1], 3 - f[2]]
            bank = ["DEF"] * rest[0] + ["MID"] * rest[1] + ["FWD"] * rest[2]
            rnd.shuffle(bank)
            pos = ["GKP"] + ["DEF"] * f[0] + ["MID"] * f[1] + ["FWD"] * f[2] + ["GKP"] + bank
            cap, vice = rnd.sample(range(1, 12), 2)
            ps = picks(cap, vice, rnd.choice([2, 2, 3]), 1 if rnd.random() < .1 else 0)
            gevallen.append((ps, pos, [rnd.random() > .3 for _ in basis + [0] * 4]))
        js = """import {wissel} from %s; import {readFileSync} from "node:fs";
          console.log(JSON.stringify(JSON.parse(readFileSync(0,"utf8")).map(([ps,pos,sp])=>
            wissel(ps.map(x=>[x.element,x.multiplier,x.is_captain?1:0,x.is_vice_captain?1:0]),
              id=>({p:pos[id-1],speelde:sp[id-1],weg:!sp[id-1]})).p.map(q=>q.slice(0,2)))))""" % json.dumps(
            "file://" + os.path.abspath(os.path.join(HIER, "..", "supabase/functions/arena-live/wissels.mjs")))
        app = json.loads(subprocess.run(["node", "--input-type=module", "-e", js], input=json.dumps(gevallen),
                                        capture_output=True, text=True, check=True).stdout)
        for (ps, pos, sp), verwacht in zip(gevallen, app):
            uit = archief.wissel(ps, lambda i: (pos[i - 1], sp[i - 1]))
            self.assertEqual([[x["element"], x["multiplier"]] for x in uit], verwacht)
            nog = archief.wissel(uit, lambda i: (pos[i - 1], sp[i - 1]))
            self.assertEqual([x["element"] for x in nog], [x["element"] for x in uit])


class Archief(unittest.TestCase):
    """De hele ronde met een nagemaakte FPL."""

    def draai(self, map_, officieel, punten11, duels):
        el = [{"id": i, "web_name": "S%d" % i, "team": 1, "element_type": {"GKP": 1, "DEF": 2, "MID": 3, "FWD": 4}[POS[i - 1]],
               "now_cost": 50} for i in range(1, 16)]
        stats = [{"id": i, "stats": {"total_points": 0 if i == 5 else punten11 if i == 11 else i, "minutes": 0 if i == 5 else 90}}
                 for i in range(1, 16)]
        antwoord = {
            "/bootstrap-static/": {"element_types": [{"id": n, "singular_name_short": k} for n, k in enumerate(["GKP", "DEF", "MID", "FWD"], 1)],
                                   "teams": [{"id": 1, "short_name": "AAA"}], "elements": el,
                                   "events": [{"id": 1, "finished": officieel, "deadline_time": "2026-01-01T00:00:00Z"}]},
            "/fixtures/?event=1": duels, "/event/1/live/": {"elements": stats},
            "/leagues-classic/9/standings/": {"standings": {"results": [{"entry": 7, "entry_name": "T", "player_name": "M"}]}},
            "/entry/7/event/1/picks/": {"picks": picks(), "active_chip": None,
                                        "entry_history": {"points": 500, "event_transfers_cost": 4, "value": 1000, "bank": 0, "event_transfers": 2}}}
        pad = os.path.join(map_, "league_archief.json")
        with open(os.path.join(map_, "ids.json"), "w") as f:
            json.dump({"entry_id": 7, "league_id": 9}, f)
        with mock.patch.multiple(archief, STATE=map_, PAD=pad, get=lambda u: copy.deepcopy(antwoord[u[len(archief.BASE):]])), \
                contextlib.redirect_stdout(io.StringIO()):
            archief.main()
            return archief.laad()["gameweeks"].get("1")

    def test_week_telt_zodra_de_bonus_er_is_en_wordt_nagekeken(self):
        with tempfile.TemporaryDirectory() as m:
            self.assertIsNone(self.draai(m, False, 10, [duel(bonus=False)]))
            week = self.draai(m, False, 10, [duel()])
            self.assertFalse(week["voorlopig"])
            self.assertTrue(week["nakijken"])
            man = week["managers"][0]
            # 1 t/m 10 zonder speler 5 (50), aanvoerder 10 punten dubbel, invaller 13
            self.assertEqual(man["punten"], 50 + 20 + 13)
            self.assertEqual((man["autosub_uit"], man["autosub_in"]), ([], []))
            self.assertTrue(next(p for p in man["picks"] if p["id"] == 13)["basis"])
            self.assertEqual(self.draai(m, False, 12, [duel()])["managers"][0]["punten"], 87)
            klaar = self.draai(m, True, 12, [duel(klaar=True)])
            self.assertNotIn("nakijken", klaar)
            self.assertEqual(klaar["managers"][0]["punten"], 500)     # daarna gelden de cijfers van FPL
            self.assertEqual(self.draai(m, True, 99, [duel(klaar=True)]), klaar)


class Wacht(unittest.TestCase):
    T = wacht.laatste_aftrap([duel()])

    def loop(self, begin, wanneer, weken=()):
        klok, slaap = [begin], []

        def slapen(n):
            slaap.append(n)
            klok[0] += n
        uit = wacht.wacht(lambda: (17, [duel(voorlopig=klok[0] >= wanneer)]), set(weken), lambda: klok[0], slapen)
        return uit, klok[0], slaap

    def test_nodig(self):
        fx, u = [duel(aftrap="2026-12-26T12:30:00Z"), duel()], 3600
        self.assertEqual([wacht.moet(fx, False, self.T + d * u) for d in (-13, -11, 3, 25)], [False, True, True, False])
        self.assertFalse(wacht.moet(fx, True, self.T))
        self.assertFalse(wacht.moet([], False, self.T))

    def test_wacht_tot_de_bonus_er_is(self):
        uit, t, slaap = self.loop(self.T - 3600, self.T + 3 * 3600)
        self.assertEqual(uit, "klaar")
        self.assertLessEqual(t - (self.T + 3 * 3600), wacht.TUSSEN)
        self.assertLess(len(slaap), 25)
        self.assertEqual(self.loop(self.T - 10 * 3600, self.T + 3 * 3600)[0], "later")
        self.assertEqual(self.loop(self.T, self.T, ["17"])[0], "niets")


if __name__ == "__main__":
    unittest.main()
