#!/usr/bin/env python3
"""De telefoonversie van de cockpit: dezelfde pagina, in de stijl van de awards-app.

cockpit.html komt uit precies hetzelfde sjabloon als index.html. Alle functies,
knoppen en cijfers zijn dus dezelfde; verandert er iets in het sjabloon, dan
verandert het hier mee. Dit bestand legt er alleen een jas overheen:

  cockpit_jas.css   kleuren, letters, balk onderin, vensters van onderaf
  cockpit_paginas.css  maten per pagina op een telefoon
  cockpit_stijl.css    bouwstenen en blikvangers uit de awards-app
  cockpit_jas.js    de vijf knoppen onderin, zoeken, 'Meer' en zelf verversen
  cockpit_team.js   Live en Aanvoerder bij Mijn team (cockpit_team.css); het
                    rekenwerk staat in cockpit_reken.mjs
  cockpit_meter.mjs de meter bij Aanvoerder: speelt de gameweek na op de pagina
  cockpit_plan.js   Transfers, Plan: het ene advies uit transferplan.py
  cockpit_balk.js   de balk met je kansen bij Mijn team en Transfers
  cockpit_kansen.js Data, Kansen: dezelfde kansen voor elk team in de league
  cockpit_data.js   Data: Rivalen, en de kaarten die van Mijn team hierheen gingen
  cockpit_chips.js  Transfers, Plan: wat elke chip per week oplevert en hoe zeker dat is
  cockpit_taken.js  Mijn team, bovenaan: wat er in de FPL-app nog anders staat dan in het plan

Gebruik:  jas(render_web(data)) geeft de complete pagina terug.
"""
import os
import re

HIER = os.path.dirname(os.path.abspath(__file__))

KOP = """<html lang="nl" class="jas"><head>
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#1b0620">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Cockpit">
<link rel="manifest" href="cockpit.webmanifest">
<link rel="icon" type="image/png" href="img/app/cockpit-192.png?v=2">
<link rel="apple-touch-icon" href="img/app/cockpit-180.png?v=2">
"""


def _maat(m):
    """Te kleine letters groter: niets onder 12px, en de stap erboven schuift mee."""
    v = float(m.group(2))
    nieuw = 12 if v < 11.5 else 13 if v < 13 else 14 if v < 14 else v
    return "%s%gpx" % (m.group(1), nieuw)


def leesbaar(t):
    t = re.sub(r"(font-size:\s*)(\d+(?:\.\d+)?)px", _maat, t)
    # Geen regels in losse hoofdletters met wijd spatiëren; gewone zinnen lezen sneller.
    t = re.sub(r"text-transform:\s*uppercase", "text-transform:none", t)
    return re.sub(r"letter-spacing:\s*\.\d+em", "letter-spacing:0", t)


# Woorden voor een lezer in plaats van voor de bouwer van de pagina.
ZINNEN = [
    ("Bodem — plafond", "Bodem tot plafond"),
    ("Bodem \\u2014 plafond in", "Bodem tot plafond in"),
    ("Kansen — niet nodig, wel winst", "Niet nodig, wel winst"),
    ("ClubElo is nog niet opgehaald. Na de eerste run met scripts/clubelo_ophalen.py staat hier het programma op teamsterkte.",
     "ClubElo is nu niet bereikbaar. Zodra die site weer werkt, staat hier het programma op teamsterkte."),
    ('<span class="dot"></span>Transfers\n', '<span class="dot"></span>Andere routes\n'),
    ("rood = de zwakste basisspeler;", "gekozen is steeds de zwakste basisspeler;"),
    ("klik om te volgen", "tik om te volgen"),
    ("transferplan.py · ${", "berekend op ${"),
    ("<i>AANVAL</i>", "<i>Aanval</i>"), ("<i>ACHTERIN</i>", "<i>Achterin</i>"),
    (">JIJ</span>", ">jij</span>"), (">IN TEAM</span>", ">jij</span>"),
    ('"✓ in gebruik":"✕ geweigerd"', '"in gebruik":"te oud"'),
    ('.join(" \\u2192 ")}.', '.join(", ")}.'),
]


