# AGENTS.md — regels voor Codex en andere AI-agents

Deze repository is **publiek**. Lees dit volledig voor je iets verandert.

## Harde regels
1. **Werk nooit op `main`.** Maak een branch `codex/<onderwerp>` en open een pull request. Justin keurt goed en merget.
2. **Nul verzonnen data.** Elk getal op de pagina heeft een bron en een ophaaltijd. Ontbreekt een bron, toon dat; vul niets in.
3. **Geen sleutels in de repo.** API-sleutels staan in GitHub Secrets (`ODDS_API_KEY`). Nooit printen, nooit loggen, nooit committen.
4. **Bewerk `scripts/dashboard_template.html`, nooit `index.html`.** De Action overschrijft `index.html` elk uur.
5. **`scripts/state/` bevat het league-archief.** Niet verwijderen of herschrijven.
6. Eén onderwerp per pull request. Klein en controleerbaar.

## FPL-regels die in de code moeten kloppen
- +1 vrije transfer per gameweek, maximaal 5 gespaard, elke extra transfer -4.
- **Wildcard en Free Hit kosten geen transfer.** Je houdt het aantal gespaarde transfers dat je had; er komt die week geen +1 bij.
- **Free Hit geldt één gameweek.** Daarna keren team, bank en teamwaarde terug naar de stand van vóór de Free Hit.
- Verkoopprijs: je houdt de helft van een prijsstijging (naar beneden afgerond op 0,1).
- Max 3 spelers per club.

## Voorkeuren van Justin (voor adviescode)
- Geen keeperstransfers. Geen vaste spelers: ieder advies volgt uit cijfers en teamnieuws (Justin, 1 januari 2027). Max 2 keepers/verdedigers per club.
- Eén concreet advies, geen menu.

## Controleren vóór je PR
```bash
python3 -m py_compile scripts/*.py
python3 -c "import re;h=open('scripts/dashboard_template.html').read();open('/tmp/t.js','w').write('\n'.join(re.findall(r'<script>(.*?)</script>',h,re.S)))" && node --check /tmp/t.js
cd scripts && python3 transferplan.py   # vraagt pulp==2.9.0 en highspy
```

## UI-conventies (verplicht voor nieuwe weergave)
- Tegel of grafiek met acties: class `ix`, knoppen in `<div class="ix-acties">`; die verschijnen bij hover.
- Spelersnaam: `data-sp="<id>"`; een klik opent het spelermenu. Geen eigen klikhandlers per lijst.
- Uitleg in `data-tip="..."` (tooltip), niet als losse alinea.
- Lijngrafiek: `ixLijn(svg,{gws,x,y,reeksen,fmt,titel})` voor de kruisdraad; jij in `var(--accent)`, de rest `var(--fg-3)`.
- Kleur: groen = beter of wint, rood = slechter of laatste, paars = jij. Nooit kleur alleen.
- Zie `docs/PLAN-visueel.md` voor de ontwerpregels en de open taken.

## Goede taken voor Codex
- Een bron toevoegen of repareren in `scripts/*_ophalen.py`, met keuring in `scripts/bronnen.py`.
- Testgevallen voor `vrijeTransfers`, `squadInGW` en de Free Hit-logica.
- `data/transferplan.json` tonen op de pagina (paneel transfers).
- Bijhouden hoe goed elke bron voorspelde (minuten, starts, punten) per gameweek.
