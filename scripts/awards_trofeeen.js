window.awVitrine=function({D,T,AWICOON,AWTROFEE,AWEENH,TKWEER,ARKAST,ikE,awTrofeeStand,awKastZin,awHalf,awAvatar,awRij,awKaartkop,awSchakelaar,awTik,pwNaam,esc}){
  const TKVORM={score:"beker",transfer:"beker",aanvoerder:"band",bandfout:"band",gok:"bal",waarde:"bal",bank:"bal",bonus:"kroon",muur:"schild",nullen:"schild",club:"schild",meeloper:"ster"};
  const TKGRAV={beker:[24,14,12],band:[24,11,10],bal:[24,15,12],kroon:[24,23,9],schild:[24,18,14],ster:[24,17,8]};
  const tkBeeld=sl=>{ const f=TKVORM[sl], [x,y,m]=TKGRAV[f]; return `<svg class="tk-tr" viewBox="0 0 48 56" aria-hidden="true"><use href="#tk-${f}"/><svg x="${x-m/2}" y="${y-m/2}" width="${m}" height="${m}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${AWICOON[sl]}</svg></svg>`; };
  const tkDefs=`<svg class="tk-defs" width="0" height="0" aria-hidden="true"><defs><linearGradient id="tkz" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0b0"/><stop offset=".45" stop-color="#e9ae2c"/><stop offset=".58" stop-color="#ffdd77"/><stop offset="1" stop-color="#a86a08"/></linearGradient>
    <linearGradient id="tkr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9a08a"/><stop offset=".5" stop-color="#9a5a4a"/><stop offset="1" stop-color="#5d3029"/></linearGradient>
    <symbol id="tk-voet" viewBox="0 0 48 56"><path d="M20 35h8v6h-8zM13 41h22v5H13zM9 47h30v7H9z"/></symbol>
    <symbol id="tk-beker" viewBox="0 0 48 56"><use href="#tk-voet"/><path d="M12 3h24v10c0 9-5 15-12 15S12 22 12 13zM12 6H6v4c0 6 4 9 8 9v-3c-3 0-5-2-5-6V9h3zM36 6h6v4c0 6-4 9-8 9v-3c3 0 5-2 5-6V9h-3zM21 28h6v7h-6z"/></symbol>
    <symbol id="tk-band" viewBox="0 0 48 56"><use href="#tk-voet"/><path d="M8 2h32v18H29v15H19V20H8z"/></symbol>
    <symbol id="tk-bal" viewBox="0 0 48 56"><use href="#tk-voet"/><circle cx="24" cy="15" r="13"/><path d="M19 27h10l2 8H17z"/></symbol>
    <symbol id="tk-kroon" viewBox="0 0 48 56"><use href="#tk-voet"/><path d="M8 8l9 8 7-13 7 13 9-8-3 21H11zM16 30h16v5H16z"/></symbol>
    <symbol id="tk-schild" viewBox="0 0 48 56"><use href="#tk-voet"/><path d="M24 2l16 5v11c0 9-7 15-16 18C15 33 8 27 8 18V7z"/></symbol>
    <symbol id="tk-ster" viewBox="0 0 48 56"><use href="#tk-voet"/><path d="M24 1l5 10 11 2-8 8 2 11-10-5-10 5 2-11-8-8 11-2zM21 31h6v4h-6z"/></symbol></defs></svg>`;

    const G=(D.awards||{}).gameweeks||{}, {gws,k:st}=awTrofeeStand(G); if(!gws.length) return "";
    const sls=Object.keys(AWTROFEE), tn=(sl,z)=>AWTROFEE[sl][z==="w"?0:1], titel={};
    gws.forEach(g=>(G[g].categorieen||[]).forEach(c=>titel[c.sleutel]=c.titel));
    const houders=(sl,z)=>st[sl][z].filter((r,_,l)=>r.n===l[0].n&&r.laatst===l[0].laatst).map(r=>r.e);
    const houder=(sl,z)=>houders(sl,z)[0]||null, ns=a=>a.length>1?a.slice(0,-1).join(", ")+" en "+a[a.length-1]:a[0]||"";
    const zin=sls.some(sl=>houders(sl,"w").length>1)?"Bij een gelijke score én dezelfde laatste winst delen managers de trofee.":awKastZin(Object.fromEntries(sls.map(sl=>[sl,houder(sl,"w")])),ikE||null,pwNaam,sl=>tn(sl,"w"),sls.length);
    const vak=(sl,z)=>{ const r=st[sl][z][0], t=tn(sl,z);
      const ids=houders(sl,z), wie=ids.length>1?ids.length+" houders":r?pwNaam(r.e):"Nog niet uitgereikt";
      return `<button class="tk-vak${ids.includes(ikE)?" ik":""}" data-pwnaar="tk-${z}-${sl}" aria-label="${esc(t)}, ${esc(wie)}">${tkBeeld(sl)}<b class="tk-n">${esc(t)}</b>
        <span class="tk-pl">${ids.length===1?awAvatar(r.e,"",true):""}<span><b>${esc(ids.includes(ikE)&&ids.length===1?"Jij":wie)}</b>${r?`, ${awHalf(r.n)} keer`:""}</span></span></button>`; };
    const mini=(sl,z)=>`<button class="tk-mini" data-pwnaar="tk-${z}-${sl}" aria-label="${esc(tn(sl,z))}">${tkBeeld(sl)}</button>`;
    /* Die van jou staan vooraan. */
    const eerst=z=>[...sls].sort((a,b)=>houders(b,z).includes(ikE)-houders(a,z).includes(ikE));
    let inh;
    if(TKWEER==="galerij"){
      const es=[...new Set(Object.keys(T).concat(...sls.flatMap(sl=>[...houders(sl,"w"),...houders(sl,"v")]).filter(Boolean)))];
      const van=(e,z)=>sls.filter(sl=>houders(sl,z).includes(e));
      const rij=es.filter(e=>e===ARKAST||van(e,"w").length||van(e,"v").length).sort((a,b)=>van(b,"w").length-van(a,"w").length||van(a,"v").length-van(b,"v").length||pwNaam(a).localeCompare(pwNaam(b)));
      const geen=es.filter(e=>!rij.includes(e)).map(pwNaam).sort((a,b)=>a.localeCompare(b));
      inh=`<ol class="tk-gal">${rij.map(e=>{ const w=van(e,"w"), v=van(e,"v");
        return `<li class="tk-plank${e===ikE?" ik":""}"${e===ARKAST?' aria-current="true"':""}>${awAvatar(e,"",true)}<span class="tk-pn"><b>${esc(pwNaam(e))}</b><small>${w.length} ${w.length===1?"trofee":"trofeeën"}${v.length?`, ${v.length} uit de schandkast`:""}</small></span>
          ${w.length?`<span class="tk-rij">${w.map(sl=>mini(sl,"w")).join("")}</span>`:""}${v.length?`<span class="tk-rij pech">${v.map(sl=>mini(sl,"v")).join("")}</span>`:""}</li>`; }).join("")}</ol>
        ${geen.length?`<p class="tk-geen">Nog geen trofee: ${esc(ns(geen))}</p>`:""}`;
    } else { const z=TKWEER==="schand"?"v":"w"; inh=`<div class="tk-vit${z==="v"?" tk-schand":""}">${eerst(z).map(sl=>vak(sl,z)).join("")}</div>`; }
    const uitleg={
      score:["De hoogste weekscore na aftrek van transferhits.","De laagste weekscore na aftrek van transferhits."],
      aanvoerder:["Je aanvoerder leverde de meeste punten op.","Je aanvoerder leverde de minste punten op."],
      bandfout:["Je liet de minste punten liggen bij de keuze van je aanvoerder.","Je liet de meeste punten liggen bij de keuze van je aanvoerder."],
      gok:["Je had de hoogste gewogen score voor een zeldzame keuze.","Je had de laagste gewogen score voor een zeldzame keuze."],
      bonus:["Je basiself kreeg de meeste bonuspunten.","Je basiself kreeg de minste bonuspunten."],
      muur:["Je keeper en verdedigers haalden de meeste FPL-punten.","Je keeper en verdedigers haalden de minste FPL-punten."],
      bank:["Je liet de minste punten op de bank liggen.","Je liet de meeste punten op de bank liggen."],
      transfer:["Je won die week de meeste punten met je transfers.","Je verloor die week de meeste punten met je transfers."],
      nullen:["Je had de minste basisspelers met 2 punten of minder.","Je had de meeste basisspelers met 2 punten of minder."],
      club:["Je grootste groep basisspelers van dezelfde club was het kleinst van de league.","Je had de meeste spelers van één club in je basiself."],
      meeloper:["Je selectie overlapte gemiddeld het minst met die van de andere managers.","Je selectie overlapte gemiddeld het meest met die van de andere managers."],
      waarde:["Je team had de hoogste waarde volgens FPL.","Je team had de laagste waarde volgens FPL."]
    };
    const regel={
      score:"Ook de punten van je chip tellen mee.",
      aanvoerder:"De punten tellen dubbel, met Triple Captain driedubbel. Het gaat om de opbrengst, niet om wie je ook had kunnen kiezen.",
      bandfout:"We vergelijken je aanvoerder met je beste basisspeler. Alleen de gemiste extra punten tellen, bij Triple Captain tweemaal het verschil.",
      gok:"We kiezen uit je basiself de minst gekozen speler met minstens 6 punten. Bij gelijk bezit wint de hoogste score. Spelerspunten × (1 + het aantal managers zonder die speler). Geen kandidaat geeft 0.",
      bonus:"Alleen officiële FPL-bonuspunten, zonder aanvoerdersfactor.",
      muur:"Alle punten van je opgestelde keeper en verdedigers tellen één keer mee, inclusief goals, assists, bonus en minpunten. Bankspelers tellen niet mee.",
      bank:"Met Bench Boost blijft er niets liggen. Die week telt als 0.",
      transfer:"Alle nieuwe spelers samen min alle verkochte spelers en hits. Alleen bekende weektotalen tellen. Zonder wissel, bij Wildcard of Free Hit doe je niet mee.",
      nullen:"Ook basisspelers die niet speelden tellen mee. De aanvoerdersfactor telt niet.",
      club:"Alleen het hoogste aantal per club telt, ook als meerdere clubs dat aantal halen.",
      meeloper:"We vergelijken je 15 spelers met iedere andere selectie en nemen het gemiddelde, afgerond op hele procenten.",
      waarde:"De waarde uit het weekarchief, in miljoenen pond. Het gaat om de stand, niet om de stijging."
    };
    function bewijs(sl,z,l){
      const kant=z==="w"?"winnaar":"verliezer";
      const rijen=l.map((r,i)=>{
        const rang=1+l.findIndex(x=>x.n===r.n&&x.laatst===r.laatst);
        const weken=[...r.gws].reverse().map(g=>{
          const c=G[g].categorieen.find(c=>c.sleutel===sl), a=c.alles?.[r.e];
          const n=c[kant].entries.length;
          const val=Number.isFinite(a?.waarde)?(AWEENH[sl]?.(a.waarde)??(sl==="gok"?a.waarde+" gewogen":a.waarde+" pt")):"—";
          const paren=a?.paren||[];
          let detail=a?.detail||"Geen uitsplitsing beschikbaar";
          if(sl==="transfer"&&paren.length){
            const namen=k=>paren.map(p=>p[k]+" ("+p[k+"_pt"]+")").join(", ");
            detail="In: "+namen("in")+". Uit: "+namen("uit")+". "+(a.straf?"Hits: −"+a.straf+" pt.":"Geen hits.");
          }
          if(sl==="nullen"&&a?.speler?.length)detail=a.speler.map(p=>p.n+" ("+p.pt+")").join(", ");
          const onbekend=Object.keys(c.onbekend||{}).length;
          return `<li><div><b>GW${g}</b><strong>${esc(val)}</strong></div>
            <p>${esc(detail)}</p>
            <small>${n>1?"Gedeeld met "+(n-1)+(n>2?" anderen":" ander"):"Volle prijs"}${onbekend?", "+onbekend+" onvolledige saldi buiten de stand":""}</small></li>`;
        }).join("");
        return `<details class="tk-manager${ikE===r.e?" eigen":""}">
          <summary><span>${rang}</span>${awAvatar(r.e,"",true)}<span><b>${esc(pwNaam(r.e))}</b><small>GW${r.gws.join(", ")}</small></span><strong>${awHalf(r.n)}</strong></summary>
          <ul>${weken}</ul></details>`;
      }).join("");
      return `<p class="tk-uitleg">${uitleg[sl][z==="w"?0:1]}</p>
        <details class="tk-regels awd-heel"><summary>Hoe wordt dit berekend?</summary><p>${regel[sl]}</p>
        Alleen afgesloten weken tellen. Bij een gedeelde prijs krijgt ieder een gelijk deel. Als iedereen gelijk staat, krijgt niemand de prijs.
        De hoogste som wint. Bij gelijke som telt de recentste prijs. Is die ook gelijk, dan deel je de trofee. De stand toont maximaal twee decimalen.</details>
        <h4 class="pw-sk">Hoe vaak gewonnen</h4>${rijen||"Nog niet uitgereikt."}`;
    }
    const sjabloon=(sl,z)=>{ const l=st[sl][z];
      return `<template data-awdet="tk-${z}-${sl}"><div class="tk-v${z==="v"?" pech":""}"><div class="tk-groot">${tkBeeld(sl)}<b>${esc(tn(sl,z))}</b></div>
        ${bewijs(sl,z,l)}</div></template>`; };
    return `<section class="tk" id="arkast" aria-label="Trofeeën, na GW${gws[gws.length-1]}">${tkDefs}${awSchakelaar("Weergave",[["vitrine","Prijzenkast"],["schand","Schandkast"],["galerij","Per manager"]],TKWEER,"tkweer")}
      ${TKWEER==="vitrine"&&zin?`<p class="tk-zin">${esc(zin)}</p>`:""}${inh}
      <p class="tk-voet">${awTik()} een trofee voor de hele stand en de weken waarin hij gewonnen werd. Win je een prijs samen, dan telt hij voor een deel.</p>
      ${sls.map(sl=>sjabloon(sl,"w")+sjabloon(sl,"v")).join("")}<dialog class="awd-venster" aria-label="Trofee in detail"><button class="awd-sluit" aria-label="Sluiten"><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/></svg></button><div class="awd-vinh"></div></dialog></section>`;
  };
