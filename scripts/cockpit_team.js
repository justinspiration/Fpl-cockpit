/* ══ MIJN TEAM: Opstelling, Live en Aanvoerder ═════════════════════════════
   Live komt van dezelfde server als de awards-app (arena-live) en is dus zo vers als
   FPL zelf. Is de gameweek bezig, dan opent Mijn team daarop. */
SUBTABS.team=[["ploeg","Opstelling",""],["live","Live",""],["cap","Aanvoerder",""]];
SUBTABS.assistent=SUBTABS.assistent.filter(x=>x[0]!=="cap");
{ const paneel=document.querySelector('[data-paneel="team"]'), vak=document.createElement("div");
  vak.className="subvak"; vak.dataset.sub="ploeg"; vak.append(...paneel.childNodes);
  const lv=document.createElement("div"); lv.className="subvak"; lv.dataset.sub="live"; lv.hidden=true; lv.innerHTML='<div id="lvbox"></div>';
  paneel.append(Object.assign(document.createElement("div"),{className:"subkeus",id:"teamkeus"}),vak,lv,document.querySelector('[data-paneel="assistent"] [data-sub="cap"]'));
  paneel.querySelector('[data-sub="cap"] .card').classList.add("bkkaart"); }

const nlTijd=(k,lang)=>{ const t=new Date(k), z={timeZone:"Europe/Amsterdam"}, u=t.toLocaleTimeString("nl-NL",{...z,hour:"2-digit",minute:"2-digit"}), d=x=>new Date(x).toLocaleDateString("nl-NL",z);
  return d(t)===d(Date.now())?(lang?"vandaag ":"")+u:t.toLocaleDateString("nl-NL",{...z,weekday:lang?"long":"short"}).replace(".","")+" "+u; };
const ptn=n=>`${n} ${Math.abs(n)===1?"punt":"punten"}`, kom=(v,n=1)=>v.toFixed(n).replace(".",","), plusk=v=>(v>0?"+":v<0?"−":"")+kom(Math.abs(v));
const pfoto=p=>{ const d=D.db.find(x=>x.id===p.id)||D.db.find(x=>x.n===p.n&&x.t===p.t); return d?.code?`<img alt="" decoding="async" draggable="false" src="${spelerFoto(d,"110x140")}" data-alt="${fotoAlt(d,spelerFoto(d,"110x140"))}" onerror="fotoFout(this)">`:""; };

/* Welke gameweek loopt er? Tot drie uur na de laatste aftrap, dan staan de punten vast. */
function weekBezig(){
  const nu=Date.now(), dl=new Date(D.deadline_utc);
  if(nu>=dl) return {gw:D.gw,xp:null};
  return D.lopend?.laatste&&nu<new Date(D.lopend.laatste).getTime()+108e5?D.lopend:null;
}
const xpVan=gw=>gw===D.lopend?.gw?D.lopend.xp:Object.fromEntries(D.db.filter(p=>p.gw[gw]!=null).map(p=>[p.id,p.gw[gw]]));

/* ── Live ── */
const LV={feed:null,fout:false,haalt:false,op:0};
try{ const x=JSON.parse(localStorage.ckLive||"null"); if(x&&Date.now()-x.op<6e5&&x.feed?.ploegen) { LV.feed=x.feed; LV.op=x.op; } }catch(e){}
const teamSub=()=>plek()==="team"&&!document.hidden?SUBKEUS.team:"";
async function haalLive(){
  if(LV.haalt) return; LV.haalt=true;
  try{
    const r=await fetch(`${FPL_SYNC.url}/functions/v1/arena-live`,{headers:{apikey:FPL_SYNC.anon},credentials:"omit",cache:"no-store",signal:AbortSignal.timeout(12000)});
    if(!r.ok) throw Error("geen antwoord");
    const x=await r.json(); if(!Number.isInteger(x.gw)||!Array.isArray(x.ploegen)||!Array.isArray(x.wedstrijden)) throw Error("onvolledig");
    LV.feed=x; LV.fout=false; LV.op=Date.now(); try{ localStorage.ckLive=JSON.stringify({op:LV.op,feed:x}); }catch(e){}
  }catch(e){ LV.fout=true; }
  LV.haalt=false; if(teamSub()==="live") tekenLive(); if(typeof tekenKansen==="function") tekenKansen();
}
setInterval(()=>{ if(teamSub()==="live"&&Date.now()-LV.op>(LV.feed?.actief?6e4:3e5)) haalLive(); },15000);
document.addEventListener("visibilitychange",()=>{ if(teamSub()==="live"&&Date.now()-LV.op>45000) haalLive(); });

