// De losse pagina gebruikt de bestaande archiefwaarden en managerfoto's.
export function overzicht(cats,groepen,opt){
  const koppen=new Map(),cs=[];
  for(const [titel,keys] of groepen){
    const lijst=keys.map(k=>cats.find(c=>c.sleutel===k)).filter(Boolean);
    if(lijst.length)koppen.set(cs.length,titel);
    cs.push(...lijst);
  }
  return wand(cs,{...opt,koppen});
}
export function wand(cs,{esc,naam,foto,avatar,eenheid,ik,koppen,gw}){
  const kaart=(c,i)=>{
    const k=c.sleutel, pech=["bank","nullen"].includes(k), profiel=["club","waarde","meeloper"].includes(k);
    const omgekeerd=pech||k==="club"||k==="bandfout";
    const houder=omgekeerd?c.verliezer:c.winnaar;
    const rijen=Object.entries(c.alles||{}).filter(([,a])=>Number.isFinite(a.waarde))
      .sort(([,a],[,b])=>(c.hoog_is_goed?-1:1)*(a.waarde-b.waarde));
    const groep=koppen&&c.gelijk?rijen.map(([e])=>e):houder?.entries?.map(String)||rijen.map(([e])=>e);
    const gelijk=koppen?(groep.length>1?groep.length+" managers gelijk":groep.length===1?naam(groep[0])+" (enige deelnemer)":"Geen uitslag"):"Iedereen gelijk";
    const namen=groep.length>3?groep.length+" managers":groep.map(naam).join(" & ");
    const waarde=a=>!Number.isFinite(a?.waarde)?"—":k==="gok"?(a.speler?.pt!=null?a.speler.pt+" pt":"—"):eenheid[k]?.(a.waarde)??"—";
    const kant=groep.map(e=>c.alles[e]);
    const cijfers=[...new Set(kant.map(waarde))].join(" / ");
    const fotos=groep.length>3?`<span class="pw-groep">${groep.map(e=>avatar(e)).join("")}</span>`:
      `<span class="pw-fotos">${groep.map(e=>foto({e},true)).join("")}</span>`;
    const tegel=`<span class="pw-poster ${pech?"pech":profiel?"profiel":""}"><b class="${c.titel.length>12?"lang":""}">${esc(c.titel)}</b>
      ${fotos}<span class="pw-info">${esc(c.gelijk?gelijk:namen||"Geen uitslag")}<strong>${esc(cijfers)}</strong></span></span>`;
    let knop=tegel,kop="";
    if(koppen){
      if(koppen.has(i))kop=`<h4>${esc(koppen.get(i))}</h4>`;
      const regel=(ids,label="")=>{
        const r=ids.map(e=>c.alles?.[e]),waarden=[...new Set(r.map(waarde))];
        const spelers=[...new Set(r.map(a=>a?.speler?.n).filter(Boolean))];
        const speler=["aanvoerder","gok"].includes(k)&&spelers.length===1&&r.every(a=>a?.speler?.n)?" · "+spelers[0]:"";
        const wie=c.gelijk?gelijk:ids.length>3?ids.length+" managers":ids.map(naam).join(" & ");
        return `<span class="os-rij">${ids.length===1?avatar(ids[0]):""}<span>${esc(label+(wie||"Geen uitslag")+speler)}</span><strong>${esc(waarden.join(" / ")||"—")}</strong></span>`;
      };
      const laatste=k==="aanvoerder"&&!c.gelijk&&c.verliezer?.entries;
      knop=`<b>${esc(c.titel)}</b>${regel(groep)}${laatste?.length?regel(laatste.map(String),"Laatste · "):""}`;
    }
    return `${kop}<button data-prijs="${i}" aria-haspopup="dialog">${knop}</button>
      <template data-prijsdetail="${i}">${tegel}<p>${esc(c.uitleg||"")}</p>
      ${houder?.detail&&groep.length===1?`<p>${esc(houder.detail)}</p>`:""}
      ${c.verliezer&&c.winnaar?`<p class="pw-tegen">${omgekeerd?"Beste":"Laatste"} · ${(omgekeerd?c.winnaar:c.verliezer).entries.map(naam).map(esc).join(", ")} · ${esc(waarde(c.alles[(omgekeerd?c.winnaar:c.verliezer).entries[0]]))}</p>`:""}
      <h3>Hele stand</h3>${rijen.map(([e,a])=>`<div class="pw-rij ${e===ik?"eigen":""}">${1+rijen.findIndex(([,x])=>x.waarde===a.waarde)} ${avatar(e)}<span>${esc(naam(e))}<small>${esc(a.detail||"")}</small></span><b>${esc(waarde(a))}</b></div>`).join("")}</template>`;
  };
  return `<div class="${koppen?"os-lijst":"pw-wand"}" ${koppen?`aria-label="Statistieken GW${gw}"`:'role="tabpanel"'}>${cs.map(kaart).join("")||"Geen prijzen voor deze gameweek."}</div>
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

export function paar({tvFoto,pa,pb,keuze,rec,telt,tab,arch}){
  const rij=(t,a,b)=>`<div class="du-cijfer"><b>${a}</b>${t}<b>${b}</b></div>`;
  const [a,b]=[pa,pb].map(e=>tab.find(r=>String(r.entry)===String(e)));
  const laatste=Object.keys(arch).filter(g=>!arch[g].voorlopig).sort((a,b)=>b-a)[0];
  const punten=e=>{
    const m=arch[laatste]?.managers.find(m=>String(m.entry)===String(e));
    return m?.punten!=null&&m.straf!=null?m.punten-m.straf:"–";
  };
  const reeks=r=>r?.gespeeld?`${r.w}–${r.g}–${r.v}`:"–";
  return `<div class="du-portret">${tvFoto({e:pa},true)}<b>VS</b>${tvFoto({e:pb},true)}</div>
  <div class="ar-ondk">${keuze("a",pa,pb)}${keuze("b",pb,pa)}</div>
  ${laatste?rij("GW"+laatste+" netto",punten(pa),punten(pb)):""}
  ${tab.some(r=>r.gespeeld)?rij("Arena-plek",a?.plek??"–",b?.plek??"–")+rij("W – G – V",reeks(a),reeks(b)):""}
  ${telt.length?rij("Onderling gewonnen",rec.w,rec.v)+rij("Gelijk",rec.g,rec.g)+rij("Duelpunten",rec.voor,rec.tegen):""}`;
}

export function vorm({stand,per,ikE,svg,knoppen,ARVORM,awAvatar,naam,gws}){
  const mini=e=>{
    const reeks=per[e],v=reeks.map(p=>p[1]),min=Math.min(...v),max=Math.max(...v);
    return `<svg aria-hidden="true" viewBox="0 0 64 24"><polyline fill="none" stroke="currentColor" stroke-width="2" points="${reeks.map(([g,p])=>[2+60*gws.indexOf(g)/(gws.length-1),max===min?12:21-18*(p-min)/(max-min)].join(",")).join(" ")}"/></svg>`;
  };
  return `<section class="ar-kaart ar-vormk du-vorm" aria-label="Vorm">
    <div class="ar-kop"><h4>Vorm</h4><div class="ar-seg" role="group" aria-label="Aantal gameweeks">
    ${knoppen.map(([k,l])=>`<button data-arvorm="${k}" aria-pressed="${String(ARVORM)===k}">${l}</button>`).join("")}</div></div>
    <div class="ar-grafiek">${svg}</div>
    <div class="du-uitleg">Netto punten GW${gws[0]}–${gws.at(-1)}<span>Gem.</span><span>Totaal</span></div>
    ${stand.map(r=>`<button data-lijn="${r.e}" class="${r.e===ikE?"zelf":""}" aria-pressed="false">${awAvatar(r.e)}<span>${naam(r.e)}</span>${mini(r.e)}<span>${(r.som/r.n).toFixed(1).replace(".",",")}</span><b>${r.som}</b></button>`).join("")}</section>`;
}
export function vormBind(k){
  const svg=k.querySelector(".du-vorm .ar-lijn");
  if(!svg)return;
  const knoppen=[...k.querySelectorAll("[data-lijn]")];
  const lijnen=[...svg.querySelectorAll("polyline[data-e]")];
  function toon(keuze){
    svg.querySelectorAll(".du-naam").forEach(n=>n.remove());
    knoppen.forEach(b=>b.setAttribute("aria-pressed",b===keuze));
    lijnen.forEach(l=>l.classList.remove("du-aan"));
    let vorig;
    for(const b of new Set([knoppen.find(b=>b.classList.contains("zelf")),keuze||knoppen[0]])){
      if(!b)continue;
      const l=lijnen.find(l=>l.dataset.e===b.dataset.lijn);
      l.classList.add("du-aan");
      const t=document.createElementNS(svg.namespaceURI,"text");
      let y=l.points.getItem(l.points.numberOfItems-1).y;
      if(Math.abs(y-vorig)<22)y=vorig+(vorig>150?-23:23);
      vorig=y;
      t.setAttribute("x",440);t.setAttribute("y",y+5);
      t.setAttribute("class","du-naam "+b.className);
      t.textContent=b.querySelector("span:nth-child(2)").textContent;
      svg.append(t);
    }
  }
  knoppen.forEach(b=>b.onclick=()=>toon(b.getAttribute("aria-pressed")==="true"?null:b));
  toon(null);
}


export function rivaal(box){
  const leg=box.querySelector(".race-leg");
  if(!leg)return;
  const kies=document.createElement("select");
  kies.setAttribute("aria-label","Vergelijk met een rivaal");
  kies.add(new Option("Kies een rivaal",""));
  const rijen=[...leg.querySelectorAll(".race-pil")];
  for(const b of rijen.filter(b=>!b.classList.contains("ik"))){
    kies.add(new Option(b.dataset.team,b.dataset.team,false,b.classList.contains("focus")));
  }
  kies.onchange=()=>{
    rijen.find(b=>kies.value?b.dataset.team===kies.value:b.classList.contains("focus"))?.click();
    box.querySelector(".race-wrap select")?.focus();
  };
  leg.hidden=true;
  leg.before(kies);
}

export function weekdetails(cats,ik,esc){
  const prijzen=kant=>cats.filter(c=>c.sleutel!=="score"&&!c.gelijk&&c[kant]?.entries.map(String).includes(ik))
    .map(c=>esc(c.titel)+(c[kant].entries.length>1?" (gedeeld)":"")).join(", ");
  const winst=prijzen("winnaar"),laatste=prijzen("verliezer");
  if(!winst&&!laatste)return "";
  return `<details class="os-mijn"><summary>Mijn uitslagen</summary>
    ${winst?`<p><b>Gewonnen</b> ${winst}</p>`:""}
    ${laatste?`<p><b>Laatste</b> ${laatste}</p>`:""}</details>`;
}
