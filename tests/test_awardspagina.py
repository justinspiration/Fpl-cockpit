"""Tests voor de losse awardspagina (dashboard.py). Draaien: python3 -m unittest tests/test_awardspagina.py"""
import json, os, re, sys, unittest

HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HIER, "..", "scripts"))
import dashboard  # noqa: E402


class Module(unittest.TestCase):
    def test_module_bestaat(self):
        css, js = dashboard.module_delen()
        self.assertIn(".awd{", css)
        self.assertIn("function awardsPaneel(", js)
        self.assertNotIn("<script", js)

    def test_sjabloon_vult_markeringen(self):
        t = dashboard.sjabloon()
        self.assertNotIn("/*@@AWARDS_", t)
        self.assertIn("function awardsPaneel(", t)
        self.assertEqual(t.count("<script>"), 2)  # kop-script + hoofdscript, nooit een derde


def _data():
    return json.load(open(os.path.join(HIER, "..", "data", "dashboard.json"), encoding="utf-8"))


def _spelers(x, uit):
    """Alle speler-id's: dicts met een int-id en een naam (n) of club (t)."""
    if isinstance(x, dict):
        if isinstance(x.get("id"), int) and ("n" in x or "t" in x):
            uit.add(x["id"])
        for v in x.values():
            _spelers(v, uit)
    elif isinstance(x, list):
        for v in x:
            _spelers(v, uit)
    return uit


class AwardsData(unittest.TestCase):
    SLEUTELS = {"verwacht", "verkocht", "helft", "twijfel", "gw", "gw_naam", "deadline_utc", "deadline_nl", "gegenereerd", "picks_gw", "entry",
                "league", "awards", "archief", "arena", "clubkleur", "db"}

    def test_awards_data(self):
        d = _data()
        a = dashboard.awards_data(d)
        self.assertEqual(set(a), self.SLEUTELS)
        self.assertEqual(set(a["entry"]), {"naam"})
        nodig = _spelers({k: d.get(k) for k in ("awards", "archief", "arena")}, set())
        self.assertTrue(nodig)
        self.assertEqual({p["id"] for p in a["db"]}, nodig & {p["id"] for p in d["db"]})
        self.assertTrue(all(set(p) <= {"id", "n", "t", "code", "c"} for p in a["db"]))
        groot = len(json.dumps(d, ensure_ascii=False, separators=(",", ":")))
        self.assertLess(len(json.dumps(a, ensure_ascii=False, separators=(",", ":"))) * 5, groot)

    def test_punten_van_verkochte_spelers(self):
        m = lambda ids, chip=None: {"entry": 1, "chip": chip, "picks": [{"id": i} for i in ids]}
        weken = {"9": m([1, 2]), "10": m([1, 3]), "11": m([4, 5], "freehit"), "12": m([1, 6])}
        archief = {"gameweeks": {g: {"managers": [x]} for g, x in weken.items()}}
        historie = {"spelers": {"2": {"10": {"pt": 7}}, "3": {"10": {"pt": 1}, "12": {"pt": -1}}, "1": {"9": {"pt": 2}}}}
        self.assertEqual(dashboard.verkocht_punten(archief, historie), {"10": {2: 7}, "12": {3: -1}})
        del historie["spelers"]["2"]["10"]
        self.assertEqual(dashboard.verkocht_punten(archief, historie)["10"], {2: 0}, "bekend, maar niet gespeeld")
        self.assertEqual(dashboard.verkocht_punten(None, None), {})

    def test_verwacht_blijft_na_de_deadline_bewaard(self):
        d = {"gw": 17, "db": [{"id": 1, "gw": {"17": 4.2, "18": 3}}, {"id": 2, "gw": {}}],
             "ticker": [{"team": "ARS", "cellen": {"17": [{"opp": "CHE", "h": True, "kick": "k"}]}}]}
        eerst = dashboard.verwacht_bij(d, {"13": {}, "16": {"xp": {}}})
        self.assertEqual(eerst["17"], {"xp": {"1": 4.2}, "prog": {"ARS": [["CHE", 1, "k"]]}})
        self.assertEqual(set(eerst), {"16", "17"})
        straks = dashboard.verwacht_bij({**d, "gw": 18, "db": [{"id": 1, "gw": {18: 3}}]}, eerst)
        self.assertEqual(straks["17"], eerst["17"])
        self.assertEqual(straks["18"]["xp"], {"1": 3})
        self.assertEqual(dashboard.verwacht_bij({}, eerst), eerst)

    def test_awards_data_zonder_arena(self):
        d = _data(); d.pop("arena", None); d.pop("archief", None)
        a = dashboard.awards_data(d)
        self.assertIsNone(a["arena"])