function lvKaart(p){
  const nu=p.st==="nu", straks=p.st==="straks", fx=p.fx?.find(f=>f.st===1)||p.fx?.find(f=>f.st===0)||p.fx?.[0], tegen=fx?(fx.h===p.t?fx.a:fx.h+" uit"):"";
  const pt=p.pt*(p.bank?1:Math.max(1,p.x));
  return `<button type="button" class="lvs${nu?" nu":straks?" st":p.min?"":" nee"}${p.bank?" bank":""}" data-lvs="${p.id}" aria-label="${esc(p.n)}, ${straks?"speelt "+(fx?.k?nlTijd(fx.k):"nog"):ptn(pt)}">
    <span class="lvf">${pfoto(p)||clubTegel(p.t)}${p.cap||p.vice?`<i class="lvb${p.cap?"":" v"}">${p.cap?(p.x===3?"TC":"C"):"V"}</i>`:""}${p.erin?'<i class="lvw in">in</i>':p.eruit?'<i class="lvw uit">uit</i>':""}</span>
    <b>${esc(p.n)}</b><span class="lvpt">${straks?esc(fx?.k?nlTijd(fx.k):"nog"):pt}${p.bonus?`<small>+${p.bonus}</small>`:""}</span><small class="lvt">${esc(tegen)}</small></button>`;
}
/* De meter tijdens de gameweek: dezelfde naspeling als bij Aanvoerder, maar met de echte teams en de stand van nu. */
const LM={tijd:"",uit:null,loopt:false};
function lmKaart(F,f){
  const T=D.transferplan||{}, M=[T.meter,T.meter_live].find(m=>m?.rest&&m.gw===F.gw); if(!M||f==="klaar") return "";
  if(LM.tijd!==F.tijd&&!LM.loopt){ LM.loopt=true; setTimeout(()=>{ try{ const ijk=M.een?LM.ijk??=MTR.maakMeter(M,[],8000).ijk:{}; LM.uit=MTR.liveMeter(M,F,8000,ijk); }catch(e){ LM.uit=null; } LM.tijd=F.tijd; LM.loopt=false; if(teamSub()==="live") tekenLive(); if(typeof tekenKansen==="function") tekenKansen(); },60); }
  const r=LM.uit; if(LM.tijd===F.tijd&&!r) return "";
  return `<section class="lvmt" aria-live="polite"><h3>Je kansen nu</h3><div>${[[`GW${F.gw} winnen`,"win"],[`laatste in GW${F.gw}`,"laatst"],["league winnen","een",1],["onderaan eindigen","onder",1]].map(([t,k,x])=>`<span><b>${r?mtPct(r[k],x):"…"}</b>${t}</span>`).join("")}</div></section>`;
}
function tekenLive(){
  const box=document.getElementById("lvbox"), F=LV.feed;
  if(!F){ box.innerHTML=LV.fout?`<div class="lvleeg"><b>De livestand is nu niet te bereiken</b><p>FPL of de server geeft geen antwoord. Ik probeer het vanzelf opnieuw.</p><button type="button" class="knop" data-lvopnieuw>Nu proberen</button></div>`:`<div class="lvleeg"><b>Livestand ophalen</b><i class="lvlaad"></i></div>`; return; }
  const gw=F.gw, xp=xpVan(gw), S=CR.leagueNu(F,D.league?.rijen||[],D.archief,Object.keys(xp).length?xp:null), ik=S.find(m=>m.ik);
  if(!ik){ box.innerHTML=`<div class="lvleeg"><b>Gameweek ${gw}</b><p>FPL zet de teams klaar. Dat duurt na de deadline meestal ongeveer een uur, daarna staat hier je opstelling.</p></div>`; return; }
  const f=CR.fase(F), eerste=F.wedstrijden.filter(w=>w.st===0&&w.k).map(w=>w.k).sort()[0], kop=S[0], gat=kop===ik?ik.totaal-(S[1]?.totaal??ik.totaal):kop.totaal-ik.totaal;
  const bezig=ik.speelt?`${ik.speelt} ${ik.speelt===1?"speelt":"spelen"} nu`:"", nog=ik.straks?`${ik.straks} ${ik.straks===1?"moet":"moeten"} nog`:"";
  const status=f==="klaar"?"Alle wedstrijden zijn gespeeld":f==="voor"?`Begint ${nlTijd(eerste,true)}`:[bezig,nog].filter(Boolean).join(", ")||"Je spelers zijn klaar";
  const W=f==="voor"?[]:CR.invloed(S), op=W.filter(x=>x.d>0).slice(0,3), neer=W.filter(x=>x.d<0).slice(-3).reverse();
  const linie=k=>ik.xi.filter(p=>p.p===k).map(lvKaart).join(""), inv=x=>`<li><button type="button" data-lvs="${x.id}"><span>${esc(x.n)}<small>${x.mijn>1?"jouw aanvoerder":x.mijn?`${x.heeft} van ${x.van} rivalen`:`${x.heeft} van ${x.van} hebben hem`}</small></span><b>${plusk(x.d)}</b></button></li>`;
  box.innerHTML=`<section class="lvkop2"><div class="lvtop"><span>Gameweek ${gw}</span><span class="${f==="bezig"?"aan":""}">${status}</span></div>
      <div class="lvdrie"><div class="groot"><b>${f==="voor"&&ik.verwacht!=null?Math.round(ik.verwacht):ik.nu}</b><span>${f==="voor"?"verwacht":"punten"}</span></div>
      <div><b>${ik.plek}<small>e</small></b><span>${ik.plek<ik.was?`was ${ik.was}e, omhoog`:ik.plek>ik.was?`was ${ik.was}e, omlaag`:"in je league"}</span></div>
      <div><b>${kop===ik?"+":""}${gat}</b><span>${kop===ik?"voorsprong":`achter ${esc(kop.manager.split(" ")[0])}`}</span></div></div>
      ${f==="voor"||ik.eind==null?"":`<p>${f==="klaar"?`Vooraf verwacht: ${Math.round(ik.verwacht)}.`:`Op koers voor ${Math.round(ik.eind)}. Vooraf verwacht: ${Math.round(ik.verwacht)}.`}${ik.straf?` Strafpunten (${ik.straf}) zijn er al af.`:""}</p>`}</section>
    ${lmKaart(F,f)}
    <section class="lvveld" aria-label="Jouw elf">${["GKP","DEF","MID","FWD"].map(k=>`<div>${linie(k)}</div>`).join("")}</section>
    <section class="lvbk" aria-label="Je bank">${ik.bank.map(lvKaart).join("")}</section>
    ${op.length||neer.length?`<section class="lvinv"><div><h3>Hier loop je in</h3><ul>${op.map(inv).join("")||"<li class=\"leeg\">Nog niemand</li>"}</ul></div><div><h3>Dit kost je punten</h3><ul>${neer.map(inv).join("")||"<li class=\"leeg\">Nog niemand</li>"}</ul></div><p>Vergeleken met het gemiddelde van je rivalen.</p></section>`:""}
    <section class="lvlg"><h3>${f==="voor"?"De league voor de aftrap":"De league nu"}</h3>${S.map(m=>`<button type="button" class="${m.ik?"ik":""}" data-lvm="${esc(m.e)}"><i class="${m.plek<m.was?"op":m.plek>m.was?"neer":""}">${m.plek}</i><span><b>${esc(m.team)}</b><small>${m.cap?`${esc(m.cap.n)} ${f==="voor"?"als aanvoerder":"(C) "+m.cap.pt*Math.max(1,m.cap.x)}`:""}${m.speelt+m.straks&&f!=="voor"?`, nog ${m.speelt+m.straks}`:""}</small></span><em>${f==="voor"?"":m.nu}</em><strong>${m.totaal}</strong></button>`).join("")}</section>
    <p class="lvvoet">${LV.fout?"Verversen lukt even niet. ":""}Bijgewerkt om ${nlTijd(F.tijd)}. Je wereldrang telt FPL pas na de laatste wedstrijd op${D.entry?.rang?`; nu sta je op ${D.entry.rang.toLocaleString("nl-NL")}`:""}.</p>`;
}
/* Tik op een speler: waar komen zijn punten vandaan? Tik op een rivaal: zijn elf. */
function lvSpeler(id){
  const s=LV.feed?.spelers[id]; if(!s) return;
  const rij=(s.op||[]).flatMap(([,l])=>l).filter(x=>x[2]||x[0]==="minutes");
  toonVenster(s.n,`<div class="lvuit">${rij.map(([k,n,p])=>{ const t=puntNaam(k); return `<div><span>${esc(t[0].toUpperCase()+t.slice(1))}<small>${k==="minutes"?n+" minuten":n>1?n+" keer":""}</small></span><b>${p>0?"+":""}${p}</b></div>`; }).join("")||"<p>Hij heeft nog niet gespeeld.</p>"}
    ${(s.vb||[]).length?`<p>Voorlopige bonus: +${s.vb.reduce((t,b)=>t+b[1],0)}. Die telt pas mee als FPL hem toekent.</p>`:""}<div class="tot"><span>Samen</span><b>${s.pt}</b></div>
    <button type="button" class="knop" data-lvpf="${id}">Spelerpagina</button></div>`);
}
function lvRivaal(e){
  const S=CR.leagueNu(LV.feed,D.league?.rijen||[],D.archief,null), m=S.find(x=>x.e===e), ik=S.find(x=>x.ik); if(!m) return;
  const heb=new Set(ik?.lijst.filter(p=>p.x).map(p=>p.id)), rij=p=>`<div class="${p.bank?"bk":""}"><span>${esc(p.n)}${p.cap?" (C)":""}<small>${esc(p.t)}${m.ik||p.bank?"":heb.has(p.id)?", heb jij ook":""}</small></span><b>${p.st==="straks"?esc(p.fx[0]?.k?nlTijd(p.fx[0].k):"nog"):p.pt*Math.max(1,p.x)}</b></div>`;
  toonVenster(m.team,`<div class="lvuit">${m.xi.map(rij).join("")}<h4>Bank</h4>${m.bank.map(rij).join("")}${m.straf?`<div><span>Strafpunten</span><b>−${m.straf}</b></div>`:""}<div class="tot"><span>Deze gameweek</span><b>${m.nu}</b></div></div>`);
}

