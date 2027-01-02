/* ══ DE BALK: wat elke wijziging met je kansen doet ══════════════════════════
   Staat op Mijn team en Transfers. Vergelijkt het team dat nu klaarstaat met je team in FPL,
   over dezelfde 10.000 naspelingen (cockpit_meter.mjs). */
const WKVAK=[["win","GW winnen",1],["laatst","laatste in GW",-1],["drie","top 3 halen",1],["een","league winnen",1,1]];
const wkAan=()=>mtData()&&Date.now()<new Date(D.deadline_utc);
const wkNaam=id=>esc(D.db.find(p=>p.id===id)?.n||"");
{ const maak=()=>Object.assign(document.createElement("section"),{className:"wkb",hidden:true});
  document.getElementById("teamkeus").after(maak());
  document.querySelector('[data-paneel="transfers"] .subkeus').after(maak()); }

/* Het team zoals het nu in FPL staat, en het team dat hier klaarstaat. */
function wkStand(lijst,geld,chip){ const b=bandVan(PLANGW,lijst); return mtRij(lijst,b.cap?.id,b.vice?.id,geld,chip); }
function wkBasis(){ const l=herordenBank(D.squad.map(p=>({...p}))); return mtRij(l,l.find(p=>p.cap)?.id,l.find(p=>p.vice)?.id,D.budget_info?.bank_nu??D.entry?.bank??0,null); }
const wkReken=(m,s)=>{ const r=m.bereken(s.rij,{later:s.later||0}); if(s.later==null) r.een=r.drie=r.onder=null; return r; };
/* Verschil in procentpunt. Onder deze grens kan het toeval zijn. */
function wkVerschil(nu,was,k,goed,fijn){
  if(nu[k]==null||was[k]==null) return null;
  const d=100*(nu[k]-was[k]); if(Math.abs(d)<(fijn?.1:.3)) return {t:"gelijk",k:""};
  return {t:(d>0?"+":"−")+(Math.abs(d)<9.95?kom(Math.abs(d)):Math.round(Math.abs(d))),k:(d>0)===(goed>0)?"plus":"min"};
}
function wkTekst(was,lijst,nu){
  const r=nu.rij, had=new Set([...was.rij.elf,...was.rij.bank]), zit=new Set(lijst.map(p=>p.id)), eruit=[...had].filter(i=>!zit.has(i)), erin=[...zit].filter(i=>!had.has(i)), z=[], som=l=>l.map(wkNaam).join(l.length>2?", ":" en ");
  if(erin.length) z.push(r.chip==="wildcard"||erin.length>3?`${erin.length} nieuwe spelers`:`${som(eruit)} eruit, ${som(erin)} erin`);
  if(r.hits) z.push(`${4*r.hits} strafpunten`);
  if(r.chip) z.push(`${PLCHIP[r.chip]} spelen`);
  const inElf=r.elf.filter(i=>had.has(i)&&!was.rij.elf.includes(i));
  if(inElf.length) z.push(`${som(inElf)} in de basis`);
  if(r.cap!==was.rij.cap&&r.cap) z.push(`${wkNaam(r.cap)} aanvoerder in plaats van ${wkNaam(was.rij.cap)}`);
  else if(r.vice!==was.rij.vice&&r.vice) z.push(`${wkNaam(r.vice)} reserve-aanvoerder`);
  return z;
}
function tekenBalk(){
  const p=plek(), hier=p==="team"?SUBKEUS.team==="ploeg":p==="transfers"&&SUBKEUS.transfers!=="prijzen";
  document.querySelectorAll(".wkb").forEach(v=>{ if(v.closest(`[data-paneel="${p}"]`)==null||!hier) v.hidden=true; });
  const vak=hier&&document.querySelector(`[data-paneel="${p}"] .wkb`); if(!vak) return;
  const T=D.transferplan, later=T?.meter?.rest&&T.gw===D.gw&&PLANGW!==D.gw&&Date.now()<new Date(D.deadline_utc);
  if(later){ vak.hidden=false; vak.innerHTML=`<p class="los">Je kansen bereken ik voor GW${D.gw}. Kies bovenin GW${D.gw} om te zien wat een wijziging doet.</p>`; return; }
  if(!wkAan()){ vak.hidden=true; return; }
  const M=mtData(), m=mtKlaar(M), lijst=squadInGW(PLANGW), was=wkBasis(), nu=wkStand(lijst), rw=m&&wkReken(m,was), rn=m&&wkReken(m,nu), z=wkTekst(was,lijst,nu);
  vak.hidden=p==="transfers"&&SUBKEUS.transfers==="plan"&&!z.length&&!LEEG.length; if(vak.hidden) return;      // dan staat je kans al in het plan
  vak.innerHTML=`<div>${WKVAK.map(([k,t,goed,fijn])=>{ const d=m&&z.length?wkVerschil(rn,rw,k,goed,fijn||k==="drie"):null; return `<span><b>${m?mtPct(rn[k],fijn):"…"}${d&&d.k?`<i class="${d.k}">${d.t}</i>`:""}</b>${t.replace("GW","GW"+M.gw)}</span>`; }).join("")}</div>
    <p>${LEEG.length?`Kies nog een vervanger voor ${LEEG.map(x=>esc(x.n)).join(" en ")}. Tot dan reken ik met je oude team.`:z.length?`Je wijziging: ${z.join(". ")}.${rn?.een===null?" Wat deze chip voor de league doet, staat bij Plan.":""}`:"Je team in FPL. Wijzig iets en zie wat het doet."}</p>`;
  if(m) wkLijst(m);
}

