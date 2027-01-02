/* ══ HET PLAN: kans op de top 3, wat je nu doet en de weg naar GW38 ═══════════
   Alles komt uit transferplan.py. De pagina rekent zelf niets uit, zodat hier, bij
   Mijn team, bij Aanvoerder en in de briefing altijd hetzelfde advies staat. */
SUBTABS.transfers=[["plan","Plan",""],["advies","Vervangers",""],["prijzen","Prijzen",""]];
{ const vak=document.querySelector('[data-paneel="transfers"] [data-sub="plan"]');
  vak.innerHTML='<div id="plbox"></div>'; vak.parentElement.querySelector(".subkeus").after(vak);
  document.getElementById("vastadvies").remove();
  // Vervangers is zoeken per speler. Losse voorstellen horen hier niet: het advies staat bij Plan.
  document.getElementById("advies").closest(".grid").hidden=true; }
const PLCHIP={wildcard:"Wildcard",freehit:"Free Hit",bboost:"Bench Boost","3xc":"Triple Captain"};
const plSp=id=>D.db.find(p=>p.id===id), plNaam=ids=>ids.map(i=>plSp(i)?.n).filter(Boolean).join(" en ");
const plPct=v=>v<1?"<1%":v+"%";
const plVan=()=>{ const t=D.transferplan; return t&&t.kans&&t.nu&&t.gw===D.gw?t:null; };
const plPoppetje=id=>{ const p=plSp(id); return p?`<span class="lvf">${pfoto(p)||clubTegel(p.t)}</span>`:""; };