/* ── De meter: je kansen met deze aanvoerder ── */
const MT={sleutel:"",m:null,kies:null,loopt:false}, MTCHIP={"Triple Captain":"3xc","Bench Boost":"bboost","Free Hit":"freehit","Wildcard":"wildcard"};
const mtData=()=>{ const M=D.transferplan?.meter; return M?.rest&&M.gw===PLANGW&&M.gw===D.gw?M:null; };
const mtPct=(v,fijn)=>v==null?"–":v<.001?"<0,1%":fijn&&v<.0995?kom(100*v)+"%":v<.005?"<1%":Math.round(100*v)+"%";
/* Wat je selectie na deze gameweek waard is, vergeleken met die van het plan. Een punt hier is een punt dat je later in het
   seizoen mist (plus) of wint (min). geld: wat er na je transfers op de bank staat. */
const mtGeld=()=>{ const weg=new Set(LEEG.map(x=>x.id)); return budgetIn(PLANGW)-squadInGW(PLANGW).filter(p=>weg.has(p.id)).reduce((n,p)=>n+verkoopPrijsVan(p),0); };
const mtNieuw=lijst=>{ const had=new Set(basisSelectie().map(p=>p.id)); return lijst.filter(p=>!had.has(p.id)).length; };
function mtLater(lijst,chip,geld){
  const r=D.transferplan.beste.plan[0], weken=D.alle_gws.filter(g=>g>PLANGW), vrijKaart=c=>c==="wildcard"||c==="freehit", na=(c,vrij,n)=>vrijKaart(c)?vrij:Math.min(5,Math.max(0,vrij-n)+1);
  const W=(ids,geld,vrij)=>MTR.waardeLater(ids.map(i=>D.db.find(p=>p.id===i)).filter(Boolean),weken,geld,vrij), nu=D.squad.map(p=>p.id);
  const plan=W(r.chip==="freehit"?nu:[...r.elf,...r.bank_ids],r.bank,na(r.chip,r.vrij,r.in_id.length));
  return plan-(chip==="freehit"?W(nu,D.budget_info?.bank_nu??D.entry?.bank??0,r.vrij):W(lijst.map(p=>p.id),geld,na(chip,r.vrij,mtNieuw(lijst))));
}
/* Deze opstelling zoals de meter hem leest. later is null als we de prijs van de chip niet kennen. */
function mtRij(lijst,cap,vice,geld=mtGeld(),kaart=MTCHIP[PLAN.chips[PLANGW]]||null){
  const T=D.transferplan, r=T.beste.plan[0], op=lijst.slice().sort((a,b)=>a.slot-b.slot), prijs=kaart&&kaart!==r.chip?T.chips.find(c=>c.chip===kaart)?.waarde??null:0;
  return {rij:{elf:op.filter(p=>p.slot<=11).map(p=>p.id),bank:op.filter(p=>p.slot>11).map(p=>p.id),cap,vice,chip:kaart,hits:kaart==="wildcard"||kaart==="freehit"?0:Math.max(0,mtNieuw(lijst)-r.vrij)},
    later:prijs==null?null:prijs+mtLater(lijst,kaart,geld)};
}
/* Eerst de pagina, dan het rekenwerk: het naspelen duurt op een telefoon soms een tel. Alle spelers gaan in één keer mee,
   zodat elke wijziging met precies dezelfde wedstrijden wordt vergeleken. */