def verzorg(t):
    for oud, nieuw in ZINNEN:
        t = t.replace(oud, nieuw)
    t = t.replace(" — ", ", ").replace(" \\u2014 ", ", ")
    # Clubvlakken in één kleur: in een verloop naar wit valt de afkorting weg.
    return re.sub(r"linear-gradient\(150deg,\$\{(\w+)\.hoofd\},\$\{\1\.acc\}\)", r"${\1.hoofd}", t)


def _stuk(tekst, begin, eind, nieuw):
    i = tekst.index(begin)
    j = tekst.index(eind, i)
    return tekst[:i] + nieuw + tekst[j:]


def rekenwerk(lees):
    """cockpit_reken.mjs als gewoon script, met reken() uit de awards-app erbij."""
    teams = lees("next_teams.mjs")
    i = teams.index("export function reken(")
    bron = teams[i:teams.index("export const formatie", i)] + re.sub(r"(?m)^import .*\n", "", lees("cockpit_reken.mjs"))
    return ("const CR=(()=>{\n" + re.sub(r"(?m)^export ", "", bron)
            + "\nreturn {leagueNu,invloed,fase,kandidaten,bandkeuze,taken};\n})();\n"
            + "const MTR=(()=>{\n" + re.sub(r"(?m)^export ", "", lees("cockpit_meter.mjs"))
            + "\nreturn {maakMeter,bandkans,liveMeter,waardeLater,weekwaarde};\n})();\n")


def jas(html):
    lees = lambda n: open(os.path.join(HIER, n), encoding="utf-8").read()
    html = html.replace("<title>Reijning Champion — FPL Cockpit</title>", "<title>Cockpit</title>", 1)
    html = verzorg(leesbaar(html.replace("<!doctype html>", "", 1).lstrip()))
    # De letters staan in de app zelf: sneller, en ze werken zonder verbinding.
    html = re.sub(r'<link rel="preconnect" href="https://fonts[^\n]*\n', "", html)
    html = re.sub(r'<link rel="stylesheet" href="https://fonts[^\n]*\n', "", html)
    # Eerst de bewaarde cijfers laten zien en op de achtergrond verversen.
    html = _stuk(html, '<div id="laadscherm"', "<script>\n(async function(){",
                 '<div id="laadscherm"><b>Reijning Champion</b><i></i></div>\n')
    html = _stuk(html, "  let D, gebruikt = null, fouten = [];", "  window.__DATABRON = gebruikt;",
                 lees("cockpit_laden.js"))
    i = html.index("<style>\n:root{")
    j = html.index("</style>", i)
    html = html[:j] + "</style>\n<style>\n" + lees("cockpit_jas.css") + lees("cockpit_paginas.css") + lees("cockpit_stijl.css") + lees("cockpit_team.css") + lees("cockpit_plan.css") + html[j:]
    # Op een telefoon tik je; op een computer klopt dat woord ook.
    html = re.sub(r"\b([Kk])lik een\b", lambda m: ("Tik" if m.group(1) == "K" else "tik") + " op een", html)
    html = html.replace("klik hem aan", "tik hem aan").replace("Hover over een", "Tik op een").replace("Zweef erover om", "Tik erop om")
    html = html.replace('>Gameweek ${g}${extra?", "+extra:""}', ">GW${g}").replace("⇆</button>", '${ik("wissel",19)}</button>')
    k = html.rindex("\n})();\n</script>")
    html = html[:k] + "\n" + lees("cockpit_jas.js") + rekenwerk(lees) + lees("cockpit_team.js") + lees("cockpit_chips.js") + lees("cockpit_plan.js") + lees("cockpit_balk.js") + lees("cockpit_kansen.js") + lees("cockpit_data.js") + lees("cockpit_taken.js") + html[k:]
    return "<!doctype html>\n" + KOP + html
