/* ══ DATA, KANSEN: hoe groot is de kans van elk team in de league? ══════════
   Dezelfde 10.000 naspelingen als de balk op Mijn team (cockpit_meter.mjs), maar dan voor alle teams tegelijk. Tijdens de
   gameweek rekent hij met de echte teams en de stand van dat moment. */
{ const v=document.createElement("div"); v.className="subvak"; v.dataset.sub="kansen"; v.hidden=SUBKEUS.research!=="kansen"; v.innerHTML='<div id="knbox"></div>';
  document.querySelector('[data-paneel="research"] .subkeus').after(v); }
const KN={op:"drie",open:null}, KNKOL=[["win","GW winnen",1],["laatst","GW laatst",1],["drie","Top 3",1],["een","League winnen",1],["onder","League laatst",1,1],["gem","Punten GW",0,1],["punten","Eindstand",0,1]];
const KNCHIP={wildcard:"Wildcard",freehit:"Free Hit",bboost:"Bench Boost","3xc":"Triple Captain"};
const knHier=()=>plek()==="data"&&SUBKEUS.research==="kansen"&&!document.hidden;
const knWie=e=>{ const r=(D.league?.rijen||[]).find(y=>String(y.entry)===String(e)); return r?.manager?.split(" ")[0]; };
/* Welke kansen horen er nu te staan: tijdens de gameweek live, anders voor de komende deadline. */
function knBron(){
  const T=D.transferplan||{}, week=weekBezig(), F=LV.feed, M=week&&[T.meter,T.meter_live].find(m=>m?.rest&&m.gw===week.gw);
  if(M){
    if(!F||F.gw!==week.gw) return LV.fout?{leeg:"De livestand is nu niet te bereiken. Ik probeer het vanzelf opnieuw."}:{laadt:1,gw:week.gw};
    lmKaart(F,""); if(LM.tijd!==F.tijd&&!LM.uit) return {laadt:1,gw:week.gw};
    if(LM.uit) return {gw:week.gw,M,alle:LM.uit.alle,teams:LM.uit.teams,live:CR.fase(F)==="klaar"?"Alle wedstrijden zijn gespeeld.":`Live, bijgewerkt om ${nlTijd(F.tijd)}.`};
    return {leeg:"FPL zet de teams van deze gameweek klaar. Dat duurt na de deadline meestal ongeveer een uur."};
  }
  const V=T.meter; if(!V?.rest||V.gw!==D.gw||Date.now()>=new Date(D.deadline_utc)) return {leeg:"De kansen voor de komende gameweek worden nu uitgerekend. Ze staan hier binnen een half uur."};
  const m=mtKlaar(V); if(!m) return {laadt:1,gw:V.gw};
  const hier=PLANGW===D.gw, s=hier?wkStand(squadInGW(PLANGW)):wkBasis(), z=hier?wkTekst(wkBasis(),squadInGW(PLANGW),s):[];
  return {gw:V.gw,M:V,alle:m.alle(s.rij,{later:s.later||0}),teams:V.teams.map(t=>t.ik?{...t,...s.rij}:t),zelf:z};
}
const knGok=(l,naam,B)=>!B.live&&l?.length?l.slice(0,3).map(([i,k])=>`<i>${naam(i)} ${Math.round(100*k)}%</i>`).join(", "):null;
function knDetail(B,t,u){
  const S=B.M.spelers, naam=i=>esc(D.db.find(p=>p.id===i)?.n||"?"), nu=B.live&&LV.feed.spelers, loopt=i=>LV.feed.wedstrijden.some(w=>w.st&&(w.h===nu[i]?.t||w.a===nu[i]?.t)), pt=i=>nu?loopt(i)?String(nu[i].pt):"moet nog":kom(S[i]?.[5]||0), cap=B.live||t.ik?[[t.cap,1]]:[...MTR.bandkans(B.M,t)].sort((a,b)=>b[1]-a[1]).filter(([,k],i)=>i<1||k>=.1).slice(0,3);
  const feit=[["Laatste in de league",u.onder==null?null:mtPct(u.onder,1)],[B.live?"Verwachte eindscore":`Verwachte punten in GW${B.gw}`,Math.round(u.gem)],["Eindigt gemiddeld op",u.punten?u.punten+" punten":null],
    [B.live||t.ik?"Aanvoerder":"Waarschijnlijke aanvoerder",cap[0][0]?cap.map(([i,k])=>naam(i)+(B.live||t.ik?"":` ${Math.round(100*k)}%`)).join(", "):null],
    ["Chips over",t.chips?(t.chips.length===4&&!t.chip?"alle vier":t.chips.filter(c=>c!==t.chip).map(c=>KNCHIP[c]).join(", ")||"geen"):null],["Chip deze week",t.chip?KNCHIP[t.chip]:null],
    ["Voor transfers",!B.live&&t.vrij!=null?`${t.vrij} vrij, £${kom(t.geld)}m op de bank`:null],
    ["Komt er misschien in",knGok(t.erin,naam,B)],["Gaat er misschien uit",knGok(t.eruit,naam,B)]];
  const rij=l=>l.map(i=>`<span>${naam(i)}<b>${pt(i)}</b></span>`).join("");
  return `<div class="knd">${feit.filter(x=>x[1]!=null).map(([a,b])=>`<div><span>${a}</span><b>${b}</b></div>`).join("")}<h4>Opstelling ${nu?"en punten tot nu toe":"met verwachte punten"}</h4><p class="knelf">${rij(t.elf)}</p><h4>Bank</h4><p class="knelf bk">${rij(t.bank)}</p></div>`;
}
function tekenKansen(){
  if(!knHier()) return; const box=document.getElementById("knbox"), B=knBron();
  if(B.leeg||B.laadt){ box.innerHTML=`<div class="lvleeg"><b>${B.laadt?`GW${B.gw} naspelen`:"Nog geen kansen"}</b>${B.laadt?'<i class="lvlaad"></i>':`<p>${B.leeg}</p>`}</div>`; return; }
  const R=B.alle.map(u=>{ const t=B.teams.find(x=>x.entry===u.entry), k=(D.transferplan.kans?.alle||[]).find(x=>x.entry===u.entry); return {...u,t,team:t.team,wie:t.ik?"Jij":knWie(u.entry)||t.team,punten:B.live?null:t.punten??k?.punten}; });
  const kol=KNKOL.filter(([k])=>R.some(u=>u[k]!=null)), op=kol.some(k=>k[0]===KN.op)?KN.op:"win"; R.sort((a,b)=>b[op]-a[op]||b.win-a.win);
  const top=Object.fromEntries(kol.map(([k])=>[k,Math.max(...R.map(u=>u[k]))])), klaar=B.live&&CR.fase(LV.feed)==="klaar", toon=(k,pct,v)=>v==null?"–":pct?klaar&&!v&&(k==="win"||k==="laatst")?"0%":mtPct(v,v<.0995):Math.round(v);
  box.innerHTML=`<section class="kn"><h2>De kansen van iedereen</h2><p class="plt">${B.live||`Voor GW${B.gw}, met de teams die nu in FPL staan${B.zelf.length?" en jouw wijzigingen":""}.`} Tik op een team voor de details.</p>
    <div class="knr kop" style="--k:${kol.length}"><span></span>${kol.map(([k,t,,w])=>`<button type="button" data-kn="${k}" aria-pressed="${k===op}"${w?' class="w"':""}>${t.replace("GW","GW"+B.gw)}</button>`).join("")}</div>
    ${R.map(u=>{ const open=KN.open===u.entry; return `<button type="button" class="knr${u.ik?" ik":""}" style="--k:${kol.length}" data-knopen="${u.entry}" aria-expanded="${open}"><span class="wie"><b>${esc(u.wie)}</b><small>${esc(u.team)}</small></span>${kol.map(([k,,pct,w])=>`<span class="c${w?" w":""}" style="--s:${pct&&top[k]>0?Math.round(46*u[k]/top[k]):0}%">${toon(k,pct,u[k])}</span>`).join("")}</button>${open?knDetail(B,u.t,u):""}`; }).join("")}
    <details class="bkuit"><summary>Hoe komen deze kansen tot stand?</summary><p>De cockpit speelt GW${B.gw} 10.000 keer na, met voor iedereen dezelfde wedstrijden. Daarna volgt de rest van het seizoen, met transfers en chips zoals in je plan. Elke kolom telt op tot 100%, op afronding na. Alleen de top 3 telt op tot 300%, omdat er drie plekken zijn.</p>${B.live?"":"<p>Van rivalen zien we het team van vlak na de vorige deadline. Hun transfers, chip en aanvoerder zijn pas na de deadline bekend, dus die loten we. De kansen komen uit wat zij in GW7 tot en met GW18 deden: vooral spelers kopen die iedereen koopt. De kans dat iemand met chips er deze week een speelt is 14%.</p>"}</details></section>`;
}
document.addEventListener("click",e=>{ const t=e.target.closest("[data-kn],[data-knopen]"); if(!t) return;
  if(t.dataset.kn) KN.op=t.dataset.kn; else KN.open=String(KN.open)===t.dataset.knopen?null:B2(t.dataset.knopen);
  tekenKansen(); document.querySelector(t.dataset.kn?`[data-kn="${t.dataset.kn}"]`:`[data-knopen="${t.dataset.knopen}"]`)?.focus({preventScroll:true}); });
const B2=e=>D.transferplan.meter?.teams.find(t=>String(t.entry)===e)?.entry??e;
const knStart=()=>{ if(!knHier()) return; if(weekBezig()&&Date.now()-LV.op>45000) haalLive(); tekenKansen(); };
const _subKans=tekenSub; tekenSub=function(p){ _subKans(p); if(p==="research") knStart(); };
const _ganKans=gaNaar; gaNaar=function(t){ _ganKans(t); knStart(); };
const _allesKans=tekenAlles; tekenAlles=function(){ _allesKans(); tekenKansen(); };
setInterval(()=>{ if(knHier()&&weekBezig()&&Date.now()-LV.op>(LV.feed?.actief?6e4:3e5)) haalLive(); },15000);
knStart();