function mtKlaar(M){
  const sleutel=D.transferplan.gemaakt+":"+M.gw;
  if(MT.sleutel===sleutel) return MT.m;
  if(!MT.loopt){ MT.loopt=true; setTimeout(()=>{ MT.m=MTR.maakMeter(M,Object.keys(M.spelers).map(Number),10000); MT.sleutel=sleutel; MT.loopt=false; if(teamSub()==="cap") captain(); if(typeof tekenBalk==="function") tekenBalk(); if(typeof tekenKansen==="function") tekenKansen(); },40); }
  return null;
}
function mtKansen(M,lijst,K,nu){
  const m=mtKlaar(M); if(!m) return null;
  const vice=c=>c===nu.cap?.id?nu.vice?.id:nu.cap?.id??nu.vice?.id, uit=new Map();
  K.forEach(x=>{ const {rij,later}=mtRij(lijst,x.p.id,vice(x.p.id)), r=m.bereken(rij,{later:later||0}); if(later==null) r.een=r.onder=null; uit.set(x.p.id,r); });
  return {m,uit,rij:c=>mtRij(lijst,c,vice(c)).rij};
}
function mtKaart(M,K,Q,nu){
  if(!K.some(x=>x.p.id===MT.kies)) MT.kies=K.some(x=>x.p.id===nu.cap?.id)?nu.cap.id:K[0].p.id;
  const x=K.find(y=>y.p.id===MT.kies), r=Q?.uit.get(MT.kies), eigen=MT.kies!==nu.cap?.id&&Q?.uit.get(nu.cap?.id);
  const vak=(t,k,goed,fijn)=>{ const d=eigen&&wkVerschil(r,eigen,k,goed?1:-1,fijn);
    return `<div><b>${r?mtPct(r[k],fijn):"…"}</b><span>${t}</span>${d?`<small class="${d.k}">${d.t}</small>`:""}</div>`; };
  // De speler die je week maakt of breekt: wie de meeste rivalen waarschijnlijk de band geven, behalve je eigen keuze.
  const druk=new Map(); M.teams.filter(t=>!t.ik).forEach(t=>MTR.bandkans(M,t).forEach((p,i)=>druk.set(i,(druk.get(i)||0)+p)));
  const gev=[...druk].filter(([i])=>i!==MT.kies).sort((a,b)=>b[1]-a[1])[0]?.[0], gn=D.db.find(p=>p.id===gev)?.n;
  const als=(t,f)=>{ const q=Q.m.bereken(Q.rij(MT.kies),{als:f}); return `<div class="mtals"><span>${t}<small>gebeurt in ${mtPct(q.deel)} van de gevallen</small></span><b>${mtPct(q.win)}</b><b>${mtPct(q.laatst)}</b></div>`; };
  return `<section class="mt" aria-live="polite"><h3>Je kansen met ${esc(x.p.n)}</h3>
    <div class="mtkies">${K.slice(0,8).map(y=>`<button type="button" data-mt="${y.p.id}" aria-pressed="${y.p.id===MT.kies}">${esc(y.p.n)}</button>`).join("")}</div>
    <div class="mtvier">${vak(`GW${M.gw} winnen`,"win",true)}${vak(`laatste in GW${M.gw}`,"laatst",false)}${vak("league winnen","een",true,true)}${vak("onderaan eindigen","onder",false,true)}</div>
    ${eigen?`<p class="mtn">Het verschil is met ${esc(nu.cap.n)}, je aanvoerder van nu.</p>`:""}
    ${Q&&gn?`<div class="mtals kop"><span></span><span>Beste</span><span>Laatste</span></div>${als(`${esc(gn)} haalt 10 of meer`,(S,k)=>S.P[gev][k]>=9.5)}${als(`${esc(gn)} haalt 2 of minder`,(S,k)=>S.P[gev][k]<2.5)}`:""}
    ${nu.cap?.id===MT.kies?"":`<button type="button" class="bkzet" data-bk="c" data-pid="${MT.kies}">Maak ${esc(x.p.n)} aanvoerder</button>`}</section>`;
}

