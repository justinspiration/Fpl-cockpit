#!/usr/bin/env python3
"""De telefoonversie van de cockpit: dezelfde pagina, in de stijl van de awards-app.

cockpit.html komt uit precies hetzelfde sjabloon als index.html. Alle functies,
knoppen en cijfers zijn dus dezelfde; verandert er iets in het sjabloon, dan
verandert het hier mee. Dit bestand legt er alleen een jas overheen:

  cockpit_jas.css   kleuren, letters, balk onderin, vensters van onderaf
  cockpit_jas.js    de vijf knoppen onderin, zoeken, 'Meer' en zelf verversen

Gebruik:  jas(render_web(data)) geeft de complete pagina terug.
"""
import os
import re

HIER = os.path.dirname(os.path.abspath(__file__))

KOP = """<html lang="nl" class="jas"><head>
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#071c3a">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Cockpit">
<link rel="manifest" href="cockpit.webmanifest">
<link rel="icon" type="image/png" href="img/app/cockpit-192.png">
<link rel="apple-touch-icon" href="img/app/cockpit-180.png">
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


def _stuk(tekst, begin, eind, nieuw):
    i = tekst.index(begin)
    j = tekst.index(eind, i)
    return tekst[:i] + nieuw + tekst[j:]


def jas(html):
    lees = lambda n: open(os.path.join(HIER, n), encoding="utf-8").read()
    html = leesbaar(html.replace("<!doctype html>", "", 1).lstrip())
    # De letters staan in de app zelf: sneller, en ze werken zonder verbinding.
    html = re.sub(r'<link rel="preconnect" href="https://fonts[^\n]*\n', "", html)
    html = re.sub(r'<link rel="stylesheet" href="https://fonts[^\n]*\n', "", html)
    html = html.replace("<title>Reijning Champion — FPL Cockpit</title>", "<title>Cockpit</title>", 1)
    # Eerst de bewaarde cijfers laten zien en op de achtergrond verversen.
    html = _stuk(html, '<div id="laadscherm"', "<script>\n(async function(){",
                 '<div id="laadscherm"><b>Reijning Champion</b><i></i></div>\n')
    html = _stuk(html, "  let D, gebruikt = null, fouten = [];", "  window.__DATABRON = gebruikt;",
                 lees("cockpit_laden.js"))
    i = html.index("<style>\n:root{")
    j = html.index("</style>", i)
    html = html[:j] + "</style>\n<style>\n" + lees("cockpit_jas.css") + lees("cockpit_paginas.css") + html[j:]
    # Op een telefoon tik je; op een computer klopt dat woord ook.
    html = re.sub(r"\b([Kk])lik een\b", lambda m: ("Tik" if m.group(1) == "K" else "tik") + " op een", html)
    html = html.replace("klik hem aan", "tik hem aan").replace("Hover over een", "Tik op een").replace("Zweef erover om", "Tik erop om")
    k = html.rindex("\n})();\n</script>")
    html = html[:k] + "\n" + lees("cockpit_jas.js") + html[k:]
    return "<!doctype html>\n" + KOP + html
