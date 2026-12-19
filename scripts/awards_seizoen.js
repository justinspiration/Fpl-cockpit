window.awSeizoen=function(A,tab,namen,foto,esc,ik,eenheid){
  const weken=Object.values(A.gameweeks).filter(w=>!w.voorlopig);
  const lijst=A.seizoen?.tabel||[];
  const naam=e=>esc(namen[e]?.[0]||lijst.find(x=>x.entry===e)?.team||e);
  const cats=new Map(weken.flatMap(w=>w.categorieen.map(c=>[c.sleutel,c.titel])));
  const stand=tab==="stand";
  const kop=t=>`<h4>${esc(t)}</h4>`;
  const plus=n=>n>0?"+"+n:n;
  const rij=(r,i)=>`<details class="sz-rij ${r.entry===ik?"zelf":""}"><summary>
    <span>${1+lijst.findIndex(x=>x.saldo===r.saldo)}</span>${foto(r.entry)}<b>${naam(r.entry)}</b>
    <span>${r.gewonnen_totaal}</span><span>${r.verloren_totaal}</span><strong>${plus(r.saldo)}</strong></summary>
    ${[...cats].map(([k,t])=>`<div><span>${esc(t)}</span><b>${r.gewonnen[k]||0}</b><b>${r.verloren[k]||0}</b></div>`).join("")}</details>`;
  const meest=kant=>{
    const n=Math.max(0,...lijst.map(r=>r[kant].score||0));
    return n?lijst.filter(r=>r[kant].score===n).map(r=>naam(r.entry)).join(", ")+" ("+n+")":"—";
  };
  const records=[...cats].map(([k,t])=>{
    const rs=(A.seizoen?.records||[]).filter(r=>r.categorie===k);
    if(!rs.length)return "";
    return `<details class="sz-record"><summary>${esc(t)}</summary>${rs.map(r=>{
      const waarde=eenheid[k]?.(r.waarde)??(k==="gok"?r.waarde+" gewogen":r.waarde+" pt");
      const managers=new Map();
      for(const h of r.houders?.length?r.houders:[r]){
        const c=A.gameweeks[h.gw]?.categorieen.find(c=>c.sleutel===k);
        for(const e of (c?.[r.kant==="beste"?"winnaar":"verliezer"]?.entries||[]).map(String)){
          if(!managers.has(e)) managers.set(e,{gws:new Set(),detail:c.alles?.[e]?.detail});
          managers.get(e).gws.add(Number(h.gw));
        }
      }
      const rijen=Array.from(managers,([e,{gws,detail}])=>{
        const uitleg=managers.size===1&&gws.size===1&&detail&&detail!=="geen";
        return `<div>${foto(e)}<span><b>${naam(e)}</b>${uitleg?`<small>${esc(detail)}</small>`:""}</span><b>GW${[...gws].sort((a,b)=>a-b).join(", ")}</b></div>`;
      }).join("");
      return `<h5>${r.kant==="beste"?"Beste":"Laagste klassering"} · ${esc(waarde)}</h5>${rijen||"Nog geen managergegevens"}`;
    }).join("")}</details>`;
  }).join("");
  const F=A.feiten||{};
  return `<section class="sz"><h3>${stand?"Wie wint wat":"Records"}</h3>
    <p>${weken.length} afgesloten gameweeks</p>
    ${stand?`<div class="sz-top"><span>Meeste weekzeges<b>${meest("gewonnen")}</b></span><span>Vaakst laatste<b>${meest("verloren")}</b></span></div>
    <p>Tik op een manager voor alle categorieën. Een gedeelde prijs telt hier één keer per manager.</p>
    <div class="sz-kop"><span>Manager</span><span>Winst</span><span>Pech</span><span>Saldo</span></div>${lijst.map(rij).join("")}`:
    records+kop("Beste chipweken")+(F.chips_beste||[]).map(c=>`<div class="sz-feit">${foto(c.entry)}<span>${naam(c.entry)}<small>GW${c.gw} · ${esc(c.chip)} · ${plus(c.winst)} t.o.v. gemiddeld</small></span><b>${c.punten} pt</b></div>`).join("")+
    kop("Gemiddelde per week")+(F.gemiddelde_per_manager||[]).map(r=>`<div class="sz-feit"><span>${esc(r.team)}<small>Hoogste ${r.beste} · laagste ${r.slechtste}</small></span><b>${r.gemiddeld} pt</b></div>`).join("")}
    <p>FPL · ${esc(A.opgehaald||"ophaaltijd onbekend")}</p></section>`;
};
