// De losse pagina gebruikt de bestaande archiefwaarden en managerfoto's.
export function wand(cs,{esc,naam,foto,avatar,eenheid,ik}){
  const kaart=(c,i)=>{
    const k=c.sleutel, pech=["bank","nullen"].includes(k), profiel=["club","waarde","meeloper"].includes(k);
    const omgekeerd=pech||k==="club"||k==="bandfout";
    const houder=omgekeerd?c.verliezer:c.winnaar;
    const rijen=Object.entries(c.alles||{}).filter(([,a])=>Number.isFinite(a.waarde))
      .sort(([,a],[,b])=>(c.hoog_is_goed?-1:1)*(a.waarde-b.waarde));
    const groep=houder?.entries?.map(String)||rijen.map(([e])=>e);
    const namen=groep.length>3?groep.length+" managers":groep.map(naam).join(" & ");
    const waarde=a=>a==null?"—":k==="gok"?(a.speler?.pt!=null?a.speler.pt+" pt":"—"):eenheid[k]?.(a.waarde)??"—";
    const kant=groep.map(e=>c.alles[e]);
    const cijfers=[...new Set(kant.map(waarde))].join(" / ");
    const fotos=groep.length>3?`<span class="pw-groep">${groep.map(e=>avatar(e)).join("")}</span>`:
      `<span class="pw-fotos">${groep.map(e=>foto({e},true)).join("")}</span>`;
    const tegel=`<span class="pw-poster ${pech?"pech":profiel?"profiel":""}"><b class="${c.titel.length>12?"lang":""}">${esc(c.titel)}</b>
      ${fotos}<span class="pw-info">${esc(c.gelijk?"Iedereen gelijk":namen||"Geen uitslag")}<strong>${esc(cijfers)}</strong></span></span>`;
    return `<button data-prijs="${i}" aria-haspopup="dialog">${tegel}</button>
      <template data-prijsdetail="${i}">${tegel}<p>${esc(c.uitleg||"")}</p>
      ${houder?.detail&&groep.length===1?`<p>${esc(houder.detail)}</p>`:""}
      ${c.verliezer&&c.winnaar?`<p class="pw-tegen">${omgekeerd?"Beste":"Laatste"} · ${(omgekeerd?c.winnaar:c.verliezer).entries.map(naam).map(esc).join(", ")} · ${esc(waarde(c.alles[(omgekeerd?c.winnaar:c.verliezer).entries[0]]))}</p>`:""}
      <h3>Hele stand</h3>${rijen.map(([e,a])=>`<div class="pw-rij ${e===ik?"eigen":""}">${1+rijen.findIndex(([,x])=>x.waarde===a.waarde)} ${avatar(e)}<span>${esc(naam(e))}<small>${esc(a.detail||"")}</small></span><b>${esc(waarde(a))}</b></div>`).join("")}</template>`;
  };
  return `<div class="pw-wand" role="tabpanel">${cs.map(kaart).join("")||"Geen prijzen voor deze gameweek."}</div>
    <dialog class="pw-sheet" aria-label="Awarddetails"><header><button data-richting="-1" aria-label="Vorige prijs">‹</button><span aria-live="polite"></span><button data-richting="1" aria-label="Volgende prijs">›</button><button data-dicht aria-label="Sluiten">×</button></header><div class="pw-inhoud"></div></dialog>`;
}
export function verbind(k){
  const ven=k.querySelector(".pw-sheet");
  if(!ven)return;
  const items=k.querySelectorAll("[data-prijsdetail]");
  let nr=0,start;
  const toon=i=>{
    nr=(i+items.length)%items.length;
    ven.querySelector(".pw-inhoud").replaceChildren(items[nr].content.cloneNode(true));
    ven.querySelector("header span").textContent=`${nr+1} / ${items.length}`;
    ven.scrollTop=0;
  };
  k.querySelectorAll("[data-prijs]").forEach(b=>b.onclick=()=>{toon(+b.dataset.prijs);ven.showModal();});
  ven.querySelector("[data-dicht]").onclick=()=>ven.close();
  ven.querySelectorAll("[data-richting]").forEach(b=>b.onclick=()=>toon(nr+ +b.dataset.richting));
  ven.onkeydown=e=>{if(e.key==="ArrowLeft")toon(nr-1);if(e.key==="ArrowRight")toon(nr+1);};
  ven.ontouchstart=e=>start=e.touches[0];
  ven.ontouchend=e=>{
    if(!start)return;
    const p=e.changedTouches[0], dx=start.clientX-p.clientX;
    if(Math.abs(dx)>Math.max(50,1.5*Math.abs(start.clientY-p.clientY)))toon(nr+Math.sign(dx));
    start=null;
  };
}

