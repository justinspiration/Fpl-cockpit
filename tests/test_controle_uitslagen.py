import json
import unittest
from pathlib import Path
from scripts.controle_uitslagen import controleer, controleer_arena
from scripts.arena import paren_voor

ROOT = Path(__file__).resolve().parents[1]


class ControleTest(unittest.TestCase):
    def setUp(self):
        self.data = json.loads((ROOT/"data/awards.json").read_text(encoding="utf8"))
        self.h = json.loads((ROOT/"scripts/state/historie.json").read_text(encoding="utf8"))["spelers"]

    def test_onjuiste_waarde(self):
        week = self.data["awards"]["gameweeks"]["1"]
        c = next(c for c in week["categorieen"] if c["sleutel"] == "muur")
        next(iter(c["alles"].values()))["waarde"] += 1
        with self.assertRaisesRegex(ValueError, "muur punten"):
            controleer(self.data, self.h)

    def test_ontbrekende_bron(self):
        with self.assertRaisesRegex(ValueError, "bonusbron"):
            controleer(self.data, {})

    def test_record_zonder_herkomst(self):
        self.data["awards"]["seizoen"]["records"][0]["houders"].clear()
        with self.assertRaisesRegex(ValueError, "Record"):
            controleer(self.data, self.h)

    def test_gedeelde_prijs(self):
        c = next(c for w in self.data["awards"]["gameweeks"].values() for c in w["categorieen"]
                 if len((c.get("winnaar") or {}).get("entries", [])) > 1)
        c["winnaar"]["entries"].pop()
        with self.assertRaisesRegex(ValueError, "gedeelde prijs"):
            controleer(self.data, self.h)

    def test_duel(self):
        ids = ["1", "2"]
        x, y = paren_voor(16, ids, 16)[0]
        duel = dict(a=x, b=y, gespeeld=True, sa=50, sb=50, voorlopig=False)
        arena = dict(entries=ids, start_gw=16, duels={"16": [duel]})
        scores = {x: 50, y: 50}
        controleer_arena(arena, 16, scores, False)
        duel["winnaar"] = x
        with self.assertRaisesRegex(ValueError, "Arena uitslag"):
            controleer_arena(arena, 16, scores, False)

    def test_onvolledige_teams_nooit_als_nul_opslaan(self):
        from tempfile import TemporaryDirectory
        from unittest.mock import patch
        from scripts import archief
        bs = dict(events=[dict(id=1, finished=True)], elements=[], teams=[], element_types=[])
        league = dict(standings=dict(results=[dict(entry=2, entry_name="T", player_name="P")]))
        live = dict(elements=[dict(id=i, stats=dict(total_points=0, minutes=90)) for i in range(15)])
        team = dict(picks=[dict(element=i, position=i+1, multiplier=1) for i in range(15)],
                    entry_history=dict(points=0, event_transfers_cost=0, value=1000, bank=0))
        with TemporaryDirectory() as tmp:
            pad = Path(tmp)/"archief.json"
            (Path(tmp)/"ids.json").write_text(json.dumps(dict(entry_id=1, league_id=1)))
            with patch.multiple(archief, PAD=pad, STATE=tmp):
                for bron in ({}, dict(elements=live["elements"][:-1]), live):
                    with patch.object(archief, "get", side_effect=[bs, league, bron, team]):
                        archief.main()
                    self.assertEqual("1" in archief.laad()["gameweeks"], bron is live)
