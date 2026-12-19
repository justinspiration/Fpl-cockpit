import {config} from "./arena_stemmen.mjs";

let timer,zichtbaar,laatste,bezig;
async function ophalen(){
  const {url,sleutel}=await config();
  const r=await fetch(url+"/functions/v1/arena-live",{headers:{apikey:sleutel},
    credentials:"omit",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(22000)});
  if(!r.ok)throw Error("Geen live gegevens");
  const x=await r.json();
  if(!Number.isInteger(x.gw)||!Number.isFinite(Date.parse(x.tijd))||!Array.isArray(x.rijen)||
    !x.rijen.every(m=>/^\d+$/.test(m.entry)&&[m.punten,m.speelt,m.teGaan,m.hits].every(Number.isInteger)))
    throw Error("Onvolledige stand");
  return x;
}

export function kaart(x,arena,foto,naam,ik,oud=false){
  if(!x?.rijen.length){
    const start=Date.parse(x?.start);
    const tijd=Number.isFinite(start)?new Date(start).toLocaleString("nl-NL",{weekday:"long",hour:"2-digit",minute:"2-digit",timeZone:"Europe/Amsterdam"}):"";
    return `<section class="al-blok"><h3>${oud?"Live stand tijdelijk niet beschikbaar":"Geen live wedstrijden"}</h3><p>${oud?"We proberen het over een minuut opnieuw.":tijd?"Eerste aftrap "+tijd+" NL. De stand verschijnt automatisch.":"De stand verschijnt zodra de volgende speelronde begint."}</p></section>`;
  }
  const tijd=new Date(x.tijd).toLocaleTimeString("nl-NL",{hour:"2-digit",minute:"2-digit",timeZone:"Europe/Amsterdam"});
  const scores=new Map(x.rijen.map(m=>[m.entry,m.punten]));
  const paren=arena.volgende?.gw===x.gw?arena.volgende.paren:arena.duels?.[x.gw];
  const duels=(paren||[]).filter(d=>scores.has(d.a)&&scores.has(d.b));
  const getal=n=>String(n).replace("-","−");
  const kant=e=>`<span>${foto(e)}${naam(e)}</span>`;
  const stand=x.rijen.map(m=>{
    const plek=1+x.rijen.findIndex(r=>r.punten===m.punten);
    return `<li class="${ik===m.entry?"al-ik":""}"><small>${plek}</small>${kant(m.entry)}
      <small>${m.speelt}</small><small>${m.teGaan}</small><b>${getal(m.punten)}</b></li>`;
  }).join("");
  return `<section class="al-blok ix" aria-label="Voorlopige weekstand">
    <header><h3>GW${x.gw} <span>${oud?"Verouderd":x.actief?"Live":"Tussenstand"}</span></h3><small>FPL · ${tijd} NL</small></header>
    ${duels.length?`<div class="al-duels">${duels.map(({a,b})=>`<div class="${[a,b].includes(ik)?"al-ik":""}">
      ${kant(a)}<strong>${getal(scores.get(a))} : ${getal(scores.get(b))}</strong>${kant(b)}</div>`).join("")}</div>`:""}
    <details open><summary>Weekstand</summary>
      <ol><li><small>#</small><span>Manager</span><small>Nu</small><small>Straks</small><small>Pt</small></li>${stand}</ol>
      <p>Nu en straks tellen opgestelde spelers met een lopend of komend duel. Bij een dubbele speelronde kan een speler in beide kolommen staan.</p>
    </details>
    <p>${oud?"Verversen mislukt. Laatste bekende stand.":"Voorlopig, inclusief aanvoerder en minpunten. Bonus en wissels kunnen nog veranderen."}</p></section>`;
}

export function koppelLive(el,arena,foto,naam,ik){
  clearTimeout(timer);
  if(zichtbaar)document.removeEventListener("visibilitychange",zichtbaar);
  let loopt=false;
  function toon(oud){
    const open=el.querySelector("details")?.open;
    const focus=el.contains(document.activeElement);
    const html=kaart(laatste,arena,foto,naam,ik,oud);
    el.innerHTML=html;
    const d=el.querySelector("details");
    if(d&&open!==undefined)d.open=open;
    if(focus)d?.querySelector("summary")?.focus({preventScroll:true});
  }
  async function ververs(){
    clearTimeout(timer);
    if(!el.isConnected||document.hidden||loopt)return;
    loopt=true;
    let wacht=60000;
    try{
      bezig??=ophalen().finally(()=>{bezig=null;});
      laatste=await bezig;
      if(!el.isConnected)return;
      toon(Date.now()-Date.parse(laatste.tijd)>180000);
      if(!laatste.actief)wacht=Math.min(300000,Math.max(60000,(Date.parse(laatste.start)||Infinity)-Date.now()));
    }catch{
      if(el.isConnected)toon(true);
    }finally{
      loopt=false;
      if(el.isConnected&&!document.hidden)timer=setTimeout(ververs,wacht);
    }
  }
  zichtbaar=()=>{if(document.hidden)clearTimeout(timer);else ververs();};
  document.addEventListener("visibilitychange",zichtbaar);
  if(laatste)toon(Date.now()-Date.parse(laatste.tijd)>180000);
  ververs();
}
