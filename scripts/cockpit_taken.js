/* ══ NOG TE DOEN IN FPL ══════════════════════════════════════════════════════
   Bovenaan Mijn team: wat er in de FPL-app nog anders staat dan in het plan (taken() in cockpit_reken.mjs).
   FPL laat je team van vóór de deadline niet zien, dus wat je gedaan hebt vink je zelf af. */
const TKKEY="fplcockpit_taken_v1";
const tkLees=()=>{ try{ const x=JSON.parse(localStorage.getItem(TKKEY)||"{}"); return x.gw===D.gw?x.af||[]:[]; }catch(e){ return []; } };
const tkSleutel=t=>[t.soort,t.chip,t.uit,t.in,t.naar,t.rij].flat().filter(Boolean).join("-");
{ const v=document.createElement("section"); v.className="tkn"; v.id="tkbox"; v.hidden=true; document.querySelector('[data-paneel="team"] .wkb').after(v); }

function tkRijen(){
  const T=plVan(); if(!T||Date.now()>=new Date(D.deadline_utc)||D.squad.length!==15) return null;
  const l=herordenBank(D.squad.map(p=>({...p}))).sort((a,b)=>a.slot-b.slot), xp=i=>plSp(i)?.gw?.[T.gw]||0;
  const nu={elf:l.filter(p=>p.slot<=11).map(p=>p.id),bank:l.filter(p=>p.slot>11).map(p=>p.id),cap:l.find(p=>p.cap)?.id,vice:l.find(p=>p.vice)?.id};
  const r=T.beste.plan[0], k=i=>plSp(i)?.p==="GKP"?0:1;      // de reservekeeper staat in FPL altijd vooraan
  return CR.taken(nu,{...r,bank_ids:r.bank_ids.slice().sort((a,b)=>k(a)-k(b))},xp).map(t=>t.soort==="transfer"&&T.verschil_vs_wachten>=.05?{...t,punten:T.verschil_vs_wachten,weken:T.horizon}:t);
}
function tkTekst(t){
  const n=ids=>ids.map(i=>esc(plSp(i)?.n||"")).join(ids.length>2?", ":" en ");
  return {transfer:()=>[`${n(t.uit)} eruit, ${n(t.in)} erin`,"Transfer"],chip:()=>[`Speel je ${PLCHIP[t.chip]}`,"Chip"],
    basis:()=>[`${n(t.in)} in de basis, ${n(t.uit)} op de bank`,"Opstelling"],band:()=>[`${n([t.naar])} aanvoerder in plaats van ${n([t.van])}`,"Aanvoerder"],
    reserve:()=>[`${n([t.naar])} reserve-aanvoerder`,"Reserve"],bank:()=>[n(t.rij),"Volgorde op de bank"]}[t.soort]();
}
function tekenTaken(){
  const box=document.getElementById("tkbox"); if(!box) return;
  const R=plek()==="team"&&SUBKEUS.team==="ploeg"?tkRijen():null; box.hidden=!R; if(!R) return;
  const af=tkLees(), open=R.filter(t=>!af.includes(tkSleutel(t))), vers=(D.starters||{}).nieuwsronde?.gw===D.gw, dag=f=>new Intl.DateTimeFormat("nl-NL",{...f,timeZone:"Europe/Amsterdam"}).format(new Date(D.deadline_utc));
  const wanneer=`${dag({weekday:"long"})} ${dag({hour:"2-digit",minute:"2-digit"})}`;
  const dub=(plVan().kompas?.weken||[]).filter(w=>w.dubbel.length);
  box.classList.toggle("klaar",!open.length);
  box.innerHTML=`<h2>${open.length?"Nog te doen in FPL":`${ik("vink",20)}Je team staat klaar voor GW${D.gw}`}</h2>
    <p>${open.length?`De deadline is ${wanneer}. ${vers?"Het teamnieuws is verwerkt.":"Wacht op het teamnieuws van die dag, want dit kan nog veranderen."}`:vers?"Het teamnieuws is verwerkt.":`Kijk ${dag({weekday:"long"})} nog even, na het teamnieuws.`}</p>
    ${dub.map(w=>`<p class="kwn">${ik("vink",18)}<span><b>GW${w.gw} is bevestigd als dubbele gameweek.</b> Bij Transfers zie je in het Chipkompas wat dat voor je chips betekent.</span></p>`).join("")}
    ${R.length?(open.length?x=>x:x=>`<details><summary>Wat je gedaan hebt</summary>${x}</details>`)(`<div class="tkl">${R.map(t=>{ const k=tkSleutel(t), [wat,soort]=tkTekst(t), p=t.punten; return `<label class="tkr"><input type="checkbox" data-tk="${k}"${af.includes(k)?" checked":""}><i></i><span><small>${soort}</small><b>${wat}</b></span>${p==null?"":p>=.05?`<strong>+${kom(p)}<small>${t.weken?`in ${t.weken} weken`:"punten"}</small></strong>`:`<strong class="nul">gelijk</strong>`}</label>`; }).join("")}</div>`):""}
    ${open.length?`<p class="tkv">Vink af wat je gedaan hebt. FPL laat wijzigingen pas na de deadline zien.</p>`:""}`;
}
document.addEventListener("change",e=>{ const k=e.target.dataset?.tk; if(!k) return;
  const af=new Set(tkLees()); e.target.checked?af.add(k):af.delete(k);
  try{ localStorage.setItem(TKKEY,JSON.stringify({gw:D.gw,af:[...af]})); }catch(x){}
  tekenTaken(); document.querySelector(`[data-tk="${k}"]`)?.focus({preventScroll:true}); });
const _allesTk=tekenAlles; tekenAlles=function(){ _allesTk(); tekenTaken(); };
const _subTk=tekenSub; tekenSub=function(p){ _subTk(p); tekenTaken(); };
const _ganTk=gaNaar; gaNaar=function(t){ _ganTk(t); tekenTaken(); };
tekenTaken();
