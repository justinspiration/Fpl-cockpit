/* Rekenregels van de awards-app. Puur: alleen data erin, cijfers eruit. Geen DOM, geen opslag.
   Bron: data/awards.json (archief per gameweek, awards en Arena). Niets wordt geschat;
   ontbreekt iets, dan is de uitkomst null of leeg. Getest in tests/test_next_regels.mjs. */

export const netto=m=>m.punten-(m.straf||0);
const factor=m=>m.chip==="3xc"?3:2;
const som=(l,f=x=>x)=>l.reduce((t,x)=>t+f(x),0);
const basis=m=>m.picks.filter(p=>p.basis);
const kapitein=m=>m.picks.find(p=>p.cap)||null;
const LINIES=["GKP","DEF","MID","FWD"];
export const paarsleutel=(a,b)=>[String(a),String(b)].sort().join("-");

/* Beste geldige elftal uit een lijst spelers. Bij evenveel punten het elftal met de meeste basisspelers. */
export function besteElftal(spelers){
  const per=Object.fromEntries(LINIES.map(l=>[l,spelers.filter(p=>p.p===l).sort((x,y)=>y.pt-x.pt||(y.basis?1:0)-(x.basis?1:0))]));
  let best=null;
  for(const d of [3,4,5]) for(const m of [2,3,4,5]){
    const f=10-d-m;
    if(f<1||f>3||!per.GKP.length||per.DEF.length<d||per.MID.length<m||per.FWD.length<f) continue;
    const xi=[per.GKP[0],...per.DEF.slice(0,d),...per.MID.slice(0,m),...per.FWD.slice(0,f)];
    const pt=som(xi,p=>p.pt), n=xi.filter(p=>p.basis).length;
    if(!best||pt>best.pt||pt===best.pt&&n>best.n) best={pt,n,xi};
  }
  return best;
}

/* Voorspellen: goed is 1 punt, fout 0. Met joker goed 2 punten erbij en fout 2 eraf. */
export function voorspelScore(keuzes,duels,joker){
  let goed=0,totaal=0,punten=0;
  for(const d of duels||[]){
    if(!d.gespeeld||d.voorlopig||!d.b) continue;
    const k=paarsleutel(d.a,d.b), keuze=(keuzes||{})[k];
    if(!keuze) continue;
    const raak=keuze===(d.winnaar?String(d.winnaar):"g"), j=joker===k;
    totaal++; if(raak) goed++;
    punten+=raak?(j?2:1):(j?-2:0);
  }
  return {goed,totaal,punten};
}

/* Wie heeft er gelijk als het nu afgelopen was? ronde = {duels:{sleutel:[a,b,"g"]}, stemmen:[{entry,paar,keuze,joker}]},
   stand(a,b) = [punten, punten] of null als er nog niet gespeeld is. Dezelfde telling als de Leaguepoll:
   goed is 1 punt, met joker 2 punten erbij of 2 eraf. Je eigen duel telt nooit mee. */
export function voorspelNu(ronde,stand){
  const per=new Map();
  const duels=Object.entries(ronde?.duels||{}).map(([k,d])=>{ const [a,b]=d.map(String), s=stand(a,b), uit=s?s[0]===s[1]?"g":s[0]>s[1]?a:b:null, wie={[a]:[],g:[],[b]:[]};
    const keus=new Map((ronde.stemmen||[]).filter(x=>x.paar===k&&x.entry!=null&&wie[x.keuze]&&![a,b].includes(String(x.entry))).map(x=>[String(x.entry),x]));
    for(const [e,x] of keus){ const j=x.joker===true, m=per.get(e)||{e,p:0,goed:0,van:0,joker:null}; per.set(e,m); wie[x.keuze].push({e,j});
      if(uit){ const ok=String(x.keuze)===uit; m.van++; m.goed+=ok; m.p+=ok?(j?2:1):(j?-2:0); if(j) m.joker=ok; } else if(j) m.joker??=null; }
    return {k,a,b,s,uit,wie}; });
  return {duels,rij:[...per.values()].sort((x,y)=>y.p-x.p||y.goed-x.goed||x.e.localeCompare(y.e))};
}

