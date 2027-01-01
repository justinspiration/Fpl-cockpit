"""Tijdelijk: toetst drie openbare bronnen op gespeelde gameweeks. Schrijft niets weg, gebruikt geen sleutels."""
import urllib.request,concurrent.futures as cf,json,csv,io,math,random
import opta, odds_verwerk as O
def g(u):
    try: return urllib.request.urlopen(urllib.request.Request(u,headers={"User-Agent":"Mozilla/5.0 (compatible; fpl-dashboard)","X-Requested-With":"XMLHttpRequest"}),timeout=40).read()
    except Exception as e: print("MIS",u,e); return b""
U={"on":"https://onsidearena.com/data/graded-predictions.csv","fix":"https://www.football-data.co.uk/fixtures.csv","e0":"https://www.football-data.co.uk/mmz4281/2627/E0.csv",
"poly":"https://gamma-api.polymarket.com/events?tag_slug=epl&closed=false&limit=100&order=startDate&ascending=false"}
R=dict(zip(U,cf.ThreadPoolExecutor(4).map(g,U.values())))
rd=lambda b:list(csv.DictReader(io.StringIO(b.decode("utf-8-sig"))))
on=rd(R["on"]);e0=rd(R["e0"]);fx=[r for r in rd(R["fix"]) if r["Div"]=="E0"]
V=json.load(open("state/voorspellingen.json"));H=json.load(open("state/historie.json"))["spelers"]
f=lambda x:float(x) if x not in("",None) else None
M={}
for r in on:
    gw=int(r["gw"]); v=V.get(str(gw),{}).get("spelers",{}).get(r["player_id"])
    if not v or gw>18: continue
    h=(H.get(r["player_id"]) or {}).get(str(gw)) or {}
    M.setdefault(gw,[]).append(dict(on=f(r["onside_xp"]),fpl=f(r["fpl_ep_next"]),cop=v.get("FPL Copilot"),eig=v.get("eigen model"),dash=v.get("gecombineerd (dashboard)"),y=h.get("pt",0)))
q19=[r for r in on if r["gw"]=="19"]
print("onside gw19",len(q19),{r["captured_at"] for r in q19},"max gw",max(int(r["gw"]) for r in on))
K=["on","fpl","cop","eig","dash"]
S={a:[r for r in q if all(r[k] is not None for k in K) and max(r["cop"],r["on"],r["eig"])>=1] for a,q in M.items()}; S={k:v for k,v in S.items() if len(v)>60}
print("n",sum(map(len,S.values())),sorted(S))
def sc(fn):
    se=ae=n=t=0
    for q in S.values():
        for r in q: e=fn(r)-r["y"];se+=e*e;ae+=abs(e);n+=1
        t+=sum(r["y"] for r in sorted(q,key=fn,reverse=True)[:20])/20
    return round(se/n,4),round(ae/n,3),round(t/len(S),3)
for k in K: print(k,sc(lambda r:r[k]))
mix={"cop+on":{"cop":.5,"on":.5},"cop+on+eig":{"cop":.4,"on":.4,"eig":.2},"cop+on+fpl":{"cop":.4,"on":.4,"fpl":.2},"alle4":{"cop":.35,"on":.35,"eig":.15,"fpl":.15},"dash+on.3":{"dash":.7,"on":.3},"dash+on.5":{"dash":.5,"on":.5}}
def mf(w): return lambda r:sum(r[k]*x for k,x in w.items())
for k,w in mix.items():
    z={a:sum((mf(w)(r)-r["y"])**2-(r["dash"]-r["y"])**2 for r in q) for a,q in S.items()}
    d=sorted((lambda gs:sum(z[a] for a in gs)/sum(len(S[a]) for a in gs))(random.choices(list(S),k=len(S))) for _ in range(1000))
    print(k,sc(mf(w)),"verschil met nu, 90%:",round(d[50],4),round(d[949],4))
