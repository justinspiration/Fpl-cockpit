/* De teams van iedereen: de lijst onder Live en de pagina van één manager, voor elke gespeelde gameweek.
   Eerst de rekenkant (puur, getest in tests/test_next_ploeg.mjs), daarna hoe het eruitziet.
   Een team komt uit T.week van next_teams.mjs: {gw, klaar, teams:[{e, nu, xi, bank, lijst, cap, chip, straf, straks}]}. */
const SOORT=["GKP","DEF","MID","FWD"];

/* Wie ging eruit en wie kwam erin? Paren van dezelfde positie, zodat je ziet wie wie verving. */
export function wissels(was,nu){
  const op=(a,b)=>SOORT.indexOf(a.p)-SOORT.indexOf(b.p), zit=l=>new Set(l.map(p=>p.id)), W=zit(was), M=zit(nu);
  const uit=was.filter(p=>!M.has(p.id)).sort(op), erin=nu.filter(p=>!W.has(p.id)).sort(op);
  return uit.map((p,i)=>[p,erin[i]]).filter(x=>x[1]);
}
/* Alle wissels van een manager, nieuwste week eerst. week(g) = {teams, klaar, bron}, vorig(e,g) = zijn team van daarvoor,
   uitPt(g,id) = punten van wie eruit ging. saldo = null zolang een van de twee nog moet spelen of onbekend is. */
export function wisselweken(gws,e,{week,vorig,uitPt}){
  return [...gws].sort((a,b)=>b-a).map(g=>{ const w=week(g), t=w?.teams.find(x=>x.e===e), v=t&&vorig(e,g); if(!t||!v) return null;
    if(t.chip==="freehit") return {g,chip:t.chip,straf:t.straf,klaar:w.klaar,rijen:[]};
    const later=c=>!w.klaar&&w.bron.wedstrijden.some(f=>(f.h===c||f.a===c)&&f.st===0);
    const rijen=wissels(v.lijst,t.lijst).map(([uit,erin])=>{ const x=later(uit.t)?null:uitPt(g,uit.id)??null, y=later(erin.t)?null:erin.pt; return {uit:{...uit,pt:x},erin:{...erin,pt:y},saldo:x==null||y==null?null:y-x}; });
    return {g,chip:t.chip,straf:t.straf,klaar:w.klaar,rijen}; }).filter(x=>x&&(x.rijen.length||x.chip==="freehit"));
}
/* Het totaal, zonder wildcards: daar wisselt iemand zijn hele team, dat zegt niets over losse keuzes. */
export function wisselTotaal(weken){
  const l=weken.filter(x=>x.chip!=="wildcard").flatMap(x=>x.rijen.map(r=>({...r,g:x.g}))), af=l.filter(r=>r.saldo!=null&&weken.find(x=>x.g===r.g).klaar), rij=[...af].sort((a,b)=>b.saldo-a.saldo);
  return {aantal:l.length,saldo:af.reduce((n,r)=>n+r.saldo,0),straf:weken.reduce((n,x)=>n+x.straf,0),beste:rij[0]?.saldo>0?rij[0]:null,slechtste:rij.at(-1)?.saldo<0?rij.at(-1):null};
}
/* Op welke plek staat iemand? Gelijke scores delen de plek. */
export const plekVan=(teams,e)=>{ const n=teams.find(x=>x.e===e)?.nu??0; return 1+teams.filter(t=>t.nu>n).length; };
/* Wat valt op in dit team: de aanvoerder, de beste, wie bleef zitten en wie niemand anders heeft. */
export function opvallend(teams,e){
  const t=teams.find(x=>x.e===e), beste=l=>[...l].sort((a,b)=>b.pt-a.pt)[0], bezit=id=>teams.filter(x=>x.lijst.some(p=>p.id===id)).length, uit=[], al=new Set();
  const zet=(k,p,extra)=>{ if(p&&!al.has(p.id)){ al.add(p.id); uit.push({k,p,...extra}); } };
  if(t.cap) zet("cap",t.cap,{n:teams.filter(x=>x.cap?.id===t.cap.id).length,van:teams.length});
  const b=beste(t.lijst.filter(p=>p.x)); if(b?.pt>0) zet("beste",b);
  const z=beste(t.lijst.filter(p=>!p.x)); if(z?.pt>2) zet("bank",z);
  t.lijst.filter(p=>p.x&&bezit(p.id)===1).sort((a,b)=>b.pt-a.pt).slice(0,2).forEach(p=>zet("alleen",p));
  return uit;
}
/* Het seizoen van één manager uit afgeronde weken: vaste aanvoerders en wie het vaakst speelde. */
export function vaste(weken,e){
  const caps=new Map(), trouw=new Map(), tel=(m,p,n)=>{ const x=m.get(p.id)||{p,keer:0,pt:0}; x.keer++; x.pt+=n; x.p=p; m.set(p.id,x); };
  for(const w of weken){ const t=w.teams.find(x=>x.e===e); if(!t) continue; if(t.cap) tel(caps,t.cap,t.cap.pt*t.cap.x); t.lijst.filter(p=>p.x).forEach(p=>tel(trouw,p,p.pt)); }
  const top=m=>[...m.values()].sort((a,b)=>b.keer-a.keer||b.pt-a.pt).slice(0,3); return {caps:top(caps),trouw:top(trouw)};
}