/* De Arena-stand als deze ronde nu klaar was. Zelfde volgorde als scripts/arena.py: punten, saldo, punten voor, onderling, naam. */
export function arenaNu(tabel,paren,stand,onderling={}){
  const rij=new Map((tabel||[]).map(r=>[String(r.entry),{e:String(r.entry),was:r.plek,punten:r.punten,saldo:r.saldo,voor:r.voor,team:String(r.team||"").toLowerCase(),erbij:0}])), extra={}; let bezig=false;
  for(const p of paren||[]){ const a=String(p.a), b=String(p.b), s=stand(a,b); if(!s||!rij.has(a)||!rij.has(b)) continue; bezig=true;
    for(const [x,y,i] of [[a,b,0],[b,a,1]]){ const r=rij.get(x), ik=s[i], hij=s[1-i], n=ik>hij?3:ik===hij?1:0; Object.assign(r,{tegen:y,a,b,erbij:n,punten:r.punten+n,saldo:r.saldo+ik-hij,voor:r.voor+ik}); extra[x]=[y,n]; } }
  if(!bezig) return null;
  const gelijk=(x,y)=>y.punten-x.punten||y.saldo-x.saldo||y.voor-x.voor, l=[...rij.values()].sort(gelijk);
  /* Onderling telt alleen binnen een groep die op al het andere gelijk staat. */
  const h2h=x=>l.filter(y=>y!==x&&!gelijk(x,y)).reduce((n,y)=>{ const u=onderling?.[x.e]?.[y.e]; return n+(u?u.w*3+u.g:0)+(extra[x.e]?.[0]===y.e?extra[x.e][1]:0); },0), H=new Map(l.map(x=>[x.e,h2h(x)]));
  return l.sort((x,y)=>gelijk(x,y)||H.get(y.e)-H.get(x.e)||x.team.localeCompare(y.team)).map((x,i)=>({...x,plek:i+1}));
}

/* Spelers uit een selectie die er de volgende keer misschien niet bij zijn. twijfel = {id:[status, kans]} uit scripts/dashboard.py.
   Kent FPL geen kans (0 of 100 bij status d), dan komt de twijfel van de blessurepagina van de Premier League.
   De basis eerst, en daarbinnen de kleinste kans. */
export function twijfels(picks,twijfel){
  const t=(s,k)=>s==="i"?"geblesseerd":s==="s"?"geschorst":s==="d"?k>0&&k<100?`${Math.round(k)}% kans`:"staat op de blessurelijst":"niet beschikbaar";
  return (picks||[]).flatMap(p=>{ const x=twijfel?.[p.id]; if(!x) return []; const kans=x[0]==="d"?x[1]>0&&x[1]<100?x[1]:50:0; return [{id:p.id,n:p.n,club:p.t,cap:!!p.cap,bank:p.basis===false,kans,t:t(x[0],x[1])}]; })
    .sort((a,b)=>a.bank-b.bank||a.kans-b.kans);
}

