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