/* ── Aanvoerder ── */
let BKOPEN=null;
captain=function(){
  const box=document.getElementById("captain"); if(!box) return;
  const g=PLANGW, lijst=squadInGW(g), K=CR.kandidaten(lijst.filter(p=>p.slot<=11),g,D.league?.rijen,D.db), B=CR.bandkeuze(K), nu=bandVan(g,lijst);
  // Voor de komende deadline is de beste keuze altijd die van het plan: één advies op elke pagina.
  const plan=D.transferplan?.gw===g&&g===D.gw&&K.find(x=>x.p.id===D.transferplan.nu?.aanvoerder.id);
  if(B&&plan) B.beste=plan;
  const M=mtData(); if(M&&B) K.forEach(x=>{ x.band=Math.round(M.teams.filter(t=>!t.ik).reduce((n,t)=>n+(MTR.bandkans(M,t).get(x.p.id)||0),0)); });
  const Q=M&&B?mtKansen(M,lijst,K,nu):null;
  if(!B){ box.innerHTML='<div class="empty">Geen kandidaten in deze gameweek.</div>'; return; }
  const cel=p=>((D.ticker.find(t=>t.team===p.t)||{}).cellen||{})[g]||[], duel=p=>cel(p).map(c=>`${esc(clubNaam(c.opp))} ${c.h?"thuis":"uit"}`).join(" en ")||"geen wedstrijd";
  const riv=x=>x.van?x.band?`Naar verwachting ${x.band===1?"geeft 1":"geven er "+x.band} van je ${x.van} rivalen hem de band`:"Waarschijnlijk geeft geen enkele rivaal hem de band":"", pct=v=>v==null?"–":v+"%";
  // Eén getal voor '10 of meer' op deze pagina: dat van de meter, zolang die er is.
  const tien=x=>{ const P=Q?.m.S.P[x.p.id]; return P?mtPct(P.reduce((n,v)=>n+(v>=9.5),0)/P.length):M?"…":pct(x.k?.tien); };
  const knop=(x,t)=>nu.cap?.id===x.p.id?'<span class="bkis">Jouw aanvoerder</span>':`<button type="button" class="bkzet" data-bk="c" data-pid="${x.p.id}">${t}</button>`;
  const b=B.beste, top=K[0].xp, min=x=>top-x.xp;
  const T6=K.slice(0,6), kol=Q?[["Beste",y=>Q.uit.get(y.p.id).win,1],["Laatste",y=>Q.uit.get(y.p.id).laatst,-1]]:[["Goal",y=>y.k?.goal,1],["10+",y=>y.k?.tien,1]];
  const top6=(f,z)=>{ const v=T6.map(f).filter(w=>w!=null); return z>0?Math.max(...v):Math.min(...v); };
  box.innerHTML=`<section class="bkheld"><div><h2>Beste keuze voor GW${g}</h2><b class="nm">${esc(b.p.n)}</b><span class="dl">${duel(b.p)}</span>
      <div class="bkc"><span><b>${kom(b.xp*2)}</b>punten met de band</span><span><b>${pct(b.k?.goal)}</b>kans op een goal</span><span><b>${tien(b)}</b>kans op 10 of meer</span></div>
      <p>${riv(b)?riv(b)+".":""}</p>${knop(b,"Maak aanvoerder")}</div>${b.p.code?`<img alt="" draggable="false" src="${spelerFoto(b.p,"500x500")}" data-alt="${fotoAlt(b.p,spelerFoto(b.p,"500x500"))}" onerror="fotoFout(this)">`:""}</section>
    ${document.getElementById("saveBtn").disabled?"":`<div class="bkbewaar"><span>Je keuze staat klaar. In de FPL-app zet je de band zelf nog om.</span><button type="button" data-bksave>Opslaan</button></div>`}
    ${M?mtKaart(M,K,Q,nu):""}
    <section class="bktab"><h3>Je kandidaten naast elkaar</h3><div class="bkr kop"><span></span><span>Punten</span><span>${kol[0][0]}</span><span>${kol[1][0]}</span><span>Rivalen</span></div>
    ${T6.map(x=>{ const open=BKOPEN===x.p.id, hoog=(f,z=1)=>f(x)!=null&&f(x)===top6(f,z)?' class="top"':"", toon=f=>Q?mtPct(f(x)):pct(f(x));
      const feit=[["Verwachte goals",x.k?kom(x.k.xg,2):"–"],["Verwachte assists",x.k?kom(x.k.xa,2):"–"],["Kans op een goal",pct(x.k?.goal)],["Kans op goal of assist",pct(x.k?.ga)],["Kans op 10 punten of meer",tien(x)],["Penalty's",x.p.pen===1?"eerste nemer":x.p.pen===2?"tweede nemer":"nee"],
        ["Goals van zijn club",cel(x.p).length?kom(cel(x.p).reduce((n,c)=>n+c.xg,0)):"–"],["Rivalen die hem hebben",`${x.heeft} van ${x.van}`],...(g===D.gw?[["FPL zelf verwacht",x.p.epn?kom(x.p.epn):"–"]]:[])];
      return `<button type="button" class="bkr${nu.cap?.id===x.p.id?" c":nu.vice?.id===x.p.id?" v":""}" data-bkopen="${x.p.id}" aria-expanded="${open}"><span class="wie"><b>${esc(x.p.n)}</b>${nu.cap?.id===x.p.id?"<i>C</i>":nu.vice?.id===x.p.id?'<i class="v">V</i>':""}<small>${duel(x.p)}</small></span><span${hoog(y=>y.xp)}>${kom(x.xp)}</span><span${hoog(kol[0][1])}>${toon(kol[0][1])}</span><span${hoog(kol[1][1],kol[1][2])}>${toon(kol[1][1])}</span><span>${x.band}</span></button>
      ${open?`<div class="bkf">${feit.map(([t,w])=>`<div><span>${t}</span><b>${w}</b></div>`).join("")}<div class="bkd">${nu.cap?.id===x.p.id?"":`<button type="button" class="bkzet" data-bk="c" data-pid="${x.p.id}">Aanvoerder</button>`}${nu.vice?.id===x.p.id?"":`<button type="button" class="bkzet stil" data-bk="v" data-pid="${x.p.id}">Vice</button>`}<button type="button" class="bkzet stil" data-lvpf="${x.p.id}">Spelerpagina</button></div></div>`:""}`; }).join("")}
    <details class="bkuit"><summary>Hoe komen deze kansen tot stand?</summary><p>Uit ons eigen rekenmodel: zijn kansen per 90 minuten, hoe lang hij speelt en hoe zwak de tegenstander is. Nagerekend over GW7 tot en met 18: van de spelers met de hoogste kans op een goal (gemiddeld 31%) scoorde 33%.</p>${M?`<p>De meter speelt GW${M.gw} 10.000 keer na, met jouw opstelling tegen de beste elf van je rivalen. Daarna telt hij de rest van het seizoen erbij op zoals in het plan. Een transfer telt mee tot en met GW38, ook het geld dat je overhoudt. Transfers en chips van rivalen zien we pas na de deadline. Hij loot ze, met kansen uit wat zij eerder dit seizoen deden.</p>`:""}<p>Wie een rivaal de band geeft, weten we pas na de deadline. We nemen aan dat iemand meestal de speler kiest met de meeste verwachte punten in zijn team. Dat klopte in 72% van 130 keuzes.</p></details></section>`;
  document.getElementById("src-captain").innerHTML="";
};