/* Staat het advies al klaar in je team? Dan hoeft de knop er niet meer te zijn. */
function plOpen(T){
  const G=T.gw, r=T.beste.plan[0], klaar=geplandeTransfers(G), lijst=squadInGW(G), heeft=new Set(lijst.map(p=>p.id));
  const zetten=r.uit_id.map((u,i)=>[u,r.in_id[i]]).filter(z=>heeft.has(z[0])&&!heeft.has(z[1]));
  const na=new Set([...heeft].filter(i=>!zetten.some(z=>z[0]===i)).concat(zetten.map(z=>z[1])));
  const band=bandVan(G,lijst), chip=r.chip&&PLAN.chips[G]!==PLCHIP[r.chip]?PLCHIP[r.chip]:null;
  return {G,zetten,chip,anders:klaar.some(t=>!r.in_id.includes(t.in)),cap:na.has(r.aanvoerder_id)&&band.cap?.id!==r.aanvoerder_id?r.aanvoerder_id:null,vice:r.vice_id};
}
function tekenPlan(){
  const box=document.getElementById("plbox"), T=plVan(); if(!box) return;
  if(Date.now()>=new Date(D.deadline_utc)){ box.innerHTML=`<section class="plheld"><h2>Gameweek ${D.gw} is begonnen</h2><p>Zodra FPL de teams vrijgeeft, rekent de cockpit het plan voor GW${D.gw+1} uit. Meestal duurt dat een uur of twee.</p></section>`; return; }
  if(!T){ box.innerHTML=`<section class="plheld"><h2>Het plan wordt berekend</h2><p>De cijfers voor GW${D.gw} zijn binnen, het plan volgt bij de volgende verversing.</p></section>`; return; }
  const K=T.kans, alle=K.alle.slice().sort((a,b)=>b.drie-a.drie||b.een-a.een), ik=alle.find(x=>x.ik), rivalen=alle.filter(x=>!x.ik), wie=x=>{ const r=(D.league?.rijen||[]).find(y=>y.entry===x.entry); return r?r.manager.split(" ")[0]:x.team; };
  const r0=T.beste.plan[0], open=plOpen(T), P=T.beste.plan, max=Math.max(...alle.map(x=>x.drie),1), L=D.league?.rijen||[], derde=L[2], mij=L.find(x=>x.ik);
  const rij=(t,x,rechts)=>`<div class="plnu"><span>${t}</span><div><b>${esc(x.titel)}</b><small>${esc(x.tekst)}</small></div>${rechts||""}</div>`;
  const doen=[open.zetten.length&&"transfer",open.chip&&"chip",open.cap&&"aanvoerder"].filter(Boolean);
  const weg=P.slice(1,T.horizon).map((r,i)=>{
    const wis=r.chip==="wildcard"?`Nieuw team, ${r.in_id.length} wissels`:r.in_id.length?r.uit_id.map((u,k)=>`${esc(plSp(u)?.n||"")} eruit, ${esc(plSp(r.in_id[k])?.n||"")} erin`).join("<br>"):"Transfer bewaren";
    return `<div class="plweg${i<3?"":" l"}"><b>GW${r.gw}</b><div><span${r.in_id.length?"":' class="rust"'}>${wis}</span>${r.chip?`<em>${PLCHIP[r.chip]}</em>`:""}<small>Aanvoerder ${esc(plSp(r.aanvoerder_id)?.n||"")}</small></div>${plPoppetje(r.in_id[0]||r.aanvoerder_id)}</div>`; }).join("");
  const dub=T.dubbel||{}, waarom=c=>c.chip==="wildcard"?"Om je team klaar te zetten voor de slotfase":(dub.dubbel||[]).includes(c.gw)?(dub.bevestigd?"Dubbele gameweek":"Goede kans op een dubbele gameweek"):(dub.leeg||[]).includes(c.gw)?"Veel clubs spelen dan waarschijnlijk niet":"Om je team klaar te zetten voor de slotfase";
  const finale=dub.bevestigd?[]:Object.entries(dub.finale||{}).filter(x=>x[1]>50&&x[1]<100);
  const een=v=>v.toFixed(1).replace(".",",")+"%", chips=T.chips.map(c=>{ const n=c.nu, d=n?Math.round(Math.abs(n.punten)):0;
    const nu=n?.drie==null?"":`Nu spelen ${d?`${n.punten<0?"kost je":"levert je"} over het seizoen ${d} ${d===1?"punt":"punten"} ${n.punten<0?"":"op"}`:"maakt in punten niets uit"}. Je kans op de top 3 is dan ${een(n.drie)} in plaats van ${een(n.plan_drie)}.`.replace(" .",".");
    return `<div class="plweg${c.vast?"":" l"}"><b>${c.gw?"GW"+c.gw:"–"}</b><div><em>${esc(c.naam)}</em><span>${c.vast?"Staat in je plan":c.gw?waarom(c):"Nog geen goede week"}${c.waarde&&c.chip!=="wildcard"?`, ${Math.round(c.waarde)} punten`:""}</span>${nu?`<small>${nu}</small>`:""}</div></div>`; }).join("");
  const rc=T.chips.filter(c=>c.rivalen!=null), zelfde=rc.length&&rc.every(c=>c.rivalen===rivalen.length);
  const curve=(T.curve||[]).map(c=>{ const p=plSp(c.id); return p?`<button type="button" class="plcur" data-lvpf="${p.id}">${plPoppetje(p.id)}<span><b>${esc(p.n)}</b><small>${c.heeft?`${c.heeft} van je ${rivalen.length} rivalen`:"Geen rivaal heeft hem"}, bezit ${Math.round(c.bezit)}%${c.groei>=.1?` en stijgt`:""}</small>${c.erin?`<small class="in">In je plan voor GW${c.erin}</small>`:""}</span><strong>${c.xp.toFixed(1).replace(".",",")}<small>£${p.c.toFixed(1).replace(".",",")}m</small></strong></button>`:""; }).join("");
  const op=T.opgeleverd||[];
  box.innerHTML=`<section class="plheld"><h2>Kans dat jij in de top 3 eindigt</h2><div class="plgr"><b>${plPct(ik.drie)}</b><p>${derde&&mij&&!L.slice(0,3).includes(mij)?`Je staat ${derde.totaal-mij.totaal} punten achter ${esc(derde.manager.split(" ")[0])} op plek 3. `:""}Je kans om de league te winnen is ${plPct(ik.een)}.</p></div>
      <div class="plbalken">${alle.slice(0,4).concat(alle.slice(0,4).includes(ik)?[]:[ik]).map(x=>`<div class="${x.ik?"ik":""}"><span>${x.ik?"Jij":esc(wie(x))}</span><i><u style="width:${Math.max(1.5,x.drie/max*100).toFixed(1)}%"></u></i><b>${plPct(x.drie)}</b></div>`).join("")}</div>
      <p class="plz">Zonder transfers en chips is jouw kans ${plPct(K.niets_drie)}.</p></section>
    <div class="plkol">
    <section class="plv o1"><h2>Nu doen voor GW${T.gw}</h2>
      ${rij("Transfer",T.nu.transfer,r0.in_id[0]?plPoppetje(r0.in_id[0]):"")}${rij("Chip",T.nu.chip)}${rij("Aanvoerder",T.nu.aanvoerder,plPoppetje(T.nu.aanvoerder.id))}
      <div class="pldoe">${doen.length?`<button type="button" data-pl="zet">Zet in mijn team</button>`:`<p class="plok">${ik_vink()}Dit staat al goed in je team${open.anders?", naast je eigen wijzigingen":""}.</p>`}<button type="button" class="stil" data-pl="waarom">Waarom dit plan?</button></div><p class="plt">${plNieuws(T.gw)}</p></section>
    ${plKompas(T)||(chips?`<section class="plv o3"><h2>Je chips</h2>${chips}<p class="plt">${zelfde?`Al je ${rivalen.length} rivalen hebben deze chips ook nog. `:""}${dub.bevestigd?"":"FPL heeft nog geen dubbele gameweeks bevestigd, dus de weken kunnen schuiven."}${finale.length?` Waarschijnlijk in de finale van de EFL Cup: ${finale.map(([c,k])=>`${esc(clubNaam(c))} (${k}%)`).join(" en ")}. Wie de finale haalt, speelt niet in GW${dub.finale_gw} en krijgt later een week met twee duels. Het plan rekent met die kansen.`:""}</p></section>`:"")}
    <section class="plv o5"><h2>Wat het advies opleverde</h2>${op.length?op.slice().reverse().map(x=>`<div class="plnu op"><span>GW${x.gw}</span><div><b>Jij ${x.jij}, advies ${x.advies}</b><small>${x.door?`Grootste verschil: ${esc(plSp(x.door)?.n||"")} (${x.waardoor})`:"Precies gelijk"}</small></div><strong class="${x.verschil>0?"plus":x.verschil<0?"min":""}">${x.verschil>0?"+":x.verschil<0?"−":""}${Math.abs(x.verschil)}</strong></div>`).join(""):`<p class="plt">Na GW${T.gw} zie je hier wat het advies had gescoord naast wat jij scoorde, en welke speler het verschil maakte.</p>`}</section></div>
    <div class="plkol">
    <section class="plv o2"><h2>De weg naar GW38</h2>${weg}<p class="plt">Gestippeld is een verwachting die nog kan veranderen. Na elke deadline rekent de cockpit alles opnieuw uit.</p></section>
    ${curve?`<section class="plv o4"><h2>Voor de curve</h2><p class="plt">Bijna geen rivaal heeft ze, en voor hun prijs leveren ze het meest op. Rechts staan de punten per week, de komende vier weken.</p>${curve}</section>`:""}</div>`;
}
// Is het teamnieuws van alle clubs al nagekeken? (scripts/nieuwsronde.py)
function plNieuws(gw){
  const r=(D.starters||{}).nieuwsronde, n=Object.keys(r?.clubs||{}).length;
  if(!r||r.gw!==gw) return "Het teamnieuws van alle 20 clubs komt erin op de dag van de deadline. Wacht tot dan met je transfer.";
  return `Teamnieuws van ${n} clubs nagekeken op ${new Intl.DateTimeFormat("nl-NL",{weekday:"long",day:"numeric",month:"long",hour:"2-digit",minute:"2-digit",timeZone:"Europe/Amsterdam"}).format(new Date(r.klaar_op))}.`;
}
const ik_vink=()=>ik("vink",18);
function plWaarom(){
  const T=plVan(), K=T.kans, V=T.varianten||[], NM={vorig:"Het plan dat er al stond",punten:"Meeste punten",wachten:"Nu geen transfer",afwijken:"Afwijken van je rivalen",licht:"Een klein beetje afwijken",dekken:"Je rivalen dekken",geen_wildcard:"Wildcard bewaren",stap_voor_stap:"Elke week één beste transfer"};
  const naam=k=>k.endsWith("_later")?naam(k.slice(0,-6))+", een week later":NM[k]||k.replace(/^licht_wildcard(\d+)$/,"Klein beetje afwijken, Wildcard in GW$1").replace(/^wildcard(\d+)$/,"Wildcard in GW$1"), rijen=V.slice().sort((a,b)=>(b.drie??0)-(a.drie??0)).filter((v,i)=>i<5||v.naam===T.strategie), k1=v=>v.toFixed(1).replace(".",",")+"%";
  toonVenster("Waarom dit plan?",`<div class="plwaar"><p>De cockpit maakte ${V.length} plannen en speelde elk plan ${K.keren.toLocaleString("nl-NL")} keer na tot en met GW38, tegen de echte teams van je negen rivalen. Ook zij doen daarbij transfers, kiezen een aanvoerder en gebruiken hun chips.</p>
    <h4>Kans op de top 3, de beste plannen</h4>${rijen.map(v=>`<div class="${v.naam===T.strategie?"ik":""}"><span>${naam(v.naam)}${v.naam===T.strategie?"<small>gekozen</small>":""}</span><b>${v.drie==null?"":k1(v.drie)}</b></div>`).join("")}
    <p>Kleine verschillen zijn vaak toeval. Een riskanter plan wint daarom alleen als het twee keer, in acht rondes met steeds andere keuzes van je rivalen, duidelijk vaker de top 3 haalt en je kans op de titel hoogstens 1 procentpunt kost. Anders telt het plan met de meeste punten.</p>
    ${(T.aanvoerders||[]).length>1?`<h4>Verwachte punten zonder band, GW${T.gw}</h4>${T.aanvoerders.map(a=>`<div class="${a.id===T.nu.aanvoerder.id?"ik":""}"><span>${esc(a.n)}</span><b>${a.xp.toFixed(1).replace(".",",")}</b></div>`).join("")}`:""}
    <h4>De hele league, kans op de top 3</h4>${K.alle.slice().sort((a,b)=>b.drie-a.drie).map(x=>`<div class="${x.ik?"ik":""}"><span>${esc(x.team)}<small>eindigt gemiddeld op ${x.punten} punten</small></span><b>${plPct(x.drie)}</b></div>`).join("")}
    <h4>Voor de curve</h4><p>Elke week de vijf spelers die hoogstens twee rivalen hebben, waarvan het bezit niet daalt en die voor hun prijs het meest opleveren. In GW7 tot en met GW14 scoorden zulke spelers daarna 4,5 punt per week, tegen 3,1 gemiddeld. Vier weken later hadden 1,3 managers uit je league erbij hem ook.</p>
    <h4>Hoe betrouwbaar is dit?</h4><p>${esc(T.toets||"")}</p></div>`);
}
document.addEventListener("click",e=>{
  const k=e.target.closest("[data-pl]")?.dataset.pl; if(!k) return;
  if(k==="waarom") return plWaarom();
  const o=plOpen(plVan());
  o.zetten.forEach(z=>planTransfer(o.G,z[0],z[1],true));
  if(o.chip) zetChip(o.G,o.chip);
  if(o.cap){ BAND[o.G]={c:o.cap,v:o.vice}; markeerVuil(); tekenAlles(); }
  tekenPlan();
  statusUit("Het plan staat in je team. In de FPL-app moet je het zelf nog doen.",true);
});
const _subPlan=tekenSub; tekenSub=function(p){ _subPlan(p); if(p==="transfers"&&SUBKEUS.transfers==="plan") tekenPlan(); };
const _allesPlan=tekenAlles; tekenAlles=function(){ _allesPlan(); if(plek()==="transfers") tekenPlan(); };
if(!SUBTABS.transfers.some(x=>x[0]===SUBKEUS.transfers)||!localStorage.ckPlan){ SUBKEUS.transfers="plan"; try{ localStorage.ckPlan=1; }catch(e){} }