/* ── Per speler die je kunt kopen ── */
const MAGELF={GKP:[1,1],DEF:[3,5],MID:[2,5],FWD:[1,3]};
function wkMet(lijst,uit,inn){
  const l=lijst.map(p=>p.id===uit?{...inn,slot:p.slot,cap:p.cap,vice:p.vice}:p), n=l.find(p=>p.id===inn.id), x=p=>p.gw?.[PLANGW]||0; if(!n) return null;
  // Komt hij op de bank terwijl hij beter is dan iemand in je elf, dan rekenen we alsof je hem opstelt.
  if(n.slot>11){ const tel=p=>l.filter(q=>q.slot<=11&&q.p===p).length, mag=s=>s.p===n.p||(tel(s.p)>MAGELF[s.p][0]&&tel(n.p)<MAGELF[n.p][1]), s=l.filter(q=>q.slot<=11&&mag(q)&&x(q)<x(n)).sort((a,b)=>x(a)-x(b))[0]; if(s) [s.slot,n.slot]=[n.slot,s.slot]; }
  return l;
}
let WKRONDE=0;
function wkLijst(m){
  const ronde=++WKRONDE, vakken=[...document.querySelectorAll("#kiezer .kandidaat[data-in]:not(.tepool),#liniebox .ln-kand")].filter(v=>v.offsetParent).slice(0,30); if(!vakken.length) return;
  const lijst=squadInGW(PLANGW).map(p=>({...p})), geld=mtGeld(), was=wkStand(lijst,geld), nu=wkReken(m,was), M=mtData(), rij=vakken.slice();
  const stap=()=>{ const t=performance.now(); if(ronde!==WKRONDE) return;
    while(rij.length&&performance.now()-t<24){ const v=rij.shift(), [u,i]=v.dataset.in?[+v.dataset.uit,+v.dataset.in]:(v.querySelector("[data-lnplan]")?.dataset.lnplan||"").split(":").map(Number);
      const inn=D.db.find(p=>p.id===i), uit=lijst.find(p=>p.id===u); if(!inn||!uit) continue;
      const l=wkMet(lijst.map(p=>({...p})),u,inn); if(!l) continue;
      const s=wkStand(l,geld+verkoopPrijsVan(uit)-inn.c), straf=4*(s.rij.hits-was.rij.hits), r=wkReken(m,s), d=[["win",`GW${M.gw} winnen`],["drie","top 3 halen",1]].map(([k,t,f])=>[t,wkVerschil(r,nu,k,1,f)]).filter(x=>x[1]);
      let b=v.querySelector(".wkk"); if(!b){ b=document.createElement("div"); b.className="wkk"; v.dataset.in?v.append(b):v.querySelector(".ln-voet").before(b); }
      b.innerHTML=d.map(([t,x])=>`<span>${t} <b class="${x.k}">${x.t}${x.k?"%":""}</b></span>`).join("")+(straf>0?`<span>kost ${straf} strafpunten</span>`:""); }
    if(rij.length) setTimeout(stap,0); };
  setTimeout(stap,0);
}
const _kiezBalk=toonKiezer; toonKiezer=function(...a){ _kiezBalk(...a); const M=wkAan(), m=M&&mtKlaar(mtData()); if(m) wkLijst(m); };
const _linieBalk=liniePaneel; liniePaneel=function(){ _linieBalk(); const m=wkAan()&&mtKlaar(mtData()); if(m) wkLijst(m); };
const _allesBalk=tekenAlles; tekenAlles=function(){ _allesBalk(); tekenBalk(); };
const _subBalk=tekenSub; tekenSub=function(p){ _subBalk(p); tekenBalk(); };
const _ganBalk=gaNaar; gaNaar=function(t){ _ganBalk(t); tekenBalk(); };
tekenBalk();
