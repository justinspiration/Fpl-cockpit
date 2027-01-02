/* ══ DATA: RIVALEN ═══════════════════════════════════════════════════════════
   Wat er tussen jou en plek 3 staat: hoeveel punten, hoe groot de kans is dat je iemand voorblijft (uit dezelfde
   naspelingen als de balk) en welke spelers het verschil maken. */
{ const nieuw=(sub,html)=>{ const v=document.createElement("div"); v.className="subvak"; v.dataset.sub=sub; v.hidden=SUBKEUS.research!==sub; v.innerHTML=html; document.querySelector('[data-paneel="research"]').append(v); return v; };
  nieuw("rivalen",'<div id="rvbox"></div>');
  // Terugblik en seizoensdoel gaan over cijfers, de volglijst over spelers. Op Mijn team blijft alleen je team staan.
  const kaart=id=>document.getElementById(id).closest(".card"), rij=el=>{ const g=document.createElement("div"); g.className="grid"; g.append(el); return g; };
  nieuw("terug","").append(rij(kaart("terugblikbox")),rij(kaart("doelbox")));
  nieuw("volg","").append(rij(kaart("watchbox")));
  kaart("tscore").hidden=true;
  document.querySelectorAll('[data-paneel="team"] [data-sub="ploeg"]>.grid').forEach(g=>{ if(![...g.querySelectorAll(".card")].some(k=>!k.hidden)) g.hidden=true; }); }