export function maakRegels(D){
  const G=(D.archief||{}).gameweeks||{}, AW=(D.awards||{}).gameweeks||{}, A=D.arena||{};
  const alle=Object.keys(G).map(Number).filter(g=>(G[g].managers||[]).length).sort((a,b)=>a-b);
  const gws=alle.filter(g=>!G[g].voorlopig), laatste=gws.at(-1)??null;
  const per={}; alle.forEach(g=>{ per[g]={}; G[g].managers.forEach(m=>{ per[g][String(m.entry)]=m; }); });
  const van=(g,e)=>per[g]?.[String(e)]||null;
  const es=g=>Object.keys(per[g]||{});
  const cat=(g,k)=>(AW[g]?.categorieen||[]).find(c=>c.sleutel===k)||null;
  const geheugen=new Map(), onthoud=(k,f)=>{ if(!geheugen.has(k)) geheugen.set(k,f()); return geheugen.get(k); };

  /* Totaalstand na een gameweek, opgeteld uit het archief. Gelijk totaal is gelijke plek. */
  const stand=g=>onthoud("stand"+g,()=>{
    const t={}; alle.filter(x=>x<=g).forEach(x=>es(x).forEach(e=>t[e]=(t[e]||0)+netto(per[x][e])));
    const l=es(g); return Object.fromEntries(l.map(e=>[e,{tot:t[e],plek:1+l.filter(o=>t[o]>t[e]).length}]));
  });
  /* Een ranglijst met de beste bovenaan. rij = [{e,v,d}] */
  const lijst=(rij,hoog=true)=>rij.filter(r=>Number.isFinite(r.v)).sort((a,b)=>hoog?b.v-a.v:a.v-b.v);
  const top=(rij,mag=()=>true)=>rij.length&&mag(rij[0].v)?rij.filter(r=>r.v===rij[0].v).map(r=>r.e):[];
  const bodem=(rij,mag=()=>true)=>rij.length&&rij.at(-1).v!==rij[0].v&&mag(rij.at(-1).v)?rij.filter(r=>r.v===rij.at(-1).v).map(r=>r.e):[];
  const uitCat=(g,k)=>{ const c=cat(g,k); if(!c) return []; return lijst(Object.entries(c.alles||{}).map(([e,x])=>({e,v:x.waarde,d:x.detail,x})),c.hoog_is_goed!==false); };
  const bezit=g=>onthoud("bezit"+g,()=>{ const n={}; es(g).forEach(e=>per[g][e].picks.forEach(p=>n[p.id]=(n[p.id]||0)+1)); return n; });
  const spelers=g=>onthoud("spelers"+g,()=>{ const s=new Map(); es(g).forEach(e=>per[g][e].picks.forEach(p=>s.set(p.id,p))); return s; });

  /* Verkocht en nog niet teruggekocht: per manager {id:{n,t,g}}. Een Free Hit is geen echte verkoop. */
  const verkocht=g=>onthoud("verkocht"+g,()=>{
    const v={};
    alle.filter(x=>x<=g).forEach(x=>es(x).forEach(e=>{
      const m=per[x][e]; v[e]=v[e]||{}; if(m.chip==="freehit") return;
      const vorig=alle.filter(y=>y<x).reverse().map(y=>per[y][e]).find(o=>o&&o.chip!=="freehit");
      const nu=new Set(m.picks.map(p=>p.id));
      (vorig?.picks||[]).forEach(p=>{ if(!nu.has(p.id)) v[e][p.id]={id:p.id,n:p.n,t:p.t,g:x}; });
      nu.forEach(id=>delete v[e][id]);
    }));
    return v;
  });

  /* Alle prijzen van één gameweek. Elke prijs: {rij, win, ver, …}. Geen winnaar = lege lijst. */
  const prijzen=g=>onthoud("prijzen"+g,()=>{
    const E=es(g), n=E.length, M=e=>per[g][e], uit={};
    const zet=(k,rij,o={})=>uit[k]={rij,win:top(rij,o.win),ver:bodem(rij,o.ver),...o.extra};
    zet("score",uitCat(g,"score"));
    const vorige=alle.filter(x=>x<g).at(-1), nu=stand(g), toen=vorige==null?{}:stand(vorige);
    zet("klim",lijst(E.filter(e=>toen[e]).map(e=>({e,v:toen[e].plek-nu[e].plek,van:toen[e].plek,naar:nu[e].plek,
      d:toen[e].plek===nu[e].plek?`bleef ${nu[e].plek}e`:`van plek ${toen[e].plek} naar plek ${nu[e].plek}`}))),{win:v=>v>0,ver:v=>v<0});
    zet("bandfout",uitCat(g,"bandfout"),{win:v=>v===0});
    zet("muur",uitCat(g,"muur")); zet("bank",uitCat(g,"bank")); zet("waarde",uitCat(g,"waarde"));
    zet("transfer",uitCat(g,"transfer"),{win:v=>v>0,ver:v=>v<0,extra:{niets:n-Object.keys(cat(g,"transfer")?.alles||{}).length-Object.keys(cat(g,"transfer")?.onbekend||{}).length}});
    zet("een",uitCat(g,"meeloper").map(r=>({...r,d:`deelt gemiddeld ${r.v}% met de rest`})));
    zet("bonus",uitCat(g,"bonus")); zet("nullen",uitCat(g,"nullen"));
    /* Perfecte opstelling: gemiste punten ten opzichte van het beste elftal uit je eigen vijftien. */
    zet("coach",lijst(E.filter(e=>M(e).chip!=="bboost").map(e=>{
      const xi=basis(M(e)), b=besteElftal(M(e).picks); if(!b) return {e,v:NaN};
      const ids=new Set(b.xi.map(p=>p.id)), erin=b.xi.filter(p=>!p.basis), eruit=xi.filter(p=>!ids.has(p.id));
      const nm=l=>l.map(p=>`${p.n} (${p.pt})`).join(" en ");
      const v=b.pt-som(xi,p=>p.pt);
      return {e,v,xi:xi.map(p=>({n:p.n,pt:p.pt,p:p.p})),d:v>0?`${nm(erin)} ${erin.length>1?"zaten":"zat"} op de bank, ${nm(eruit)} ${eruit.length>1?"speelden":"speelde"}`:"geen wissel had meer opgeleverd"};
    }),false));
    /* Beste gok: je beste basisspeler die hooguit 3 managers hebben, met minstens 6 punten. */
    zet("gok",lijst(E.map(e=>{
      const k=basis(M(e)).filter(p=>p.pt>=6&&bezit(g)[p.id]<=3).sort((x,y)=>y.pt-x.pt)[0];
      return k?{e,v:k.pt,sp:k,bezit:bezit(g)[k.id],d:`${k.n}, ${bezit(g)[k.id]} van de ${n} had${bezit(g)[k.id]===1?"":"den"} hem`}:{e,v:0,d:"geen gok met 6 punten of meer"};
    })),{win:v=>v>0});
    /* Spijttransfer: hoogste score van een speler die je in de laatste 3 gameweeks verkocht. */
    const ruil={}; Object.values(cat(g,"transfer")?.alles||{}).forEach(a=>(a.paren||[]).forEach(p=>{ if(p.uit_pt!=null) ruil[p.uit_id]=p.uit_pt; }));
    zet("spijt",lijst(E.filter(e=>M(e).chip!=="freehit").map(e=>{
      const k=Object.values(verkocht(g)[e]||{}).filter(s=>g-s.g<=2).map(s=>({...s,pt:spelers(g).get(s.id)?.pt??ruil[s.id]})).filter(s=>s.pt!=null).sort((x,y)=>y.pt-x.pt)[0];
      return k?{e,v:k.pt,sp:k,d:`${k.n}, verkocht vóór GW${k.g}`}:{e,v:NaN};
    })),{win:v=>v>=5});
    /* Elftal van de league: het beste elftal uit alle selecties samen. */
    const E11=besteElftal([...spelers(g).values()].map(p=>({...p,basis:false}))), ids=new Set((E11?.xi||[]).map(p=>p.id));
    zet("elftal",lijst(E.map(e=>{ const h=basis(M(e)).filter(p=>ids.has(p.id)); return {e,v:h.length,d:h.map(p=>p.n).join(", ")||"geen van de elf"}; })),{extra:{pt:E11?.pt,xi:E11?.xi||[]}});
    /* Tweeling: de twee selecties die het meest op elkaar lijken. */
    const tw=[]; E.forEach((a,i)=>E.slice(i+1).forEach(b=>{ const s=new Set(M(a).picks.map(p=>p.id)); tw.push({a,b,v:M(b).picks.filter(p=>s.has(p.id)).length}); }));
    const tv=Math.max(0,...tw.map(t=>t.v)); uit.tweeling={v:tv,paren:tw.filter(t=>t.v===tv)};
    /* Pech in de Arena: alleen als een verliezer meer punten had dan een winnaar in een ander duel. */
    const du=((A.duels||{})[g]||[]).filter(d=>d.b&&d.gespeeld&&d.winnaar), sc=(d,e)=>d.a===e?d.sa:d.sb;
    const verl=du.map(d=>{ const e=d.winnaar===d.a?d.b:d.a; return {e,v:sc(d,e),tegen:d.winnaar,tv:sc(d,d.winnaar)}; }).sort((x,y)=>y.v-x.v)[0];
    const laag=du.map(d=>({e:d.winnaar,v:sc(d,d.winnaar)})).sort((x,y)=>x.v-y.v)[0];
    uit.pech=verl&&laag&&verl.v>laag.v?{...verl,ander:laag}:null;
    return uit;
  });

  /* Seizoensstand van de Perfecte kapitein: hoe vaak was je aanvoerder ook je beste basisspeler. */
  const kapiteinSeizoen=()=>onthoud("kapt",()=>{
    const t={}; gws.forEach(g=>Object.entries(cat(g,"bandfout")?.alles||{}).forEach(([e,x])=>{ t[e]=(t[e]||0)+(x.waarde===0&&x.speler?1:0); }));
    const rij=lijst(Object.entries(t).map(([e,v])=>({e,v,d:`${v} van de ${gws.length} weken goed gekozen`}))); return {rij,win:top(rij,v=>v>0)};
  });

  /* Wie besliste de week: de topscorer van de weekwinnaar die de nummers 2 en 3 niet hadden opgesteld. */
  const beslisser=g=>onthoud("besl"+g,()=>{
    const s=prijzen(g).score.rij; if(s.length<3||s[0].v===s[1].v) return null;
    const w=s[0], m=per[g][w.e], rest=s.slice(1,3).map(r=>new Set(basis(per[g][r.e]).map(p=>p.id)));
    const kand=basis(m).map(p=>({id:p.id,n:p.n,t:p.t,ruw:p.pt,pt:p.pt*(p.cap?factor(m):1),bij:rest.filter(r=>r.has(p.id)).length})).sort((x,y)=>y.pt-x.pt||x.id-y.id);
    const u=kand.find(k=>k.bij===0)||kand.find(k=>k.bij===1); if(!u||u.pt<=0) return null;
    const anders=kand.filter(k=>k!==u&&k.bij>0).sort((x,y)=>y.ruw-x.ruw||x.id-y.id).slice(0,2);
    const zonder=w.v-u.pt, plek=1+s.slice(1).filter(r=>r.v>zonder).length;
    return {winnaar:w.e,punten:w.v,speler:u,keuzes:[u,...anders].sort((x,y)=>x.id-y.id),zonder,plek,rij:s,tweede:s[1]};
  });

  /* Eén week van één manager: score, punten per linie en wat de band extra opleverde. */
  const week=(g,e)=>onthoud("w"+g+"-"+e,()=>{
    const m=van(g,e); if(!m) return null; const x=basis(m), c=kapitein(m), l=(...k)=>som(x.filter(p=>k.includes(p.p)),p=>p.pt);
    return {g,score:netto(m),achter:l("GKP","DEF"),midden:l("MID"),voor:l("FWD"),band:c?c.pt*(factor(m)-1):0,cap:c?c.n:null,capPt:c?c.pt*factor(m):0};
  });
  const weken=e=>gws.map(g=>week(g,e)).filter(Boolean);

  /* Twee managers naast elkaar, alleen uit weken die ze allebei speelden. */
  const duel=(a,b,ik=null)=>{
    a=String(a); b=String(b);
    const W=gws.map(g=>({g,a:week(g,a),b:week(g,b)})).filter(w=>w.a&&w.b); if(!W.length) return null;
    const L=laatste, st=stand(L), kant=(e,k)=>({e,plek:st[e]?.plek??null,gem:som(W,w=>w[k].score)/W.length,laatst:week(L,e)?.score??null,beste:Math.max(...W.map(w=>w[k].score))});
    const vijf=W.slice(-5);
    const linies=[["Achterin","achter","achterin"],["Middenveld","midden","op het middenveld"],["Voorin","voor","voorin"],["Aanvoerder","band","met de band"]]
      .map(([t,k,z])=>({t,k,z,a:som(vijf,w=>w.a[k]),b:som(vijf,w=>w.b[k])}));
    /* Verschilspelers: stonden in de laatste week bij precies één van de twee in de basis. Alleen punten
       uit weken waarin deze manager hem zelf opstelde, hooguit 4 gameweeks terug. */
    const vier=gws.slice(-4), xi=e=>basis(van(L,e)||{picks:[]}).map(p=>{ const l=vier.flatMap(g=>basis(van(g,e)||{picks:[]}).filter(q=>q.id===p.id)); return {id:p.id,n:p.n,pt:som(l,q=>q.pt),weken:l.length}; });
    const xa=xi(a), xb=xi(b), ia=new Set(xa.map(p=>p.id)), ib=new Set(xb.map(p=>p.id)), op=(x,y)=>y.pt-x.pt;
    const hoger={a:W.filter(w=>w.a.score>w.b.score).length,b:W.filter(w=>w.b.score>w.a.score).length}; hoger.gelijk=W.length-hoger.a-hoger.b;
    /* Zo win je: de linie waar "daar meer punten" het vaakst samenging met winst. */
    const x=ik===a||ik===b?ik:(st[a]?.plek>st[b]?.plek?a:b), kx=x===a?"a":"b", ky=x===a?"b":"a";
    const tel=(k,meer)=>W.reduce((t,w)=>{ if((w[kx][k]>w[ky][k])!==meer) return t; const d=w[kx].score-w[ky].score; t.n++; d>0?t.w++:d<0?t.v++:t.g++; return t; },{n:0,w:0,g:0,v:0});
    const route=[["Met de band","band","de aanvoerder"],["Achterin","achter","de verdediging"],["Op het middenveld","midden","het middenveld"],["Voorin","voor","de aanval"]]
      .map(([t,k,o])=>{ const p=tel(k,true), q=tel(k,false); return {t,o,p,q,s:p.n>2&&q.n>2?p.w/p.n-q.w/q.n:-1}; }).sort((p,q)=>q.s-p.s)[0];
    return {a:kant(a,"a"),b:kant(b,"b"),weken:W,linies,vijf:vijf.length,verschil:{a:xa.filter(p=>!ib.has(p.id)).sort(op),b:xb.filter(p=>!ia.has(p.id)).sort(op)},
      hoger,route:route.s>0?{...route,voor:x,tegen:x===a?b:a}:null};
  };

  /* Recordmuur. Elk record: {k,t,v,wie:[{e,g,…}],nieuw,bijna}. */
  const records=()=>onthoud("rec",()=>{
    if(!gws.length) return [];
    const alles=f=>gws.flatMap(g=>es(g).map(e=>({e,g,v:f(per[g][e],g,e)}))).filter(r=>Number.isFinite(r.v));
    const maak=(k,t,l,laag=false)=>{ if(!l.length) return null;
      const best=x=>(laag?Math.min:Math.max)(...x.map(r=>r.v)), v=best(l), wie=l.filter(r=>r.v===v), nu=l.filter(r=>r.g===laatste);
      const eerder=l.filter(r=>r.g!==laatste), nieuw=gws.length>1&&wie.some(r=>r.g===laatste)&&(!eerder.length||best(eerder)!==v);
      const vb=nu.length?best(nu):null, af=vb==null?0:Math.abs(v-vb);
      return {k,t,v,wie,nieuw,bijna:!nieuw&&af>0&&af<=3?{wie:nu.filter(r=>r.v===vb).map(r=>r.e),af}:null}; };
    const duels=gws.flatMap(g=>{ const s=es(g).map(e=>({e,s:netto(per[g][e])})); if(s.length<2) return []; const h=Math.max(...s.map(x=>x.s)), l=Math.min(...s.map(x=>x.s));
      return [{g,v:h-l,e:s.filter(x=>x.s===h).map(x=>x.e),op:s.filter(x=>x.s===l).map(x=>x.e)}]; });
    const vv=Math.max(...duels.map(d=>d.v)), vl=duels.at(-1);
    const z={}; gws.forEach(g=>{ const s=es(g).map(e=>[e,netto(per[g][e])]), h=Math.max(...s.map(x=>x[1])); s.filter(x=>x[1]===h).forEach(([e])=>z[e]=(z[e]||0)+1); });
    const zm=Math.max(...Object.values(z));
    return [maak("score","Hoogste weekscore dit seizoen",alles(netto)),
      maak("muur","Beste muur",alles((m,g,e)=>week(g,e).achter)),
      maak("band","Beste band",alles((m,g,e)=>week(g,e).capPt).map(r=>({...r,sp:week(r.g,r.e).cap}))),
      maak("bank","Volste bank",alles(m=>m.chip==="bboost"?NaN:som(m.picks.filter(p=>!p.basis),p=>p.pt))),
      {k:"verschil",t:"Grootste verschil",v:vv,wie:duels.filter(d=>d.v===vv).flatMap(d=>d.e.map(e=>({e,g:d.g,op:d.op}))),nieuw:gws.length>1&&vl.v===vv&&duels.filter(d=>d.v===vv).length===1,bijna:null},
      {k:"zeges",t:"Meeste weekzeges",v:zm,wie:Object.keys(z).filter(e=>z[e]===zm).map(e=>({e})),nieuw:false,bijna:null},
      maak("laag","Laagste weekscore",alles(netto),true)].filter(Boolean);
  });

  /* Aartsrivaal: wie scoorde het vaakst meer dan jij. Gelijk aantal = gedeeld. */
  const rivaal=e=>{ e=String(e); const tel=(o)=>gws.filter(g=>van(g,o)&&van(g,e)&&netto(van(g,o))>netto(van(g,e))).length;
    const l=es(laatste).filter(o=>o!==e).map(o=>({e:o,v:tel(o)})).sort((x,y)=>y.v-x.v); return l.length&&l[0].v?{v:l[0].v,van:gws.filter(g=>van(g,e)).length,wie:l.filter(x=>x.v===l[0].v).map(x=>x.e)}:null; };
  /* Blinde liefde: de speler die je het vaakst opstelde in een week met 2 punten of minder. */
  const blind=e=>{ const s={}; gws.forEach(g=>basis(van(g,e)||{picks:[]}).forEach(p=>{ const x=s[p.id]=s[p.id]||{id:p.id,n:p.n,t:p.t,keer:0,laag:0,pt:0}; x.t=p.t; x.keer++; x.pt+=p.pt; if(p.pt<=2) x.laag++; }));
    return Object.values(s).filter(x=>x.laag>1).sort((x,y)=>y.laag-x.laag||x.pt/x.keer-y.pt/y.keer)[0]||null; };

  /* Arena-beker. Schema op de totaalstand na GW19; daarvoor een voorproefje met de stand van nu. */
  const BEKER=[["Voorronde",20],["Kwartfinale",23],["Halve finale",26],["Finale",30]];
  const beker=()=>onthoud("beker",()=>{
    if(laatste==null) return null;
    const vast=laatste>=19, st=stand(vast?19:laatste), S=Object.keys(st).sort((x,y)=>st[x].plek-st[y].plek||x-y);
    if(S.length!==10) return null;
    const seed=Object.fromEntries(S.map((e,i)=>[e,i+1]));
    const wint=(p,g)=>{ if(!vast||!p.a||!p.b||!gws.includes(g)) return p;
      const [x,y]=[p.a,p.b].map(e=>week(g,e)); if(!x||!y) return p;
      const d=x.score-y.score||x.capPt-y.capPt||seed[p.b]-seed[p.a]; return {...p,sa:x.score,sb:y.score,w:d>0?p.a:p.b}; };
    const vr=[{a:S[7],b:S[8]},{a:S[6],b:S[9]}].map(p=>wint(p,20));
    const kf=[{a:vr[0].w||null,b:S[0]},{a:S[3],b:S[4]},{a:vr[1].w||null,b:S[1]},{a:S[2],b:S[5]}].map(p=>wint(p,23));
    const hf=[{a:kf[0].w||null,b:kf[1].w||null},{a:kf[2].w||null,b:kf[3].w||null}].map(p=>wint(p,26));
    const fi=[wint({a:hf[0].w||null,b:hf[1].w||null},30)];
    const rondes=[vr,kf,hf,fi];
    /* Jouw weg: per ronde wie je tegenkomt, of wie dat nog kunnen worden. */
    const kan=(r,i)=>{ const p=rondes[r][i]; if(p.w) return [p.w]; const uit=[]; [["a",0],["b",1]].forEach(([k,j])=>{ if(p[k]) uit.push(p[k]); else if(r===1) uit.push(...kan(0,i===0?0:1)); else uit.push(...kan(r-1,i*2+j)); }); return uit; };
    const weg=e=>{ e=String(e); const l=[]; let r=rondes[0].findIndex(p=>p.a===e||p.b===e)>=0?0:1, i=rondes[r].findIndex(p=>p.a===e||p.b===e); if(i<0) return l;
      for(;r<4;r++){ const p=rondes[r][i], teg=p.a===e?"b":p.b===e?"a":null; let wie;
        if(teg&&p[teg]) wie=[p[teg]]; else if(teg) wie=kan(0,i===0?0:1);
        else if(r===1) wie=[p.a||p.b]; /* uit de voorronde: de geplaatste tegenstander staat al vast */
        else { wie=kan(r-1,i*2+(l.i===i*2?1:0)); }
        l.push({t:BEKER[r][0],g:BEKER[r][1],wie,w:p.w||null}); if(p.w&&p.w!==e) break;
        l.i=i; i=r===0?(i===0?0:2):Math.floor(i/2); }
      return l; };
    return {vast,na:vast?19:laatste,seed,volgorde:S,namen:BEKER,rondes,weg,winnaar:fi[0].w||null};
  });

  /* Alles van één manager, uit afgeronde weken. ik = de kijker, voor jullie onderlinge weken. */
  const TROFEE={score:["Beste van de week","Laatste van de week"],klim:["Klimmer","Daler"],bandfout:["Perfecte kapitein"],coach:["Perfecte opstelling"],muur:["De Muur","Het Vergiet"],
    bank:[null,"Bankdrama"],transfer:["Transferslag","Miskoop"],gok:["Beste gok"],bonus:["Bonuskoning"]};
  const manager=(e,ik=null)=>{ e=String(e);
    const W=gws.filter(g=>van(g,e)); if(!W.length) return null;
    const pt=(g,x)=>netto(van(g,x)), gem=g=>som(es(g),x=>pt(g,x))/es(g).length, s=stand(laatste)[e];
    const caps={}; W.forEach(g=>{ const m=van(g,e), p=m.picks.find(x=>x.id===m.cap||x.cap); if(!p) return; const c=caps[p.id]=caps[p.id]||{n:p.n,t:p.t,keer:0,pt:0}; c.t=p.t; c.keer++; c.pt+=p.pt; });
    const telt=kant=>Object.entries(TROFEE).filter(([,n])=>n[kant]).map(([k,n])=>({k,t:n[kant],v:W.filter(g=>prijzen(g)[k][kant?"ver":"win"].includes(e)).length})).filter(x=>x.v).sort((a,b)=>b.v-a.v).slice(0,3);
    const S=ik&&String(ik)!==e?W.filter(g=>van(g,ik)):[], z=S.map(g=>Math.sign(pt(g,ik)-pt(g,e)));
    return {e,plek:s?.plek??null,van:es(laatste).length,tot:s?.tot??null,gem:som(W,g=>pt(g,e))/W.length,weken:W.length,
      vorm:W.slice(-5).map(g=>({g,v:pt(g,e),gem:gem(g)})),cap:Object.values(caps).sort((a,b)=>b.keer-a.keer||b.pt-a.pt)[0]||null,
      goed:telt(0),slecht:telt(1),samen:S.length?{ik:z.filter(x=>x>0).length,ander:z.filter(x=>x<0).length,gelijk:z.filter(x=>!x).length}:null}; };

  return {manager,alle,gws,laatste,van,es,stand,cat,prijzen,kapiteinSeizoen,beslisser,week,weken,duel,records,rivaal,blind,beker};
}

/* Wat staat er bovenaan op Week? "terug" = een oudere gameweek, "live" = de ronde loopt, "klaar" = de Wrapped die je nog niet zag,
   "deadline" = de volgende deadline. De laatste 24 uur gaat de deadline altijd voor. */
export const weekMoment=({nieuwste,loopt,klaar,bekeken,uren})=>!nieuwste?"terug":loopt?"live":uren!=null&&uren>0&&klaar&&(bekeken||uren<=24)?"deadline":"klaar";