def _alleen_code(js):
    """JS zonder commentaar, strings, regexen en de tekst van template literals
    (de ${...}-delen blijven). Grof maar genoeg om namen in code te vinden."""
    uit, i, n, stapel = [], 0, len(js), []   # stapel: diepte van { binnen ${ }
    vorige = ""
    while i < n:
        c = js[i]
        if js.startswith("//", i):
            i = js.find("\n", i); i = n if i < 0 else i; continue
        if js.startswith("/*", i):
            i = js.find("*/", i + 2) + 2; continue
        if c in "\"'":
            j = i + 1
            while j < n and js[j] != c:
                j += 2 if js[j] == "\\" else 1
            uit.append(" 0 "); i = j + 1; vorige = "0"; continue
        if c == "`" or (c == "}" and stapel and stapel[-1] == 0):
            if c == "}":
                stapel.pop()
            j = i + 1
            while j < n and js[j] != "`" and not js.startswith("${", j):
                j += 2 if js[j] == "\\" else 1
            if js.startswith("${", j):
                stapel.append(0); uit.append(" 0+("); i = j + 2; vorige = "("; continue
            uit.append(" 0 "); i = j + 1; vorige = "0"; continue
        if c == "/" and (not vorige or vorige in "(,=:[!&|?{};+-*%<>~^" or vorige.endswith("return")):
            j, klas = i + 1, False
            while j < n and (js[j] != "/" or klas):
                if js[j] == "\\": j += 1
                elif js[j] == "[": klas = True
                elif js[j] == "]": klas = False
                j += 1
            j += 1
            while j < n and js[j].isalpha(): j += 1
            uit.append(" 0 "); i = j; vorige = "0"; continue
        if stapel:
            if c == "{": stapel[-1] += 1
            elif c == "}": stapel[-1] -= 1
        uit.append(c)
        if not c.isspace():
            vorige = c if not (c.isalnum() or c in "_$") else (vorige + c if vorige and (vorige[-1].isalnum() or vorige[-1] in "_$") else c)
        i += 1
    return "".join(uit)