const RV={open:null}, rvWeken=()=>D.alle_gws.filter(g=>g>=D.gw).slice(0,6), rvVoor=r=>r.manager.split(" ")[0];
const rvZes=p=>rvWeken().reduce((a,g)=>a+(p.gw?.[g]||0),0);
const rvPloeg=r=>r.ik?squadInGW(D.gw).map(p=>D.db.find(x=>x.id===p.id)).filter(Boolean):(r.squad||[]).map(p=>D.db.find(x=>x.n===p.n&&x.t===p.t)).filter(Boolean);
const rvPlan=id=>D.transferplan?.gw===D.gw?D.transferplan.beste?.plan.slice(0,D.transferplan.horizon).find(r=>r.in_id.includes(id))?.gw:null;
const rvWeg=id=>D.transferplan?.gw===D.gw?D.transferplan.beste?.plan.slice(0,D.transferplan.horizon).find(r=>r.uit_id.includes(id))?.gw:null;
function rvSpeler(p,extra,mijn){ const g=mijn?null:rvPlan(p.id), w=mijn&&rvWeg(p.id); return `<button type="button" class="rvs" data-lvpf="${p.id}"><span class="lvf">${pfoto(p)||clubTegel(p.t)}</span><span><b>${esc(p.n)}</b><small>${[extra,g&&`in je plan voor GW${g}`,w&&`gaat eruit in GW${w}`].filter(Boolean).join(", ")||esc(clubNaam(p.t))}</small></span><strong>${kom(rvZes(p))}</strong></button>`; }
function rvDetail(r,mij,weken,kans){
  const M=rvPloeg(mij), Z=rvPloeg(r), heb=new Set(M.map(p=>p.id)), zijn=new Set(Z.map(p=>p.id)), G=rvWeken(), W=l=>G.reduce((a,g)=>a+MTR.weekwaarde(l.map(p=>({p:p.p,x:p.gw?.[g]||0}))),0)/G.length;
  const sort=l=>l.sort((a,b)=>rvZes(b)-rvZes(a)).slice(0,5), zij=sort(Z.filter(p=>!heb.has(p.id))), jij=sort(M.filter(p=>!zijn.has(p.id))), per=W(M)-W(Z), gat=r.totaal-mij.totaal, nodig=gat/weken;
  const feit=[[gat>0?"Dat moet je per week inhalen":"Voorsprong per week die je kunt missen",`${kom(Math.abs(nodig))} punten`],["Met de teams van nu verwacht ik per week",Math.abs(per)<.15?"gelijk":`${kom(Math.abs(per))} ${per>0?"voor jou":`voor ${esc(rvVoor(r))}`}`]];
  return `<div class="knd">${feit.map(([a,b])=>`<div><span>${a}</span><b>${b}</b></div>`).join("")}
    <div class="rvd"><h4>${esc(rvVoor(r))} heeft, jij niet</h4><div class="rvl">${zij.map(p=>rvSpeler(p)).join("")}</div></div><div class="rvd"><h4>Jij hebt, ${esc(rvVoor(r))} niet</h4><div class="rvl">${jij.map(p=>rvSpeler(p,"",1)).join("")}</div></div>
    <p class="plt">Rechts staan de verwachte punten van GW${G[0]} tot en met GW${G[G.length-1]}.</p></div>`;
}
const rvHier=()=>plek()==="data"&&SUBKEUS.research==="rivalen";
function tekenRivalen(){
  if(!rvHier()) return; const box=document.getElementById("rvbox"), L=(D.league?.rijen||[]).slice().sort((a,b)=>b.totaal-a.totaal), i=L.findIndex(r=>r.ik);
  if(i<0||L.length<4){ box.innerHTML='<div class="lvleeg"><b>Nog geen stand</b><p>FPL toont de league na de eerste gameweek.</p></div>'; return; }
  const mij=L[i], m=wkAan()?mtKlaar(mtData()):null, k=m&&wkReken(m,wkStand(squadInGW(PLANGW===D.gw?D.gw:PLANGW))), weken=D.alle_gws.filter(g=>g>=D.gw).length, top=i<3, ijk=top?L[3]:L[2], gat=Math.abs(ijk.totaal-mij.totaal);
  const boven=L.slice(0,i), vak=top?L.filter(r=>!r.ik):boven, tel=new Map(), heb=new Set(rvPloeg(mij).map(p=>p.id)); vak.forEach(r=>(r.squad||[]).forEach(q=>{ if(q.bank) return; const p=D.db.find(x=>x.n===q.n&&x.t===q.t); if(p) tel.set(p,(tel.get(p)||0)+1); }));
  const mis=[...tel].filter(([p,n])=>!heb.has(p.id)&&n>=Math.ceil(vak.length/3)).sort((a,b)=>b[1]*rvZes(b[0])-a[1]*rvZes(a[0])).slice(0,6);
  const rij=(r,pl)=>{ const op=RV.open===r.entry, d=r.totaal-mij.totaal, v=k?.voor?.[r.entry]; return `<button type="button" class="rvr" data-rv="${r.entry}" aria-expanded="${op}"><i>${pl}</i><span class="wie"><b>${esc(rvVoor(r))}</b><small>${d?`${Math.abs(d)} ${Math.abs(d)===1?"punt":"punten"} ${d>0?"voor":"achter"}`:"gelijk met jou"}</small></span><strong>${v==null?"…":mtPct(v)}</strong></button>${op?rvDetail(r,mij,weken,v):""}`; };
  box.innerHTML=`<section class="plheld rvh"><h2>${top?"Je voorsprong op plek 4":"Je gat naar plek 3"}</h2><div class="plgr"><b>${gat}</b><p>punten ${top?"voor":"achter"} ${esc(rvVoor(ijk))}. ${top?`Er zijn nog ${weken} gameweeks.`:`Over ${weken} gameweeks is dat ${kom(gat/weken)} per week.`}${k?.drie!=null?` Je kans op de top 3 is ${mtPct(k.drie)}.`:""}</p></div></section>
    <div class="plkol"><section class="plv rvk"><h2>Kans dat je voorblijft</h2><p class="plt">Zo vaak sta je eind mei boven deze rivaal. Tik op een naam voor het verschil in spelers.</p>${L.map((r,n)=>r.ik?`<div class="rvr ik"><i>${n+1}</i><span class="wie"><b>Jij</b><small>${mij.totaal} punten</small></span></div>`:rij(r,n+1)).join("")}</section></div>
    <div class="plkol"><section class="plv"><h2>${top?"Wat je rivalen hebben en jij niet":"Wat de teams boven je hebben"}</h2><p class="plt">Deze spelers heb jij niet. Scoren ze, dan verlies je op meerdere rivalen tegelijk.</p><div class="rvl">${mis.length?mis.map(([p,n])=>rvSpeler(p,`${n} van de ${vak.length} teams`)).join(""):"<p>Je hebt ze allemaal.</p>"}</div><p class="plt">Rechts staan de verwachte punten van de komende zes weken. Je plan kiest zelf wie je overneemt en van wie je juist afwijkt.</p></section></div>`;
}
document.addEventListener("click",e=>{ const t=e.target.closest("[data-rv]"); if(!t) return; const v=+t.dataset.rv; RV.open=RV.open===v?null:v; tekenRivalen(); document.querySelector(`[data-rv="${v}"]`)?.focus({preventScroll:true}); });
const _kansRv=tekenKansen; tekenKansen=function(){ _kansRv(); tekenRivalen(); };
const _subRv=tekenSub; tekenSub=function(p){ _subRv(p); if(p==="research") tekenRivalen(); };
const _ganRv=gaNaar; gaNaar=function(t){ _ganRv(t); tekenRivalen(); };
tekenRivalen();

