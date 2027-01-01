#!/bin/bash
# Ververst alle data en bouwt het dashboard opnieuw.
#   ./ververs.sh          normaal
set -e
cd "$(dirname "$0")"
echo "1/10  FPL-data per gameweek en het minutenmodel…"
python3 historie_ophalen.py && python3 minuten_leren.py || echo "     LET OP: mislukt, de vorige stand blijft"
echo "2/10  bookmakers en xG…"
python3 voetbaldata_ophalen.py || echo "     LET OP: football-data mislukt"
echo "3/10  Onside (controle)…"
python3 onside_ophalen.py || echo "     LET OP: Onside mislukt"
echo "4/10  doelpuntverwachtingen afleiden…"
python3 odds_verwerk.py || echo "     LET OP: odds niet verwerkt"
echo "5/10 competitiestand…"
python3 stand.py || echo "     LET OP: stand mislukt"
echo "6/10 vorm per club, inclusief de voorbereiding…"
python3 vorm.py || echo "     LET OP: vorm mislukt"
echo "7/10 league-archief bijwerken…"
python3 archief.py || echo "     LET OP: archief mislukt"
echo "8/10 dashboard bouwen…"
python3 dashboard.py
echo "9/10 Europees schema en rotatiedruk…"
python3 rotatie.py || echo "     LET OP: rotatie mislukt"
echo "10/10 nieuws en geruchten ophalen…"
python3 nieuws_ophalen.py || echo "     LET OP: nieuws mislukt"
python3 dashboard.py