export function houders(weken,titels){
  const gws=Object.keys(weken).map(Number).filter(g=>!weken[g].voorlopig).sort((a,b)=>a-b);
  const prijzen=Object.entries(titels).flatMap(([k,namen])=>namen.map((titel,pech)=>{
    const per=new Map();
    for(const g of gws){
      const c=weken[g].categorieen.find(c=>c.sleutel===k);
      if(!c||c.gelijk)continue;
      const ids=c[pech?"verliezer":"winnaar"]?.entries||[];
      for(const id of ids){
        const e=String(id), r=per.get(e)||{e,som:0,weken:[]};
        r.som+=1/ids.length;
        r.weken.push(g);
        per.set(e,r);
      }
    }
    const rang=[...per.values()].sort((a,b)=>Math.abs(a.som-b.som)>1e-8?b.som-a.som:b.weken.at(-1)-a.weken.at(-1));
    const top=rang.filter(a=>Math.abs(a.som-rang[0].som)<1e-8&&a.weken.at(-1)===rang[0].weken.at(-1));
    return {k,titel,pech,rang,top};
  }));
  return {prijzen,gws};
}
const tel=n=>{
  const x=Math.round(n*2)/2;
  return (x===0?"<½":x%1?(Math.floor(x)||"")+"½":String(x))+"×";
};
function beker(k,i,icoon){
  const vorm=["M9 8H55Q54 40 32 43Q10 40 9 8","M22 4H42L48 39L32 46L16 39Z","M32 2L58 23L32 46L6 23Z",
    "M32 2L40 16L57 19L45 31L47 46L32 39L17 46L19 31L7 19L24 16Z","M10 6H54V32L32 46L10 32Z",
    "M32 2A22 22 0 1 1 31.9 2","M5 10L32 3L59 10L45 38L32 46L19 38Z","M7 17H57Q52 42 32 43Q12 42 7 17",
    "M32 3L51 10L54 30L41 44H23L10 30L13 10Z","M6 4L21 15L32 2L43 15L58 4L50 40H14Z",
    "M32 2L42 15L58 6L46 37L32 46L18 37L6 6L22 15Z","M13 11L24 3H40L51 11V33L41 44H23L13 33Z"];
  return `<span class="tk-zilver"><svg viewBox="0 0 64 66" aria-hidden="true">
    <defs><linearGradient id="zilver${i}"><stop stop-color="#887e9b"/><stop offset=".35" stop-color="#fff"/><stop offset=".62" stop-color="#aaa1ba"/><stop offset=".88" stop-color="#e7e6fa"/><stop offset="1" stop-color="#837895"/></linearGradient></defs>
    <g fill="url(#zilver${i})"><path d="M28 34H36V50L46 55H18L28 50Z"/><path d="${vorm[i%12]}"/></g>
    <path d="M16 56H48L51 62H13Z" fill="#b9accc"/><path d="M13 63H51" stroke="white"/></svg>${icoon(k)}</span>`;
}
let galerij=false;
export function kast({weken,titels,es,ik,naam,esc,avatar,icoon}){
  const {prijzen,gws}=houders(weken,titels);
  const bezit=(e,pech)=>prijzen.filter(p=>p.pech===pech&&p.top.some(t=>t.e===e));
  const bord=es.map(e=>({e,w:bezit(e,0),v:bezit(e,1)})).sort((a,b)=>b.w.length-a.w.length||a.v.length-b.v.length);
  const rij=(p,i)=>`<button data-beker="${i}" class="tk-vak ${p.pech?"pech":""} ${p.top.some(t=>t.e===ik)?"eigen":""}">
      ${beker(p.k,i,icoon)}<b>${esc(p.titel)}</b><span>${p.top.length?`${p.top.length===1?avatar(p.top[0].e):""}${p.top.length===1?esc(naam(p.top[0].e)):p.top.length+" houders"} <strong>${esc(tel(p.top[0].som))}</strong>`:"Nog niet uitgereikt"}</span></button>`;
  const plank=l=>l.map(p=>`<button class="tk-mini ${p.pech?"pech":""}" data-beker="${prijzen.indexOf(p)}">${icoon(p.k)}${esc(p.titel)}</button>`).join("");
  const geen=bord.filter(r=>!r.w.length&&!r.v.length);
  const leiders=bord.filter(r=>r.w.length===bord[0]?.w.length);
  const kop=leiders.length===1?`${esc(naam(leiders[0].e))} heeft ${leiders[0].w.length} van de ${Object.keys(titels).length} trofeeën.`:leiders.length?`${leiders.length} managers delen de leiding met ${leiders[0].w.length} trofeeën.`:"";
  return `<section class="tk-kast aw-show" id="arkast"><h3>Trofeeënkast</h3>
    ${gws.length?`<p>Na GW${gws.at(-1)} · ${kop} ${ik?`Jij hebt er ${bezit(ik,0).length}.`:""}</p>`:"Nog geen definitieve gameweek."}
    <div class="tv-kies">${["Vitrine","Eregalerij"].map((t,i)=>`<button data-vitrine="${i}" aria-pressed="${galerij===!!i}">${t}</button>`).join("")}</div>
    <div data-vakken ${galerij?"hidden":""}>
      ${[0,1].map(n=>`${n?"<h3>Schandkast</h3>":""}<div class="tk-vakken">${prijzen.map((p,i)=>p.pech===n?rij(p,i):"").join("")}</div>`).join("")}
    </div>
    <div data-planken ${galerij?"":"hidden"}>${bord.filter(r=>r.w.length||r.v.length).map(r=>`<div class="tk-plank">${avatar(r.e)}<b>${esc(naam(r.e))}</b><div>${plank(r.w)}${plank(r.v)}</div></div>`).join("")}
    ${geen.length?"Nog geen trofee · "+geen.map(r=>esc(naam(r.e))).join(", "):""}</div>
    <dialog class="pw-sheet tk-detail"><header><button data-dicht aria-label="Sluiten">×</button></header><div></div></dialog>
    ${prijzen.map((p,i)=>`<template data-bekerdetail="${i}"><h3>${esc(p.titel)}</h3>
      <p>Gedeeld telt naar rato. Bij gelijke scores telt de recentste prijs. Aantallen zijn afgerond op halve prijzen.</p>
      ${p.rang.map(r=>`<div class="pw-rij"><span>${p.top.includes(r)?"★":""}</span>${avatar(r.e)}<span>${esc(naam(r.e))}<small>GW ${r.weken.join(", ")}</small></span><b>${esc(tel(r.som))}</b></div>`).join("")||"Nog niet uitgereikt"}</template>`).join("")}
  </section>`;
}
export function kastBind(k){
  const kast=k.querySelector(".tk-kast");
  if(!kast)return;
  kast.querySelectorAll("[data-vitrine]").forEach(b=>b.onclick=()=>{
    galerij=b.dataset.vitrine==="1";
    kast.querySelector("[data-vakken]").hidden=galerij;
    kast.querySelector("[data-planken]").hidden=!galerij;
    kast.querySelectorAll("[data-vitrine]").forEach(n=>n.setAttribute("aria-pressed",n===b));
  });
  const d=kast.querySelector("dialog");
  d.querySelector("button").onclick=()=>d.close();
  kast.querySelectorAll("[data-beker]").forEach(b=>b.onclick=()=>{
    d.querySelector("div").replaceChildren(kast.querySelector(`[data-bekerdetail="${b.dataset.beker}"]`).content.cloneNode(true));
    d.showModal();d.scrollTop=0;
  });
}
