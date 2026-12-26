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

export function kaart(x,arena,foto,naam,ik,oud=false,keuze=null){
  if(!x?.rijen.length){
    const start=Date.parse(x?.start);
    const tijd=Number.isFinite(start)?new Date(start).toLocaleString("nl-NL",{weekday:"long",hour:"2-digit",minute:"2-digit",timeZone:"Europe/Amsterdam"}):"";
    return `<section class="al-blok"><h3>${oud?"Live stand tijdelijk niet beschikbaar":"Geen live wedstrijden"}</h3><p>${oud?"We proberen het over een minuut opnieuw.":tijd?"Eerste aftrap "+tijd+" NL. De stand verschijnt automatisch.":"De stand verschijnt zodra de volgende speelronde begint."}</p></section>`;
  }
  const tijd=new Date(x.tijd).toLocaleTimeString("nl-NL",{hour:"2-digit",minute:"2-digit",timeZone:"Europe/Amsterdam"});
  const aftrap=Date.parse(x.start);
  const binnen24=aftrap-Date.parse(x.tijd)<86400000;
  const straks=!oud&&!x.actief&&aftrap>Date.parse(x.tijd)?new Date(aftrap).toLocaleString("nl-NL",{weekday:binnen24?undefined:"short",hour:"2-digit",minute:"2-digit",timeZone:"Europe/Amsterdam"}):"";
  const scores=new Map(x.rijen.map(m=>[m.entry,m.punten]));
  const paren=arena.volgende?.gw===x.gw?arena.volgende.paren:arena.duels?.[x.gw];
  const duels=(paren||[]).filter(d=>scores.has(d.a)&&scores.has(d.b));
  const getal=n=>String(n).replace("-","−");
  const kant=e=>`<span>${foto(e)}${naam(e)}</span>`;
  const stats=new Map(x.rijen.map(m=>[m.entry,m]));
  const duel=duels.find(d=>d.a===keuze)||duels.find(d=>[d.a,d.b].includes(ik))||duels[0];
  const stand=x.rijen.map(m=>{
    const plek=1+x.rijen.findIndex(r=>r.punten===m.punten);
    return `<li class="${ik===m.entry?"al-ik":""}"><small>${plek}</small>${kant(m.entry)}
      <small>${m.speelt}</small><small>${m.teGaan}</small><b>${getal(m.punten)}</b></li>`;
  }).join("");
  const bord=({a,b})=>{
    const l=stats.get(a), r=stats.get(b);
    const regel=(titel,key)=>`<div><b>${l[key]}</b><span>${titel}</span><b>${r[key]}</b></div>`;
    return `<div class="al-poster">
      <div class="al-veld">
        <img src="img/vs/${a}-r.webp" alt="" onerror="this.hidden=true">
        <img src="img/vs/${b}-l.webp" alt="" onerror="this.hidden=true">
        <div class="al-score" style="--tekens:${getal(l.punten).length+getal(r.punten).length}" role="status" aria-atomic="true">
          <span class="sr">${naam(a)} tegen ${naam(b)} </span>
          <strong>${getal(l.punten)}</strong><i>:</i><strong>${getal(r.punten)}</strong>
        </div>
        <div class="al-namen"><b>${naam(a)}</b><b>${naam(b)}</b></div>
      </div>
      <div class="al-cijfers">${regel("In actie","speelt")}${regel("Nog te spelen","teGaan")}${l.hits||r.hits?regel("Minpunten","hits"):""}${straks?`<small>Volgende aftrap ${straks} NL</small>`:""}</div>
      <button type="button" class="al-teams" data-nx="duel:${a},${b}">Bekijk de teams</button>
    </div>`;
  };
  return `<section class="al-blok ix" aria-label="Voorlopige weekstand">
    <header><h3>GW${x.gw} <span class="${oud?"oud":x.actief?"nu":""}">${oud?"Verouderd":x.actief?"Live":"Tussenstand"}</span></h3><small>FPL · ${tijd} NL</small></header>
    ${oud?"<p>Verversen mislukt. Laatste bekende stand.</p>":""}
    <div class="al-indeling">
    ${duel?`<div>${bord(duel)}
      <div class="al-duels" role="group" aria-label="Kies een duel">${duels.map(({a,b})=>`<button type="button" aria-pressed="${duel.a===a}" data-duel="${a}">
      ${kant(a)}<strong>${getal(scores.get(a))} : ${getal(scores.get(b))}</strong>${kant(b)}</button>`).join("")}</div></div>`:""}
    <details open><summary>Weekstand</summary>
      <ol><li><small>#</small><span>Manager</span><small>Nu</small><small>Straks</small><small>Pt</small></li>${stand}</ol>
      <p>Nu en straks tellen opgestelde spelers met een lopend of komend duel. Bij een dubbele speelronde kan een speler in beide kolommen staan.</p>
    </details></div>
    <p>Voorlopige FPL-punten inclusief aanvoerder, automatische wissels en minpunten. De bonus kan nog veranderen.</p></section>`;
}

export function koppelLive(el,arena,foto,naam,ik){
  clearTimeout(timer);
  if(zichtbaar)document.removeEventListener("visibilitychange",zichtbaar);
  let loopt=false,keuze=null,ronde,verouderd=false;
  el.onclick=e=>{
    const b=e.target.closest("[data-duel]");
    if(!b||b.getAttribute("aria-pressed")==="true")return;
    keuze=b.dataset.duel;
    toon(verouderd);
    el.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
    el.querySelector(".al-poster")?.animate?.(
      [{opacity:.65},{opacity:1}],{duration:matchMedia("(prefers-reduced-motion: reduce)").matches?0:170});
  };
  function toon(oud){
    const open=el.querySelector("details")?.open;
    verouderd=oud;
    if(ronde!==laatste?.gw){ronde=laatste?.gw;keuze=null;}
    const focus=el.contains(document.activeElement)?document.activeElement:null;
    const html=kaart(laatste,arena,foto,naam,ik,oud,keuze);
    el.innerHTML=html;
    const d=el.querySelector("details");
    if(d&&open!==undefined)d.open=open;
    if(focus){
      const doel=focus.dataset.duel?el.querySelector('[aria-pressed="true"]'):d?.querySelector("summary");
      doel?.focus({preventScroll:true});
    }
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