N={"Man United":"MUN","Nott'm Forest":"NFO","Tottenham":"TOT","Coventry":"COV","Ipswich":"IPS","Hull":"HUL",**opta.CLUBMAP}
print("onbekend",{r[k] for r in e0+fx for k in("HomeTeam","AwayTeam")}-set(N))
T=opta.laad_teams(); gx=sum(t["xga"] for t in T.values())/20
def pl(l,k): return -(k*math.log(l)-l-math.lgamma(k+1))
def viaou(o1,ox,o2,ov,un):
    s=1/o1+1/ox+1/o2; ph,pa=1/o1/s,1/o2/s; po=(1/ov)/(1/ov+1/un); lo,hi=.5,8
    for _ in range(50):
        m=(lo+hi)/2; lo,hi=(m,hi) if 1-math.exp(-m)*(1+m+m*m/2)<po else (lo,m)
    t=(lo+hi)/2; a,b=.02,t-.02
    for _ in range(40):
        m=(a+b)/2; th,_,ui=O.uitkomstkansen(m,t-m); a,b=(m,b) if th-ui<ph-pa else (a,m)
    return m,t-m
hist={};L=[];C=("AvgH","AvgD","AvgA","Avg>2.5","Avg<2.5")
for r in e0:
    h,a=N[r["HomeTeam"]],N[r["AwayTeam"]]; gh,ga=int(r["FTHG"]),int(r["FTAG"]); xh,xa=f(r["HxG"]),f(r["AxG"])
    P={"oud":(T[h]["xgf"]/38*T[a]["xga"]/gx*1.1,T[a]["xgf"]/38*T[h]["xga"]/gx*.9)}
    for k in(4,8,14):
        for w in(1,.7):
            def rt(c,s): q=hist.get(c,[]); return (k*T[c]["xgf" if s==0 else "xga"]/38+sum(w*x[s]+(1-w)*x[s+2] for x in q))/(k+len(q))
            lg=sum(rt(c,1) for c in T)/20
            P["xg k%d w%s"%(k,w)]=(rt(h,0)*rt(a,1)/lg*1.1,rt(a,0)*rt(h,1)/lg*.9)
    od=[f(r[c]) for c in C]
    if all(od) and len(L)>=50:
        s=sum(1/x for x in od[:3]); P["1x2"]=O.los_op(*[1/x/s for x in od[:3]]); P["1x2+ou"]=viaou(*od)
        for w in(.15,.3): P["ou+xg %s"%w]=tuple((1-w)*x+w*y for x,y in zip(P["1x2+ou"],P["xg k8 w1"]))
    if xh is not None:
        for c,x in((h,(xh,xa,gh,ga)),(a,(xa,xh,ga,gh))): hist.setdefault(c,[]).append(x)
    L.append((P,gh,ga,xh,xa))
L=[x for x in L if "1x2+ou" in x[0]]; print("duels",len(L),sum(x[1] for x in L)/len(L),sum(x[2] for x in L)/len(L))
for m in L[0][0]:
    n=len(L);p=[x[0][m] for x in L]
    print("%-10s logloss %.4f cs-brier %.4f xg-mse %.4f gem %.2f %.2f"%(m,sum(pl(q[0],x[1])+pl(q[1],x[2]) for q,x in zip(p,L))/n/2,sum((math.exp(-q[0])-(x[1]==0))**2+(math.exp(-q[1])-(x[2]==0))**2 for q,x in zip(p,L))/n/2,sum((q[0]-x[3])**2+(q[1]-x[4])**2 for q,x in zip(p,L) if x[3] is not None)/n/2,sum(q[0] for q in p)/n,sum(q[1] for q in p)/n))
print("nu",[(N[r["HomeTeam"]],N[r["AwayTeam"]],r["Date"],[round(z,2) for z in viaou(*[f(r[c]) for c in C])]) for r in fx])
for e in json.loads(R["poly"] or b"[]")[:60]: print(e.get("title"),"|",e.get("endDate"),"|",[(m.get("groupItemTitle") or m.get("question"),m.get("outcomePrices")) for m in e.get("markets",[])[:3]])