/* ── Het scherm ── */
export function maakPloeg(o){
  const {D,R,T,esc,knop,N,isIk,ik,mini,foto,iconen,ronde}=o, tegen=()=>o.tegen?.()||null, {CHIP,meegenomen}=o.teams, ST={e:null,gw:null,tab:"team",verschil:false};
  const getal=n=>String(n).replace("-","−"), pt=n=>`${getal(n)} ${Math.abs(n)===1?"punt":"punten"}`, komma=v=>v.toFixed(1).replace(".",",");
  const oud=Object.keys(D.archief?.gameweeks||{}).map(Number).sort((a,b)=>a-b);
  /* De nieuwste week waarvan de teams bekend zijn. Vlak na de deadline geeft FPL ze nog niet vrij: dan die ervoor. */
  const nieuwste=()=>{ const g=ronde(); return g&&T.begonnen(g)?g:oud.at(-1)??null; };
  const laatst=()=>{ const g=nieuwste(); return g!=null&&!T.week(g)&&T.onbekend(g)?oud.filter(x=>x<g).at(-1)??g:g; };
  const alle=()=>[...new Set([...oud,laatst()])].filter(g=>g!=null&&g<=laatst()).sort((a,b)=>a-b);
  const weekVan=()=>{ const l=alle(); return l.includes(ST.gw)?ST.gw:l.at(-1)??null; };
  const voorheen=(e,gw)=>{ const m=meegenomen(D.archief,e,gw); return m&&T.week(m.gw)?.teams.find(t=>t.e===e)||null; };
  const wisselsVan=(t,gw)=>{ const v=t.chip!=="freehit"&&voorheen(t.e,gw); return v?wissels(v.lijst,t.lijst):[]; };
  const laat=gw=>gw!==nieuwste()?`<p class="pl-uit">${T.mislukt(nieuwste())?`De teams van GW${nieuwste()} zijn nu niet op te halen.`:`FPL heeft de teams van GW${nieuwste()} nog niet vrijgegeven.`} Dit is GW${gw}.</p>`:"";

  function lijst(){
    const gw=laatst(), w=gw!=null&&T.week(gw); if(gw==null) return `<p class="pl-uit">De teams verschijnen na de eerste gameweek.</p>`;
    const kop=`<div class="pl-kop" data-nxgw="${nieuwste()}"><b>GW${gw}</b><span>${!w?"Wordt opgehaald":w.klaar?"Eindstand":`Tussenstand${w.tijd?`, ${new Date(w.tijd).toLocaleTimeString("nl-NL",{hour:"2-digit",minute:"2-digit",timeZone:"Europe/Amsterdam"})}`:""}`}</span></div>${laat(gw)}`;
    if(!w) return `${kop}<div class="pl-laad" aria-hidden="true">${"<i></i>".repeat(10)}</div>`;
    return `${kop}<ol class="pl-lijst">${[...w.teams].sort((a,b)=>b.nu-a.nu).map(t=>regel(w,t)).join("")}</ol>`;
  }
  /* Eén rij uit de stand van de week. Een geel blokje speelt nu, een open blokje moet nog. */
  const regel=(w,t)=>{ const c=t.lijst.find(p=>p.band)||t.cap, n=wisselsVan(t,w.gw).length, lees=[t.speelt&&`${t.speelt} bezig`,t.straks&&`${t.straks} moeten nog`].filter(Boolean).join(", ");
    const sub=[c&&`${esc(c.n)} (${c.x===3?"3x":"C"})${c.st==="straks"?"":` ${getal(c.pt*c.x)}`}`,t.chip?CHIP[t.chip]||esc(t.chip):n?`${n} ${n===1?"transfer":"transfers"}`:""].filter(Boolean).join(", ");
    return `<li>${knop("man:"+t.e,`<i>${plekVan(w.teams,t.e)}</i>${mini(t.e)}<span><b>${N(t.e)}</b><small>${sub}</small></span><span class="pl-nog">${"<u></u>".repeat(t.speelt)}${'<u class="n-st"></u>'.repeat(t.straks)}</span><strong>${getal(t.nu)}</strong>`,isIk(t.e)?"n-ik":"",`aria-haspopup="dialog" aria-label="${plekVan(w.teams,t.e)}. ${N(t.e)}, ${pt(t.nu)}${lees?`, ${lees}`:""}. Bekijk het team"`)}</li>`; };

  const rij=(p,titel,u,v,gw)=>knop(`speler:${p.id}|${gw}`,`${T.hemd(p.t,"")}<span><b>${titel}</b><small>${u}</small></span><strong>${v}</strong>`,"pl-rij",'aria-haspopup="dialog"');
  function team(w,t){
    const gw=w.gw, mijn=!isIk(t.e)&&ik()&&w.teams.find(x=>x.e===ik()), zelfde=new Set(ST.verschil&&mijn?mijn.lijst.map(p=>p.id):[]), nieuw=new Set(wisselsVan(t,gw).map(x=>x[1].id));
    const anders=mijn?t.lijst.filter(p=>!mijn.lijst.some(q=>q.id===p.id)).length:0, V=T.verloop(w), speelt=p=>p.st!=="straks"&&p.st!=="geen";
    const u={cap:x=>x.n===1?`Aanvoerder, als enige`:x.n===x.van?"Aanvoerder, net als bij iedereen":`Aanvoerder, net als bij ${x.n-1} ${x.n===2?"ander":"anderen"}`,beste:()=>"Beste speler in de basis",bank:()=>"Bleef op de bank",alleen:()=>"Niemand anders heeft hem"};
    return `${T.elftal(w,t,{zelfde,nieuw})}<p class="pl-uit">${ST.verschil&&mijn?`${isIk(t.e)?"":N(t.e)} heeft ${anders} ${anders===1?"speler":"spelers"} die jij niet hebt.`:`Tik op een speler voor zijn punten.${nieuw.size?" Nieuw is wie er deze week bij kwam.":""}`}</p>
      ${mijn&&anders?knop("plver",ST.verschil?"Toon het hele team":"Toon wat jij niet hebt",`pl-knop${ST.verschil?" n-aan":""}`,`aria-pressed="${ST.verschil}"`):""}
      ${V?`<section class="pl-blok"><h3>Opvallend</h3>${opvallend(w.teams,t.e).map(x=>rij(x.p,esc(x.p.n),u[x.k](x),speelt(x.p)?getal(x.p.pt*(x.p.x||1)):"-",gw)).join("")}</section>`:""}`;
  }
  function seizoen(e){
    const m=R.manager(e,ik()); if(!m) return `<p class="pl-uit">Nog geen afgeronde gameweek.</p>`; const naam=N(e), G=R.gws.filter(g=>R.van(g,e)), V=vaste(G.map(g=>T.week(g)).filter(Boolean),e), net=(g,x)=>{ const y=R.van(g,x); return y.punten-y.straf; };
    const s=m.samen, rv=R.rivaal(e), b=R.blind(e), nu=weekVan(), P=G.map(g=>({g,v:net(g,e),gem:R.es(g).reduce((n,x)=>n+net(g,x),0)/R.es(g).length})), top=Math.max(1,...P.map(x=>Math.max(x.v,x.gem))), hoog=Math.max(...P.map(x=>x.v)), h=v=>`${Math.max(0,Math.round(v/top*100))}%`;
    const tel=(t,l)=>l.length?`<div><h4>${t}</h4>${l.map(x=>`<p><b>${x.v}×</b>${x.t}</p>`).join("")}</div>`:"", lijstje=l=>l.length<2?l.join(""):`${l.slice(0,-1).join(", ")} en ${l.at(-1)}`, spring=P.length>19;
    const wint=s&&(s.ik>s.ander?`Jij was vaker beter dan ${naam}.`:s.ik<s.ander?`${naam} was vaker beter dan jij.`:"Jullie zijn aan elkaar gewaagd.");
    return `<section class="pl-blok"><h3>Punten per week</h3><div class="pl-staven">${P.map((x,i)=>knop(`plweek:${x.g}`,`<b>${x.g===nu||x.v===hoog?x.v:""}</b><i><u style="height:${h(x.v)}"></u><s style="bottom:${h(x.gem)}"></s></i><small>${!spring||i%3===0?x.g:"&nbsp;"}</small>`,`${x.v===hoog?"pl-hoog":""}${x.g===nu?" n-nu":""}`,`aria-label="GW${x.g}: ${pt(x.v)}, gemiddeld ${Math.round(x.gem)}. Bekijk dit team"`)).join("")}</div><p class="uit">Het streepje is het gemiddelde van de league. Tik op een week voor het team van toen.</p></section>
      ${s?`<section class="pl-blok"><h3>Jij en ${naam}</h3><div class="samen"><b>${s.ik}</b><i><u style="flex:${s.ik}"></u><s style="flex:${s.gelijk}"></s><em style="flex:${s.ander}"></em></i><b>${s.ander}</b></div><p class="uit">Weken met de meeste punten${s.gelijk?`, ${s.gelijk} keer gelijk`:""}. ${wint}</p>${knop(`manduel:${ik()},${e}`,"Vergelijk jullie teams","pl-knop")}</section>`:""}
      ${V.caps.length?`<section class="pl-blok"><h3>Vaste aanvoerders</h3>${V.caps.map(x=>rij(x.p,esc(x.p.n),`${x.keer} keer aanvoerder`,getal(x.pt),nu)).join("")}<p class="uit">Punten met de dubbele telling.</p></section>`:""}
      <section class="pl-blok"><h3>Het vaakst opgesteld</h3>${V.trouw.map(x=>rij(x.p,esc(x.p.n),`${x.keer} van de ${m.weken} weken`,getal(x.pt),nu)).join("")}</section>
      ${m.goed.length||m.slecht.length?`<section class="pl-blok prijs"><h3>Prijzen</h3><div>${tel("Het vaakst",m.goed)}${tel("Liever niet",m.slecht)}</div></section>`:""}
      ${b||rv?`<section class="pl-blok"><h3>Typisch ${naam}</h3><ul class="pl-typ">${rv?`<li><small>Aartsrivaal</small><b>${lijstje(rv.wie.map(x=>isIk(x)?"Jij":N(x)))}</b><span>Had ${rv.v} van de ${rv.van} weken meer punten.</span></li>`:""}${b?`<li><small>Blinde liefde</small><b>${esc(b.n)}</b><span>${b.keer} keer opgesteld, waarvan ${b.laag} keer 2 punten of minder.</span></li>`:""}</ul></section>`:""}`;
  }
  const plus=v=>v==null?"-":v>0?`+${v}`:getal(v), kleur=v=>v>0?"n-plus":v<0?"n-min":"";
  const uitPt=(g,id)=>{ const w=T.week(g); return w?.opbouw?T.punten(g,id):D.verkocht?.[g]?.[id]??null; };
  const wisselweek=e=>wisselweken(alle(),e,{week:g=>T.week(g),vorig:voorheen,uitPt});
  /* Wat leverden de wissels van één week op? null zolang er nog iemand moet spelen, of bij een Free Hit. */
  const saldo=(e,gw)=>{ const x=wisselweken([gw],e,{week:g=>T.week(g),vorig:voorheen,uitPt})[0]; return x?.rijen.length?somVan(x):null; };
  const somVan=x=>x.rijen.some(r=>r.saldo==null)?null:x.rijen.reduce((n,r)=>n+r.saldo,0);
  function wisselblad(e){
    const l=wisselweek(e), t=wisselTotaal(l), top=(n,r)=>r?`<div><small>${n}, GW${r.g}</small><p><b>${esc(r.erin.n)}</b> voor ${esc(r.uit.n)}</p><strong class="${kleur(r.saldo)}">${plus(r.saldo)}</strong></div>`:"";
    if(!l.length) return `<p class="pl-uit">Nog geen transfers dit seizoen.</p>`;
    const sp=(p,g)=>knop(`speler:${p.id}|${g}`,`<b>${esc(p.n)}</b><i>${p.pt==null?"-":getal(p.pt)}</i>`,"",`aria-haspopup="dialog"`);
    return `${t.beste||t.slechtste?`<div class="pl-top">${top("Beste transfer",t.beste)}${top("Slechtste transfer",t.slechtste)}</div>`:""}
      ${l.map(x=>`<section class="pl-wk"><header><h3>GW${x.g}</h3><span>${[CHIP[x.chip],x.straf&&`${pt(x.straf)} straf`,!x.klaar&&"loopt nog"].filter(Boolean).join(", ")}</span></header>${x.rijen.length?`<div class="pl-wr n-k"><small>Eruit</small><small>Erin</small><small>Saldo</small></div>${x.rijen.map(r=>`<div class="pl-wr">${sp(r.uit,x.g)}${sp(r.erin,x.g)}<strong class="${kleur(r.saldo)}">${plus(r.saldo)}</strong></div>`).join("")}${x.rijen.length>1?`<div class="pl-wr n-som"><small>Samen</small><strong class="${kleur(somVan(x))}">${plus(somVan(x))}</strong></div>`:""}`:`<p class="pl-uit">Eén week een ander team. Daarna kwam het oude terug.</p>`}</section>`).join("")}
      <p class="pl-uit">Saldo is de punten van wie erin kwam, min die van wie eruit ging, in diezelfde week. Bij de aanvoerder telt de verdubbeling niet mee.${l.some(x=>x.chip==="wildcard")?" De wildcard telt niet mee in de totalen.":""}</p>`;
  }
  /* Wat deed iedereen op de transfermarkt? Eén week tegelijk, met het seizoen eronder. */
  const trWeek=()=>{ const l=alle().filter(g=>g>oud[0]); return [l,l.includes(ST.tgw)?ST.tgw:l.at(-1)??null]; };
  const pvVan=p=>p.pt==null?'<i class="pv n-st">nog</i>':`<i class="pv">${getal(p.pt)}</i>`;
  function transfers(){
    const [l,gw]=trWeek(), i=l.indexOf(gw), w=gw!=null&&T.week(gw), pijl=(d,g,n)=>knop(`pltr:${g??""}`,d,"",`aria-label="${n}"${g==null?" disabled":""}`);
    if(gw==null) return `<p class="pl-uit">De eerste transfers zie je na de tweede gameweek.</p>`;
    const kop=`<header class="tr-kop"><div class="wk" role="group" aria-label="Gameweek">${pijl(iconen.links,l[i-1],"Vorige gameweek")}<span aria-live="polite">GW${gw}</span>${pijl(iconen.rechts,l[i+1],"Volgende gameweek")}</div><small>${!w?"Wordt opgehaald":w.klaar?"Eindstand":"De punten lopen nog"}</small></header>${gw===l.at(-1)?laat(gw):""}`;
    if(!w) return `${kop}<div class="pl-laad" aria-hidden="true">${"<i></i>".repeat(6)}</div>`;
    const rij=w.teams.map(t=>({t,x:wisselweken([gw],t.e,{week:g=>T.week(g),vorig:voorheen,uitPt})[0]})), met=rij.filter(q=>q.x).map(q=>({...q,s:q.x.rijen.length?somVan(q.x):null})).sort((p,q)=>(q.s??-99)-(p.s??-99)||N(p.t.e).localeCompare(N(q.t.e))), niet=rij.filter(q=>!q.x);
    const los=met.filter(q=>!q.x.chip||!["wildcard","freehit"].includes(q.x.chip)).flatMap(q=>q.x.rijen.map(r=>({...r,e:q.t.e}))).filter(r=>r.saldo!=null).sort((p,q)=>q.saldo-p.saldo), b=los[0]?.saldo>0&&los[0], z=los.at(-1)?.saldo<0&&los.at(-1);
    const top=(n,r)=>r?knop("ruil:"+r.e,`<small>${n}</small><strong class="${kleur(r.saldo)}">${plus(r.saldo)}</strong><b>${esc(r.erin.n)}</b><small>voor ${esc(r.uit.n)}</small><span>${mini(r.e)}${isIk(r.e)?"Jij":N(r.e)}</span>`,"",'aria-haspopup="dialog"'):"";
    const sp=(p,k)=>knop(`speler:${p.id}|${gw}`,`${T.hemd(p.t,"")}<b>${esc(p.n)}</b>${pvVan(p)}`,k,`aria-haspopup="dialog" aria-label="${k?"Erin":"Eruit"}: ${esc(p.n)}${p.pt==null?"":`, ${pt(p.pt)}`}"`);
    const kaart=({t,x,s})=>`<section class="tr-m${isIk(t.e)?" n-ik":""}" data-ruil="${gw}:${t.e}"><header>${knop("man:"+t.e,`${mini(t.e)}<span><b>${N(t.e)}</b><small>${[CHIP[x.chip],x.rijen.length&&`${x.rijen.length} ${x.rijen.length===1?"transfer":"transfers"}`,x.straf&&`${pt(x.straf)} straf`].filter(Boolean).join(", ")}</small></span>`,"",'aria-haspopup="dialog"')}<strong class="${kleur(s)}" aria-label="Saldo ${s==null?"nog niet bekend":plus(s)}">${s==null?"":plus(s)}</strong></header>
      ${x.rijen.length?`<ul>${x.rijen.map(r=>`<li>${sp(r.uit,"")}${iconen.rechts}${sp(r.erin,"n-in")}</li>`).join("")}</ul>`:`<p class="pl-uit">Eén week een ander team. Daarna komt het oude terug.</p>`}${o.reactie?.(`ruil:${gw}:${t.e}`)||""}</section>`;
    const S=R.es(R.laatste).map(e=>({e,...wisselTotaal(wisselweek(e))})).sort((p,q)=>q.saldo-q.straf-p.saldo+p.straf);
    return `${kop}<div class="tr-twee"><div>${b||z?`<div class="tr-top">${top("Beste transfer",b)}${top("Slechtste transfer",z)}</div>`:""}
      ${met.length?`${w.klaar&&!met.some(q=>q.s!=null)?"":`<div class="tr-lab" aria-hidden="true"><span>Eruit</span><span>Erin</span></div>`}${met.map(kaart).join("")}`:`<p class="pl-uit">Niemand deed een transfer.</p>`}
      ${niet.length&&met.length?`<section class="tr-niet"><h3>Hielden hun team</h3><p>${niet.map(q=>knop("man:"+q.t.e,`${mini(q.t.e)}${isIk(q.t.e)?"Jij":N(q.t.e)}`,"",'aria-haspopup="dialog"')).join("")}</p></section>`:""}</div>
      <section class="tr-jaar"><h3>Dit seizoen</h3><ol class="pl-lijst">${S.map((q,n)=>`<li>${knop("ruil:"+q.e,`<i>${n+1}</i>${mini(q.e)}<span><b>${N(q.e)}</b><small>${q.aantal} ${q.aantal===1?"transfer":"transfers"}${q.straf?`, ${pt(q.straf)} straf`:""}</small></span><span></span><strong>${plus(q.saldo-q.straf)}</strong>`,isIk(q.e)?"n-ik":"",'aria-haspopup="dialog"')}</li>`).join("")}</ol><p class="pl-uit">Punten van wie erin kwam, min die van wie eruit ging, in dezelfde week. Strafpunten zijn eraf. Wildcards en Free Hits tellen niet mee.</p></section></div>`;
  }
  const TABS=[["team","Team"],["wissels","Transfers"],["seizoen","Seizoen"]];
  /* De pagina van één manager. vel = in een venster, anders los op de pagina. */
  function pagina(vel){
    const e=ST.e, gw=weekVan(), w=gw!=null&&T.week(gw), t=w&&w.teams.find(x=>x.e===e), l=alle(), i=l.indexOf(gw), m=ST.tab==="seizoen"&&R.manager(e,ik()), tm=R.van(R.laatste,e)?.team;
    const pijl=(d,g,n)=>knop(`plgw:${g??""}`,d,"",`aria-label="${n}"${g==null?" disabled":""}`), bank=t?t.lijst.filter(p=>!p.x).reduce((n,p)=>n+p.pt,0):0, nog=t?t.speelt+t.straks:0;
    const wt=ST.tab==="wissels"&&wisselTotaal(wisselweek(e)), cijfers=wt?[[wt.aantal,wt.aantal===1?"transfer":"transfers"],[plus(wt.saldo),"direct verdiend"],[wt.straf?getal(-wt.straf):0,"strafpunten"]]:m?[[m.plek+"e",`van ${m.van}`],[m.tot,`punten na GW${R.laatste}`],[komma(m.gem),"per week"]]:t?[[getal(t.nu),w.klaar?"punten":"punten tot nu"],[plekVan(w.teams,e)+"e","deze week"],w.klaar||!nog?[getal(bank),"op de bank"]:[nog,"nog te spelen"]]:[["-","punten"],["-","deze week"],["-","op de bank"]];
    const lijf=`<div class="pl-strook" role="group" aria-label="Kies een manager">${[...R.es(R.laatste)].sort((x,y)=>isIk(y)-isIk(x)||(y===tegen())-(x===tegen())||N(x).localeCompare(N(y))).map(x=>knop("plwie:"+x,`${mini(x)}${N(x)}`,"",`aria-pressed="${x===e}"`)).join("")}</div>
      <dl class="pl-cijfers">${cijfers.map(([v,n])=>`<div><dd>${v}</dd><dt>${n}</dt></div>`).join("")}</dl>
      <div class="n-sub klein" role="group" aria-label="Wat wil je zien">${TABS.map(([k,n])=>knop("pltab:"+k,n,"",`aria-pressed="${ST.tab===k}"`)).join("")}</div>
      ${ST.tab==="seizoen"?seizoen(e):ST.tab==="wissels"?wisselblad(e):`${laat(gw)&&gw===l.at(-1)?laat(gw):""}${t?`${t.straf?`<p class="pl-uit">${pt(t.straf)} straf voor extra transfers is er al af.</p>`:""}${team(w,t)}`:w?`<p class="pl-uit">${N(e)} deed in GW${gw} nog niet mee.</p>`:'<div class="pl-laad n-veld" aria-hidden="true"><i></i></div>'}`}`;
    return `<header class="pl-held">${foto("staand",e)}<h2>${N(e)}</h2><p>${isIk(e)?"Dit ben jij":e===tegen()?`Je tegenstander in GW${ronde()}`:esc(tm||"")}</p><div class="wk" role="group" aria-label="Gameweek">${ST.tab!=="team"?"<span>Dit seizoen</span>":`${pijl(iconen.links,l[i-1],"Vorige gameweek")}<span aria-live="polite">GW${gw??""}</span>${pijl(iconen.rechts,i<0?null:l[i+1],"Volgende gameweek")}`}</div>${vel?knop("vel-dicht",iconen.kruis,"x",'aria-label="Sluiten"'):""}</header><div class="pl-lijf" data-nxgw="${gw===l.at(-1)?nieuwste():gw}">${lijf}</div>`;
  }
  /* Vult een plek op de pagina opnieuw, en houdt scrollstand en focus vast. */
  const vul=(el,h)=>{ if(!el||el._h===h) return; const a=el.contains(document.activeElement)&&document.activeElement.dataset.nx, s=el.querySelector(".pl-strook"), x=s?.scrollLeft, y=el.querySelector(".pl-lijf")?.scrollTop;
    el.innerHTML=el._h=h; const n=el.querySelector(".pl-strook"); if(n){ if(x!=null) n.scrollLeft=x; toonGezicht(n,x==null); } const l=el.querySelector(".pl-lijf"); if(l&&y) l.scrollTop=y; if(a) el.querySelector(`[data-nx="${CSS.escape(a)}"]`)?.focus({preventScroll:true}); };
  const toonGezicht=(n,midden)=>{ const k=n.querySelector("[aria-pressed=true]"); if(!k) return; const x=k.offsetLeft-n.offsetLeft; if(midden||x<n.scrollLeft||x+k.offsetWidth>n.scrollLeft+n.clientWidth) n.scrollLeft=x-n.clientWidth/2+k.offsetWidth/2; };
  const eerste=()=>{ if(ST.e==null) ST.e=tegen()||ik()||R.es(R.laatste)[0]||null; return ST.e!=null; };
  const teken=()=>{ eerste(); vul(document.getElementById("nxruil"),document.getElementById("nxruil")?transfers():""); vul(document.getElementById("nxploegen"),lijst()); if(ST.e==null) return; vul(document.getElementById("nxploeg"),pagina(false)); vul(document.querySelector("dialog[open] .plvel"),pagina(true)); };
  const kies=(e,gw)=>{ if(e!==ST.e) ST.verschil=false; ST.e=String(e); if(gw!==undefined) ST.gw=gw; };
  function doe(act,arg){
    if(act==="plwie") kies(arg); else if(act==="pltr"){ if(!arg) return; ST.tgw=+arg; } else if(act==="plgw"){ if(!arg) return; ST.gw=+arg; } else if(act==="pltab") ST.tab=arg; else if(act==="plver") ST.verschil=!ST.verschil; else if(act==="plweek"){ ST.gw=+arg; ST.tab="team"; }
    teken(); if(act==="plweek"||act==="plwie") document.querySelectorAll(".plvel .pl-lijf").forEach(l=>{ if(act==="plweek") l.scrollTop=0; }); T.ververs();
  }
  /* Is de pagina los in beeld (op de computer naast de tijdlijn), dan wisselt die. Anders komt er een venster. */
  const los=()=>!!document.getElementById("nxploeg")?.offsetParent;
  return {saldo,lijst,rij:regel,pagina,teken,kies,doe,los,vel:()=>`<div class="vel plvel">${pagina(true)}</div>`,bestaat:e=>R.es(R.laatste).includes(String(e)),transfers,transferGw:()=>trWeek()[1],kan:eerste,tab:t=>{ ST.tab=t; }};
}