class AwardsPagina(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.html = dashboard.awards_pagina("justinspiration/Fpl-cockpit")
        cls.js = re.search(r"<script>\n\(async function\(\)\{(.*)\}\)\(\);\n</script>", cls.html, re.S).group(1)

    def test_een_hoofdscript(self):
        # themascript in de kop, de regel die de pagina donker zet, en één hoofdscript; nooit meer
        # kopscript, donker thema, laadscherm (vóór het hoofdscript) en het hoofdscript zelf
        self.assertEqual(self.html.count("<script"), 4)
        self.assertGreater(self.html.index('dataset.theme="dark"'), self.html.index("</script>"))

    def test_wereld_tokens(self):
        # PR 5: de Premier League- en Arena-wereld en het smalle koplettertype
        for t in ("--pl:#37003C", "--ar:#0c0710", "--diepte-show", "--diepte-kaart", "--f-kop"):
            self.assertIn(t, self.html)
        # de letters staan op de eigen site: geen verzoek naar Google en geen flits van een andere letter
        self.assertNotIn("fonts.googleapis.com", self.html)
        letters = set(re.findall(r"img/letters/[\w.-]+\.woff2", self.html))
        self.assertEqual(len(letters), 9)
        for pad in letters:
            self.assertTrue(os.path.exists(os.path.join(HIER, "..", pad)), pad)
        # het laadscherm toont hetzelfde menu als de app
        self.assertEqual(re.findall(r'data-sk="(\w+)"', self.html), ["week", "prijzen", "live", "analyse", "arena", "seizoen"])

    def test_kop_bedekt_scrolldoel_niet(self):
        # de plakkende kop: elk scrollIntoView en elke focus-scroll houdt er ruimte voor
        self.assertIn("scroll-padding-top:64px", self.html)

    def test_teamkeuze_fotos_lui(self):
        # de tien foto's in de dichte teamkeuze laden pas als hij open gaat
        self.assertIn('awAvatar(e,"",true)', self.html)

    def test_cockpit_zonder_awardswereld(self):
        # de tokens hangen aan :root[data-alleen]; de cockpit zet dat attribuut nooit
        self.assertNotRegex(dashboard.sjabloon(), r"<html[^>]*data-alleen")

    def test_awards_zonder_commentaarregels(self):
        # hele regels commentaar in de JS gaan er bij het bouwen uit (scheelt ~8% gzip); code blijft staan
        # (het commentaar van de schil zelf staat buiten het ingevoegde deel en blijft)
        self.assertNotIn("Ronde avatar uit de staande foto", self.html)
        self.assertIn("const awAvatar=", self.js)

    def test_poster_zonder_foto_toont_initiaal(self):
        # geen VS-foto: een grote initiaal in het eigen licht, geen grijze cirkel
        self.assertIn(".mp-kant .aw-foto.geen::after{", self.html)

    def test_bouwstenen_alleen_awards(self):
        # de oude omhulsels krijgen de taal van het huisstijlblad, maar alleen op de awardspagina
        for sel in (':root[data-alleen] .ar-seg button[aria-pressed="true"]', ':root[data-alleen] #ixtip',
                    ':root[data-alleen] .aw-ar .ar-kaart', ':root[data-alleen] .ar-kop h4'):
            self.assertIn(sel, self.html)
        cockpit = dashboard.render_web(_data())
        self.assertNotIn("\n.aw-sch", cockpit)
        self.assertNotIn("\n.ar-seg button[aria-pressed=\"true\"]{background:#fff", cockpit)

    def test_kaarten_houden_eigen_kleuren(self):
        # in lichte modus blijven de wereldkaarten donker: hun tekstkleuren worden lokaal wit gezet
        self.assertRegex(self.html, r":root\[data-alleen\] \.aw-ar \.ar-kaart[^{]*\{[^}]*--fg:#fff")

    def test_bouwstenen_review(self):
        # reviewbevindingen PR 9: koppen lopen niet weg, Verberg mij blijft weg, vinkjes en statuskleuren leesbaar
        h = self.html
        self.assertRegex(h, r":root\[data-alleen\] \.ar-kop\{[^}]*flex-wrap:wrap")
        self.assertNotIn(".ar-tag{white-space:nowrap}", h)
        self.assertIn(":root[data-alleen] #awdeel>.ix-acties #awikknop{display:none}", h)
        blok = re.search(r":root\[data-alleen\] \.aw-ar \.ar-kaart,[^{]*\{([^}]*)\}", h).group(1)
        self.assertNotRegex(blok, r"--ink-2:rgba")
        for v in ("--good:", "--bad:", "--warn:", "--accent-dim:"):
            self.assertIn(v, blok)
        self.assertRegex(h, r":root\[data-alleen\] \.tv-stand \.ar-profi[,{]")

    def test_awards_zonder_inspringing(self):
        # inspringing in CSS en JS zegt de browser niets; weg ermee scheelt bytes op de telefoon
        self.assertEqual(dashboard.zonder_inspringing("a{\n    b:c}\n\n\n  x"), "a{\nb:c}\nx")
        i = self.html.index("<style"); j = self.html.index("#awalleen{max-width", i)  # alleen de ingevoegde CSS
        self.assertNotRegex(self.html[i:j], r"\n[ \t]+\S")

    def test_trofeeenkast_alleen_awards(self):
        # Vitrine/Schandkast/Eregalerij op awards.html; de cockpit houdt de oude kast (JS en CSS)
        for sel in (":root[data-alleen] .tk-vak{", ":root[data-alleen] .tk-schand .tk-tr{", ":root[data-alleen] .tk-plank{"):
            self.assertIn(sel, self.html)
        self.assertIn("const tkKast=", self.js)
        self.assertNotIn("const kastKaart=", self.js)
        self.assertNotIn(".ar-kastkies{", self.html)
        self.assertNotRegex(self.html, r"\n\.leeg[ {]")  # cockpit-.leeg (74px vak) mag de lege trofee niet raken
        cockpit = dashboard.render_web(_data())
        self.assertIn("const kastKaart=", cockpit)
        self.assertIn(".ar-kastkies{", cockpit)
        self.assertNotIn("\n.tk-vak", cockpit)

    def test_app_alleen_awards(self):
        # de vier schermen komen uit losse modules met een vingerafdruk; de cockpit kent ze niet
        import hashlib
        for naam in ("next_app.mjs", "next_regels.mjs", "next.css"):
            with open(os.path.join(dashboard.HERE, naam), "rb") as f:
                merk = hashlib.sha256(f.read()).hexdigest()[:10]
            self.assertIn("scripts/%s?v=%s" % (naam, merk), self.html)
        self.assertIn("AWNEXT.maakApp(", self.js)
        self.assertNotIn("scripts/next", dashboard.render_web(_data()))

    def test_app_kent_zijn_klassen(self):
        # klassen die de app van de oude posters leent, komen door het CSS-filter heen
        for sel in (".mp-poster{", ".md-deel{", ":root[data-alleen] .awd-vinh{", ":root[data-alleen] .pw-sk{"):
            self.assertIn(sel, self.html)

    def test_racebaan_alleen_awards(self):
        # Puntenrace en Vorm zijn banen op awards.html; de cockpit houdt zijn lijngrafieken
        self.assertIn(":root[data-alleen] .rb-r{", self.html)
        for oud in ("function puntenrace(", "const vormKaart=", "ARVORMIX=", "RACEMODUS"):
            self.assertNotIn(oud, self.js.replace("ARVORMIX=null", ""))
        self.assertNotIn(".ar-vst{", self.html)
        cockpit = dashboard.render_web(_data())
        self.assertIn("function puntenrace(", cockpit)
        self.assertIn("const vormKaart=", cockpit)
        self.assertIn(".ar-vst{", cockpit)

    def test_onderling_alleen_awards(self):
        # het duel in de app vervangt de oude keuzelijsten alleen op awards.html
        self.assertNotIn("ar-ondk", self.html)
        self.assertIn("ar-ondk", dashboard.render_web(_data()))

    def test_cockpitfuncties_alleen_in_cockpittak(self):
        for naam in ("kastKaart", "winnaarKaart", "tabelF", "banner", "vormKaart"):
            self.assertNotRegex(self.js, rf"\bconst\s+{naam}\s*=")
            for aanroep in re.finditer(rf"\b{naam}\s*\(", self.js):
                voor = self.js[:aanroep.start()].rstrip()
                self.assertRegex(voor[-100:], r'\bAWALLEEN\s*\?\s*(?:\w+\s*\(\s*\)|"")\s*:$')

    def test_kast_indeling(self):
        self.assertIn("data-tkprofiel", self.js)
        self.assertRegex(self.html, r"#arkast\s*\{scroll-margin-top:")
        for breedte, aantal in ((430, 4), (760, 8)):
            self.assertRegex(self.html, rf"@media\s*\(min-width:{breedte}px\)\s*\{{\s*:root\[data-alleen\] \.tk-schand\{{grid-template-columns:repeat\({aantal},")

    def test_cockpitdelen_niet_op_awards(self):
        # de oude prijstegels tekent alleen de cockpit; awards.html laat die code weg
        self.assertEqual(dashboard.zonder_cockpitdelen("a\n/*@@COCKPIT@@*/\nb\n/*@@/COCKPIT@@*/\nc"), "a\n\nc")
        for naam in ("const groepTegel=", "const bandTegel=", "const strook="):
            self.assertNotIn(naam, self.js)
        for naam in ("const spFoto=", "const spVan="):
            self.assertIn(naam, self.js)
        cockpit = dashboard.render_web(_data())
        self.assertIn("const groepTegel=", cockpit)

    def test_awards_klein(self):
        import gzip
        cockpit = dashboard.render_web(_data())
        self.assertLess(len(gzip.compress(self.html.encode())) * 5, len(gzip.compress(cockpit.encode())))

    def test_bronvolgorde(self):
        eigen, raw = self.html.find('"data/awards.json"'), self.html.find("raw.githubusercontent.com/justinspiration/Fpl-cockpit/main/data/awards.json")
        self.assertTrue(0 < eigen < raw)

    def test_geen_sync(self):
        self.assertNotIn("FPL_SYNC", self.html)
        self.assertNotIn("supabase", self.html.lower())

    # Lokale namen die toevallig ook top-level in de template bestaan; in de bundel
    # zijn ze telkens een parameter of lokale variabele (zelfde naam, andere waarde).
    LOKAAL = {
        "openCtx",  # cockpit-spelermenu: alleen aangeroepen na `typeof openCtx==="function"`
    }

    def test_bundel_compleet(self):
        """Elke top-level naam uit de template die de bundel noemt, staat ook in de bundel.
        Anders volgt een ReferenceError op awards.html, vaak pas bij een klik."""
        tpl = dashboard.sjabloon()
        hoofd = tpl[tpl.index("<script>\nconst D = "):]
        top = set(re.findall(r"^(?:async )?function ([A-Za-z_$][\w$]*)\(", hoofd, re.M))
        for m in re.finditer(r"^(?:const|let|var) ([^=;]+)", hoofd, re.M):
            top |= set(re.findall(r"[A-Za-z_$][\w$]*", m.group(1).split("=")[0]))
        top |= set(re.findall(r"^window\.([A-Za-z_$][\w$]*)=", hoofd, re.M))
        js = _alleen_code(self.js)
        js = re.sub(r"\btypeof\s+[A-Za-z_$][\w$]*", " ", js)  # `typeof x==="function"` is een bewuste controle
        gebruikt = set(re.findall(r"(?<![\w$.])([A-Za-z_$][\w$]*)(?!\s*:(?!:))", js))
        eigen = set(re.findall(r"^\s*(?:async )?function ([A-Za-z_$][\w$]*)\(", js, re.M))
        for m in re.finditer(r"^\s*(?:const|let|var) ([^=;]+)", js, re.M):
            eigen |= set(re.findall(r"[A-Za-z_$][\w$]*", m.group(1).split("=")[0]))
        eigen |= set(re.findall(r"window\.([A-Za-z_$][\w$]*)=", js))
        mist = sorted((gebruikt & top) - eigen - self.LOKAAL - {"D"})
        self.assertEqual(mist, [])

    def test_geen_dubbele_declaraties(self):
        """Een hulpje dat twee keer in de bundel staat werkt voor functies toevallig,
        maar een dubbele const/let maakt het hele script dood (skelet blijft staan)."""
        bron = dashboard.awards_js()  # met inspringing: kolom 0 is topniveau
        namen = re.findall(r"^(?:async )?function ([A-Za-z_$][\w$]*)\(", bron, re.M)
        namen += re.findall(r"^(?:const|let|var) ([A-Za-z_$][\w$]*)", bron, re.M)
        dubbel = sorted({n for n in namen if namen.count(n) > 1})
        self.assertEqual(dubbel, [])

    def test_bundel_parset(self):
        import shutil, subprocess, tempfile
        if not shutil.which("node"):
            self.skipTest("node ontbreekt")
        with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False, encoding="utf-8") as f:
            f.write("(async function(){" + self.js + "})();")
        try:
            r = subprocess.run(["node", "--check", f.name], capture_output=True, text=True)
        finally:
            os.unlink(f.name)
        self.assertEqual(r.returncode, 0, r.stderr[-800:])

    def test_renderfout_toont_foutscherm(self):
        """Gooit het tekenen een fout, dan geen eeuwig skelet maar het foutscherm."""
        schil = open(os.path.join(HIER, "..", "scripts", "awards_schil.html"), encoding="utf-8").read()
        self.assertRegex(schil, r"try\s*\{\s*\n/\*@@JS@@\*/\n[\s\S]*?\}\s*catch\s*\(")
        self.assertIn("#awalleen [data-sp]{cursor:auto", schil)

    def test_inline_handlers_bestaan(self):
        """onerror="fotoFout(this)" in een string zoekt fotoFout op window: dat moet er zijn."""
        namen = set(re.findall(r'\bon[a-z]+=\\?"([A-Za-z_$][\w$]*)\(', self.js))
        self.assertIn("fotoFout", namen)
        for n in namen:
            self.assertRegex(self.js, r"window\.%s\s*=" % re.escape(n))


class SchrijfAwards(unittest.TestCase):
    def test_mislukte_bouw_stopt_de_verversing_niet(self):
        import tempfile
        with tempfile.TemporaryDirectory() as map_:
            os.makedirs(os.path.join(map_, "data"))
            open(os.path.join(map_, "awards.html"), "w", encoding="utf-8").write("vorige")
            echt = dashboard.awards_pagina
            def kapot(repo):
                raise SystemExit("awards: hulpje x niet gevonden in de template")
            dashboard.awards_pagina = kapot
            try:
                ok = dashboard.schrijf_awards(map_, _data(), "a/b")
            finally:
                dashboard.awards_pagina = echt
            self.assertFalse(ok)
            self.assertEqual(open(os.path.join(map_, "awards.html"), encoding="utf-8").read(), "vorige")
            self.assertTrue(os.path.exists(os.path.join(map_, "data", "awards.json")))


if __name__ == "__main__":
    unittest.main()