/* ── Dichte kaarten: je opent wat je wilt weten ── */
const VOUWOPEN=new Set(["Wat er aankomt","Punten per gameweek","Nieuws"]), SMAL=matchMedia("(max-width:899px)");
const VOUWEN=[['[data-sub="inzicht"] .ins',"h4"],['[data-sub="inzicht"] .grid:not(:first-child)>.card,[data-sub="inzicht"] .card~.card',"h2"],["#teamkaart .speellijst","h3",1],[".pfblok","h4"]];
function vouw(v,h){
  const t=h.cloneNode(true); t.querySelectorAll(".tagje,.tag,.pfseiz,button,svg").forEach(x=>x.remove()); const naam=t.textContent.trim().replace(/^Nieuws over.*/,"Nieuws"); v.dataset.vouw="1"; h.tabIndex=0; h.setAttribute("role","button");
  const zet=()=>{ const o=VOUWOPEN.has(naam); v.classList.toggle("dicht",!o); h.setAttribute("aria-expanded",o); }, wissel=()=>{ VOUWOPEN.has(naam)?VOUWOPEN.delete(naam):VOUWOPEN.add(naam); zet(); };
  h.addEventListener("click",e=>{ if(!e.target.closest("button,a")) wissel(); }); h.addEventListener("keydown",e=>{ if(e.target===h&&(e.key==="Enter"||e.key===" ")){ e.preventDefault(); wissel(); } }); zet();
}
const vouwAlles=()=>{
  // Op de spelerpagina staat het programma vooraan: dat heb je voor een keuze het eerst nodig.
  document.querySelectorAll(".pfblok:not([data-vouw])").forEach(v=>{ const k=v.querySelector(":scope>h4")?.textContent.trim()||"", eerst=v.parentElement.querySelector(":scope>.pfblok");
    if(/^Wat er aankomt/.test(k)){ v.classList.add("pfvoor"); if(eerst!==v) eerst.before(v); }
    else if(/^Punten per gameweek/.test(k)){ v.classList.add("pfvoor"); const na=v.parentElement.querySelector(":scope>.pfvoor"); na!==v?na.after(v):eerst!==v&&eerst.before(v); } });
  VOUWEN.forEach(([sel,kop,smal])=>{ if(smal&&!SMAL.matches) return; document.querySelectorAll(sel).forEach(v=>{ const h=v.querySelector(":scope>"+kop); if(h&&!v.dataset.vouw) vouw(v,h); }); }); };

/* ── Eén schrijfwijze: 6,2 in plaats van 6.2, en woorden in plaats van afkortingen ── */
const KOMMA=/(^|[^\d.,:/])(\d+)\.(\d{1,2})(?![\d.])/g, WOORD=[[/\bxP\b/g,"punten"],[/\bptn\b/g,"punten"],[/\bGWs\b/g,"gameweeks"],[/captainkeuze/g,"aanvoerder"],[/^Floor$/g,"Bodem"],[/^Ceil$/g,"Plafond"],[/^Gem FDR$/g,"Zwaarte"],[/\(FDR, lager/g,"(zwaarte, lager"],[/\(FPL-FDR\)/g,"volgens FPL"],[/ \(price_change_percent\)/g,""],[/transfers_in_event/g,"transfers erin"],[/transfers_out_event/g,"transfers eruit"]];
function nlTekst(n){ const v=n.nodeValue; let w=v; if(/\d\.\d/.test(w)) w=w.replace(KOMMA,"$1$2,$3"); if(/xP|ptn|GWs|captaink|Floor|Ceil|FDR|_event|_percent/.test(w)) for(const [a,b] of WOORD) w=w.replace(a,b); if(w!==v) n.nodeValue=w; }
function nlAlles(el){ if(el.nodeType===3) return nlTekst(el); if(el.nodeType!==1||/^(SCRIPT|STYLE|TEXTAREA|CODE)$/.test(el.tagName)) return; const w=document.createTreeWalker(el,4); while(w.nextNode()) if(!/^(SCRIPT|STYLE|TEXTAREA|CODE)$/.test(w.currentNode.parentNode.tagName)) nlTekst(w.currentNode); }
new MutationObserver(l=>{ let nieuw=false; for(const m of l) for(const n of m.addedNodes){ nlAlles(n); nieuw||=n.nodeType===1; } if(nieuw) vouwAlles(); }).observe(document.body,{childList:true,subtree:true});
nlAlles(document.body); vouwAlles();

/* ── Brede tabellen op de telefoon: eerst wat past, de andere kolommen na een tik ── */
["db","prijzen"].forEach(id=>{
  const t=document.getElementById(id), vak=t?.closest(".card"), voor=t?.closest(".scroll")||t; if(!vak) return;
  const b=document.createElement("button"); b.type="button"; b.className="kolkn"; vak.classList.add("kort");
  const zet=()=>{ const k=vak.classList.contains("kort"); b.textContent=k?"Toon alle kolommen":"Toon minder kolommen"; b.setAttribute("aria-expanded",!k); }; zet();
  b.onclick=()=>{ vak.classList.toggle("kort"); zet(); }; voor.before(b); });