/* ── Koppelen ── */
function teamVak(){ const s=document.body.dataset.teamsub=SUBKEUS.team; if(plek()!=="team") return; if(s==="live"){ tekenLive(); if(Date.now()-LV.op>45000) haalLive(); } else if(s==="cap") captain(); }
const _subTeam=tekenSub; tekenSub=function(p){ _subTeam(p); if(p==="team") teamVak(); };
const _ganTeam=gaNaar; gaNaar=function(t){ _ganTeam(t); if(t==="team") tekenSub("team"); };
const _subNaar=gaNaarSub; gaNaarSub=function(p,s){ return p==="assistent"&&s==="cap"?_subNaar("team","cap"):_subNaar(p,s); };
const _alles=tekenAlles; tekenAlles=function(){ _alles(); if(teamSub()==="cap") captain(); };
document.addEventListener("click",e=>{
  const t=e.target.closest("[data-lvs],[data-lvm],[data-lvpf],[data-lvopnieuw],[data-bk],[data-mt],[data-bkopen],[data-bksave]"); if(!t) return; const d=t.dataset;
  if(d.lvs) lvSpeler(d.lvs);
  else if(d.lvm) lvRivaal(d.lvm);
  else if(d.lvpf){ document.querySelector("#venster")?.remove(); openProfiel(+d.lvpf); }
  else if("lvopnieuw" in d){ LV.fout=false; tekenLive(); haalLive(); }
  else if(d.mt){ MT.kies=+d.mt; captain(); document.querySelector(`[data-mt="${d.mt}"]`)?.focus({preventScroll:true}); }
  else if(d.bk) zetBand(PLANGW,+d.pid,d.bk);
  else if(d.bkopen){ BKOPEN=BKOPEN===+d.bkopen?null:+d.bkopen; captain(); document.querySelector(`[data-bkopen="${d.bkopen}"]`)?.focus({preventScroll:true}); }
  else if("bksave" in d){ document.getElementById("saveBtn").click(); setTimeout(captain,60); }
});
{ let s=null; try{ const [v,x]=JSON.parse(sessionStorage.getItem("cockpit_plek")||"[]"); if(v==="team") s=x; }catch(e){}
  SUBKEUS.team=SUBTABS.team.some(x=>x[0]===s)?s:weekBezig()?"live":"ploeg";
  tekenSub("team"); }
