window.awSeizoen=function(A,tab,namen,foto,esc,ik,eenheid,trofeeen={}){
  const weken=Object.values(A.gameweeks).filter(w=>!w.voorlopig);
  const lijst=A.seizoen?.tabel||[];
  const naam=e=>esc(namen[e]?.[0]||lijst.find(x=>x.entry===e)?.team||e);
  const cats=new Map(weken.flatMap(w=>w.categorieen.map(c=>[c.sleutel,c.titel])));
  const stand=tab==="stand";
  const kop=t=>`<h4>${esc(t)}</h4>`;
  const plus=n=>n>0?"+"+n:n;
  const score=(k,v)=>eenheid[k]?.(v)??(k==="gok"?v+" gewogen":v+" pt");
  const weekknop=(k,g)=>`<button type="button" class="sz-gw" data-szweek="${g}" data-szcat="${esc(k)}" aria-label="Bekijk ${esc(cats.get(k))} in GW${g}">GW${g}</button>`;
  const tijdlijn=(k,kant)=>Object.entries(A.gameweeks).flatMap(([g,w])=>{
    const c=w.categorieen.find(x=>x.sleutel===k);
    const prijs=c?.[kant];
    return !w.voorlopig&&!c?.gelijk&&prijs&&Number.isFinite(prijs.waarde)?[{g:+g,c,...prijs}]:[];
  }).sort((a,b)=>a.g-b.g);
  const laatste=Math.max(...Object.keys(A.gameweeks).filter(g=>!A.gameweeks[g].voorlopig).map(Number));
  const kast=r=>["winnaar","verliezer"].map((kant,i)=>{
    const inhoud=Array.from(cats,([k,t])=>{
      const prijzen=tijdlijn(k,kant).filter(x=>x.entries.map(String).includes(String(r.entry))&&
        (k!=="transfer"||(i?x.waarde<0:x.waarde>0)));
      if(!prijzen.length)return "";
      return `<details class="sz-trofee"><summary><b>${esc(trofeeen[k]?.[i]||t)}</b> · ${prijzen.length}×<small>${esc(t)}</small></summary>
        ${prijzen.reverse().map(x=>`<div>${weekknop(k,x.g)}<span>${esc(score(k,x.waarde))}${x.entries.length>1?" · gedeeld":""}</span></div>`).join("")}</details>`;
    }).join("");
    return inhoud?`<section><h5>${i?"Pech":"Gewonnen"}</h5>${inhoud}</section>`:"";
  }).join("");
  const rij=(r,i)=>`<details class="sz-rij ${r.entry===ik?"zelf":""}"><summary>
    <span>${1+lijst.findIndex(x=>x.saldo===r.saldo)}</span>${foto(r.entry)}<b>${naam(r.entry)}</b>
    <span>${r.gewonnen_totaal}</span><span>${r.verloren_totaal}</span><strong>${plus(r.saldo)}</strong></summary>
    <section class="sz-kast">${kast(r)||"Nog geen prijzen"}</section></details>`;
  const meest=kant=>{
    const n=Math.max(0,...lijst.map(r=>r[kant].score||0));
    return n?lijst.filter(r=>r[kant].score===n).map(r=>naam(r.entry)).join(", ")+" ("+n+")":"—";
  };
  const records=[...cats].map(([k,t])=>{
    const rs=(A.seizoen?.records||[]).filter(r=>r.categorie===k);
    if(!rs.length)return "";
    return `<details class="sz-record"><summary>${esc(t)}</summary>${rs.map(r=>{
      const waarde=score(k,r.waarde);
      const lijn=tijdlijn(k,r.kant==="beste"?"winnaar":"verliezer");
      const eerste=lijn.find(x=>x.waarde===r.waarde);
      const eerder=lijn.filter(x=>x.g<eerste?.g);
      const hoog=(r.kant==="beste")===eerste?.c.hoog_is_goed;
      const oud=eerder.length?(hoog?Math.max:Math.min)(...eerder.map(x=>x.waarde)):null;
      const vorige=eerder.filter(x=>x.waarde===oud);
      const nieuw=lijn.some(x=>x.g===laatste&&x.waarde===r.waarde);
      const status=!nieuw?"":eerste.g<laatste?"Geëvenaard":vorige.length?"Nieuw record":"";
      const terug=vorige.length?`<details class="sz-oud"><summary>Vorig record · ${esc(score(k,oud))}</summary>
        ${vorige.map(x=>`<div>${weekknop(k,x.g)}<span>${x.entries.map(naam).join(", ")}</span></div>`).join("")}</details>`:"";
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
        return `<div>${foto(e)}<span><b>${naam(e)}</b>${uitleg?`<small>${esc(detail)}</small>`:""}</span><span class="sz-weken">${[...gws].sort((a,b)=>a-b).map(g=>weekknop(k,g)).join("")}</span></div>`;
      }).join("");
      return `<h5>${r.kant==="beste"?"Beste":"Laagste klassering"} · ${esc(waarde)}${status?`<em>${status}</em>`:""}</h5>${rijen||"Nog geen managergegevens"}${terug}`;
    }).join("")}</details>`;
  }).join("");
  const F=A.feiten||{};
  return `<section class="sz"><h3>${stand?"Wie wint wat":"Records"}</h3>
    <p>${weken.length} afgesloten gameweeks</p>
    ${stand?`<div class="sz-top"><span>Meeste weekzeges<b>${meest("gewonnen")}</b></span><span>Vaakst laatste<b>${meest("verloren")}</b></span></div>
    <p>Tik op een manager voor de persoonlijke trofeeënkast. Een gedeelde prijs telt hier één keer per manager.</p>
    <div class="sz-kop"><span>Manager</span><span>Winst</span><span>Pech</span><span>Saldo</span></div>${lijst.map(rij).join("")}`:
    records+kop("Beste chipweken")+(F.chips_beste||[]).map(c=>`<div class="sz-feit">${foto(c.entry)}<span>${naam(c.entry)}<small>GW${c.gw} · ${esc(c.chip)} · ${plus(c.winst)} t.o.v. gemiddeld</small></span><b>${c.punten} pt</b></div>`).join("")+
    kop("Gemiddelde per week")+(F.gemiddelde_per_manager||[]).map(r=>`<div class="sz-feit"><span>${esc(r.team)}<small>Hoogste ${r.beste} · laagste ${r.slechtste}</small></span><b>${r.gemiddeld} pt</b></div>`).join("")}
    <p>FPL · ${esc(A.opgehaald||"ophaaltijd onbekend")}</p></section>`;
};
