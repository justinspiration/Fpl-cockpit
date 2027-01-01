import urllib.request,concurrent.futures as cf,re
U=["https://www.football-data.co.uk/fixtures.csv","https://www.football-data.co.uk/mmz4281/2627/E0.csv","https://www.football-data.co.uk/robots.txt",
"https://understat.com/league/EPL","https://understat.com/getLeagueData/EPL/2026","https://understat.com/robots.txt",
"https://raw.githubusercontent.com/olbauday/FPL-Core-Insights/main/data/2026-2027/teams.csv","https://raw.githubusercontent.com/olbauday/FPL-Core-Insights/main/data/2026-2027/playerstats.csv","https://raw.githubusercontent.com/olbauday/FPL-Core-Insights/main/data/2026-2027/By%20Gameweek/GW18/matches.csv",
"https://raw.githubusercontent.com/oladeeayo/pl-catalogue/main/data/2026-27/manifest.json","https://raw.githubusercontent.com/oladeeayo/pl-catalogue/main/data/2026-27/gws/xP1.csv",
"https://gamma-api.polymarket.com/sports","https://gamma-api.polymarket.com/events?tag_slug=epl&closed=false&limit=20",
"http://api.clubelo.com/2027-01-01","https://kibasfpltreats.com/projections","https://kibasfpltreats.com/robots.txt","https://kibasfpltreats.com/terms",
"https://knightmanagers.com/fpl-predicted-points/","https://knightmanagers.com/robots.txt","https://knightmanagers.com/terms/","https://bawler.ai/open-data","https://bawler.ai/robots.txt","https://bawler.ai/terms",
"https://onsidearena.com/data/graded-predictions.csv","https://onsidearena.com/accuracy","https://onsidearena.com/robots.txt","https://www.livefpl.com/robots.txt","https://www.beatfpl.com/robots.txt"]
def g(u):
    try:
        r=urllib.request.urlopen(urllib.request.Request(u,headers={"User-Agent":"Mozilla/5.0 (compatible; fpl-dashboard)","X-Requested-With":"XMLHttpRequest"}),timeout=40)
        b=r.read().decode("utf-8","replace");return u,r.status,len(b),r.headers.get("last-modified"),b
    except Exception as e: return u,str(e)[:80],0,None,""
for u,s,n,l,b in cf.ThreadPoolExecutor(8).map(g,U):
    print("=====",s,n,l,u)
    if "<html" in b[:3000].lower():
        t=re.sub(r"\s+"," ",re.sub(r"<[^>]+>"," ",re.sub(r"(?s)<(script|style).*?</\1>"," ",b)))
        print(t[:6000 if "terms" in u else 1500])
        print("SCRIPTS",[x for x in re.findall(r'(?:src|href|fetch\()="?\'?([^"\' >]+\.(?:json|js|csv)[^"\' >]*)',b)][:15])
    elif "E0.csv" in u: print(b[:900]); print(b[-700:])
    elif "fixtures.csv" in u: print(b[:900]); print("\n".join(x for x in b.splitlines() if x.startswith("E0"))[:2500])
    else: print(b[:1200]); print("...",b[-500:])
