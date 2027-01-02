import {MIN,UUR,deel,spelstand,inhalen,nullen,achterin} from "./spel.mjs";
/* Welke meldingen horen er nu bij? Puur: gegevens erin, berichten eruit. Verzenden en onthouden doet index.ts.
   Elk bericht: {e, soort, sleutel, titel, tekst, naar}. Een sleutel gaat maar één keer de deur uit. */
const VANAF=17;
export const NAMEN={"258669":"Justin","7783945":"Aron","217359":"Jarno","42910":"Demio","718133":"Roy","354683":"Youp","1725885":"Sem","474518":"Wessel","423890":"Max","802270":"Rafael"};
export const N=e=>NAMEN[e]||"je tegenstander";
const klok=t=>deel(t,{hour:"2-digit",minute:"2-digit"});
/* Tussen 9:00 en 22:30. Wat 's nachts klaar is, wacht tot de ochtend. */
export const wakker=nu=>{ const [u,m]=klok(nu).split(":").map(Number); return u>=9&&(u<22||u===22&&m<=30); };
/* Waar een tik je brengt: het onderdeel, met daarachter wat er open of in beeld komt. De app leest dit in next_app.mjs (DOEL). */
const naarDuel=(gw,a,b,blad="live/nu")=>`${blad}&doel=duel|${a},${b}|${gw}`, naarSpeler=(gw,id,blad="live/nu")=>`${blad}&doel=speler|${id}|${gw}`, naarMoment=s=>`live/lijn&doel=moment|${s}`;
const pt=n=>n===1?"1 punt":`${n} punten`;
const lijstje=l=>l.length<2?l[0]||"":l.slice(0,-1).join(", ")+" en "+l.at(-1);
const paarVan=(r,e)=>Object.entries(r?.duels||{}).find(([,d])=>d.slice(0,2).includes(e));

/* Voor en rond de deadline. */
function deadline(c,uit){
  for(const r of c.rondes){
    const dl=Date.parse(r.deadline), rest=dl-c.nu;
    /* Twee keer herinneren: 3 uur ervoor, en 2 uur ervoor als er dan nog steeds duels open staan.
       Begint de klok pas binnen de 2 uur, dan gaat alleen de tweede: nooit twee tegelijk. */
    if(rest>0&&rest<=3*UUR) for(const e of c.leden){
      const duels=Object.entries(r.duels).filter(([,d])=>!d.slice(0,2).includes(e)), open=duels.filter(([k])=>!r.stemmen.some(s=>s[0]===e&&s[1]===k)).length;
      if(!open) continue;
      if(rest>2*UUR) uit.push({e,soort:"stem",sleutel:`stem:${r.gw}:${e}`,titel:open===1?"Nog 1 duel te voorspellen":`Nog ${open} duels te voorspellen`,tekst:`Stemmen kan tot ${klok(dl)}. Vergeet je joker niet.`,naar:"arena/ronde"});
      else uit.push({e,soort:"stem",sleutel:`stem2:${r.gw}:${e}`,titel:open===duels.length?"Je hebt nog niet gestemd":open===1?"Nog 1 duel open":`Nog ${open} duels open`,
        tekst:`Over ${rest>=105*MIN?"2 uur":`${Math.max(1,Math.round(rest/MIN))} minuten`} gaat de stembus dicht, om ${klok(dl)}. ${open===duels.length?"Wie wint er deze week?":"Maak je voorspelling af."}`,naar:"arena/ronde"});
    }
    if(rest>0&&rest<=UUR) for(const e of c.leden){
      const b=c.week?.beker?.gw===r.gw?c.week.beker.paren.find(p=>p.includes(e)):null;
      if(b) uit.push({e,soort:"beker",sleutel:`bekerweek:${r.gw}:${e}`,titel:`${c.week.beker.ronde} tegen ${N(b.find(x=>x!==e))}`,tekst:"Deze gameweek telt voor de Arena-beker. Verlies je, dan lig je eruit.",naar:"arena/beker"});
      uit.push({e,soort:"deadline",sleutel:`deadline:${r.gw}:${e}`,titel:`GW${r.gw} gaat om ${klok(dl)} dicht`,tekst:`Nog ${Math.max(1,Math.round(rest/MIN))} minuten om je team en je aanvoerder goed te zetten.`,naar:"week"});
    }
    if(rest<=0&&rest>-2*UUR){ const j=r.stemmen.filter(s=>s[2]).length;
      /* Wie gokt er op jou? Staat vóór de algemene melding: van een groep krijg je alleen de eerste. */
      for(const e of c.leden){ const op=r.stemmen.filter(s=>s[2]&&s[3]===e).map(s=>N(s[0])), t=paarVan(r,e)?.[1].slice(0,2).find(x=>x!==e);
        if(op.length&&t) uit.push({e,soort:"jokerop",groep:"jokers:"+e,sleutel:`jokerop:${r.gw}:${e}`,naar:"arena/ronde",titel:op.length===1?`${op[0]} zet de joker op jou`:`${op.length} jokers op jou!`,
          tekst:op.length===1?`Win je van ${N(t)}, dan krijgt ${op[0]} 2 punten. Anders gaan er 2 af.`:`${op.length>4?`${op.slice(0,3).join(", ")} en ${op.length-3} anderen`:lijstje(op)} rekenen op jou tegen ${N(t)}.`}); }
      for(const e of c.leden) uit.push({e,soort:"jokers",groep:"jokers:"+e,sleutel:`jokers:${r.gw}:${e}`,titel:"De jokers liggen open",tekst:j?`${j===1?"1 joker":`${j} jokers`} ingezet voor GW${r.gw}. Kijk wie er in jou gelooft.`:`Niemand durfde een joker in te zetten voor GW${r.gw}. Kijk wie op wie stemde.`,naar:"arena/ronde"}); }
  }
}

/* Selecties compact bewaren: [speler, factor, aanvoerder, vice]. */
export const kort=j=>({p:j.picks.map(p=>[p.element,p.multiplier,p.is_captain?1:0,p.is_vice_captain?1:0]),straf:j.entry_history?.event_transfers_cost||0,chip:j.active_chip||null});

/* Eén speler kan het duel nog beslissen. Spelers die voor beide teams even zwaar tellen, maken geen verschil. */
function spannend(c,uit,h){
  const {g,ronde:r}=c;
  for(const [a,b] of Object.values(r.duels)){
    const A=h.P[a], B=h.P[b], x=A&&B&&h.score(a), y=x&&h.score(b); if(!y||A.open||B.open) continue;
    const weegt=new Map(); for(const [t,m] of [[A,1],[B,-1]]) for(const [id,f] of t.p) weegt.set(id,(weegt.get(id)||0)+m*f);
    const open=[...weegt].filter(([id,w])=>w&&!h.klaar(h.S(id).t)&&h.van(h.S(id).t).length); if(open.length!==1) continue;
    const [id,w]=open[0], wie=w>0?a:b, ander=w>0?b:a, gat=(w>0?y.n-x.n:x.n-y.n); if(gat<0) continue;
    const nodig=Math.floor(gat/Math.abs(w))+1; if(nodig>15) continue;
    const n=h.S(id).n, loopt=h.van(h.S(id).t).some(f=>f.started), stand=e=>e===wie?`${w>0?x.n:y.n} tegen ${w>0?y.n:x.n}`:`${w>0?y.n:x.n} tegen ${w>0?x.n:y.n}`;
    const eis=`${pt(nodig)}${loopt?" erbij":""}`;
    uit.push({e:wie,soort:"slot",sleutel:`slot:${r.gw}:${wie}`,naar:naarDuel(r.gw,wie,ander),titel:`Alles hangt af van ${n}`,tekst:`Met ${eis} van ${n} win je van ${N(ander)}. Het staat ${stand(wie)}.`},
      {e:ander,soort:"slot",sleutel:`slot:${r.gw}:${ander}`,naar:naarDuel(r.gw,ander,wie),titel:`Alleen ${n} kan je nog inhalen`,tekst:`${N(wie)} wint met ${eis} van ${n}. Het staat ${stand(ander)}.`});
  }
}
/* Na elke speeldag waarvan de punten vaststaan. Na de laatste dag volgt de uitslag, dus dan niet. */
function dagstand(c,uit,score){
  const {live,g,ronde:r}=c, dag=f=>deel(Date.parse(f.kickoff_time),{year:"numeric",month:"2-digit",day:"2-digit"}), fx=live.fixtures.filter(f=>f.kickoff_time).sort((a,b)=>Date.parse(a.kickoff_time)-Date.parse(b.kickoff_time));
  const dagen=[...new Set(fx.map(dag))], i=dagen.findIndex(d=>fx.some(f=>dag(f)===d&&!f.finished)); if(i<1||!c.leden.every(e=>g.picks[e])) return;
  if(fx.some(f=>dag(f)===dagen[i]&&f.started)) return;
  const st=c.leden.map(e=>({e,n:score(e)?.n})).sort((a,b)=>b.n-a.n); if(st.some(x=>x.n==null)) return;
  const naam=deel(Date.parse(fx.find(f=>dag(f)===dagen[i-1]).kickoff_time),{weekday:"long"});
  for(const {e,n} of st){ const plek=1+st.filter(x=>x.n>n).length, top=st.filter(x=>x.n===st[0].n&&x.e!==e), twee=st.find(x=>x.e!==e);
    uit.push({e,soort:"dag",sleutel:`dag:${r.gw}:${i}:${e}`,naar:"live/stand",titel:plek>1?`Na ${naam} sta je ${plek}e`:`Na ${naam} sta je bovenaan!`,
      tekst:plek>1?`${pt(n)} in GW${r.gw}, ${st[0].n-n} achter ${lijstje(top.map(x=>N(x.e)))}.`:top.length?`Samen met ${lijstje(top.map(x=>N(x.e)))}, met ${pt(n)}.`:`${pt(n)} in GW${r.gw}, ${n-twee.n} meer dan ${N(twee.e)}.`}); }
}

/* Blessures en prijzen, vergeleken met de vorige keer dat we keken. Jouw team is het team van de laatste deadline:
   nieuwere transfers houdt FPL geheim. bron = Map(id→[kans, prijs in tienden, naam, uitleg]). */
const DEEL={ankle:"enkel",knee:"knie",hamstring:"hamstring",thigh:"dij",calf:"kuit",groin:"lies",foot:"voet",back:"rug",achilles:"achillespees",hip:"heup",shoulder:"schouder",head:"hoofd",toe:"teen",rib:"ribben",wrist:"pols",hand:"hand"};
const MAAND={Jan:"januari",Feb:"februari",Mar:"maart",Apr:"april",May:"mei",Jun:"juni",Jul:"juli",Aug:"augustus",Sep:"september",Oct:"oktober",Nov:"november",Dec:"december"};
export function uitleg(p){
  const t=p.news||"", d=/(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/.exec(t), dag=d&&`${d[1]} ${MAAND[d[2]]}`;
  if(p.status==="s") return dag?`Geschorst tot ${dag}.`:"Geschorst.";
  const l=/^(\w+) injury/i.exec(t), w=l?DEEL[l[1].toLowerCase()]:"";
  return [w?`Blessure: ${w}.`:/^illness/i.test(t)?"Ziek.":"",/expected back/i.test(t)&&dag?`Terug verwacht op ${dag}.`:""].filter(Boolean).join(" ");
}
export const meet=p=>[p.status==="a"?100:p.chance_of_playing_next_round??(p.status==="d"?50:0),p.now_cost,p.web_name,uitleg(p)];
const geld=n=>`£${(n/10).toFixed(1).replace(".",",")}m`;
function nieuws(c,uit){
  const {bron,g}=c; if(!bron?.size||!g?.picks||!Object.keys(g.picks).length) return;
  const oud=g.nieuws, dag=deel(c.nu,{year:"numeric",month:"2-digit",day:"2-digit"}), v=c.rondes.find(r=>Date.parse(r.deadline)>c.nu);
  if(oud) for(const e of c.leden){
    const ids=(g.picks[e]?.p||[]).map(p=>p[0]).filter(id=>oud[id]&&bron.has(id));
    for(const id of ids){ const [k,,n,waarom]=bron.get(id), was=oud[id][0]; if(k===was||k>was&&k<100) continue;
      uit.push({e,soort:"nieuws",sleutel:`nieuws:${id}:${k}:${dag}:${e}`,naar:g.gw?naarSpeler(g.gw,id,"week"):"week",titel:k===100?`${n} is weer fit`:k===0?`${n} is er niet bij`:`${n} is een twijfelgeval`,
        tekst:[k===100?"Er is geen twijfel meer over meedoen.":k?`${k}% kans om te spelen.`:"",k===100?"":waarom,v?`GW${v.gw} sluit ${deel(Date.parse(v.deadline),{weekday:"long"})} om ${klok(Date.parse(v.deadline))}.`:""].filter(Boolean).join(" ")||"Kijk of je team nog klopt."}); }
    const pr=ids.filter(id=>bron.get(id)[1]!==oud[id][1]).map(id=>({id,n:bron.get(id)[2],nu:bron.get(id)[1],op:bron.get(id)[1]>oud[id][1]}));
    if(pr.length) uit.push({e,soort:"prijs",sleutel:`prijs:${dag}:${e}`,naar:pr.length===1&&g.gw?naarSpeler(g.gw,pr[0].id,"week"):`analyse/teams&doel=man|${e}`,titel:pr.length===1?`${pr[0].n} is ${pr[0].op?"duurder":"goedkoper"} geworden`:`${pr.length} spelers met een nieuwe prijs`,
      tekst:pr.length===1?`De prijs is nu ${geld(pr[0].nu)}.`:pr.slice(0,4).map(x=>`${x.n} ${x.op?"omhoog":"omlaag"} naar ${geld(x.nu)}`).join(", ")+(pr.length>4?` en nog ${pr.length-4}.`:".")});
  }
  g.nieuws=Object.fromEntries([...bron].map(([id,x])=>[id,x.slice(0,2)]));
}

/* Tijdens de speelronde. h komt uit spelstand(). */
function wedstrijden(c,h,uit){
  const {live,g,ronde:r}=c, {fx,S,punten,minuten,van,klaar,cap,P,score}=h;
  const begin=Math.min(...fx.filter(f=>f.kickoff_time).map(f=>Date.parse(f.kickoff_time))), band=e=>S(cap(e)?.[0]).n;
  const paren=new Map(c.leden.map(e=>[e,paarVan(r,e)]));
  const duelstand=(e,t)=>{ const x=g.picks[t]&&score(e), y=x&&score(t); return y?x.n===y.n?`Jullie staan gelijk op ${x.n}.`:`Jij staat ${x.n>y.n?"voor":"achter"}, ${x.n} tegen ${y.n}.`:""; };
  for(const e of c.leden){
    const team=P[e]; if(!team) continue; const k=cap(e), tegen=paren.get(e)?.[1].slice(0,2).find(x=>x!==e);
    if(tegen&&g.picks[tegen]&&c.nu<begin) uit.push({e,soort:"duel",sleutel:`tegen:${r.gw}:${e}`,titel:`Jij tegen ${N(tegen)}`,naar:naarDuel(r.gw,e,tegen),
      tekst:band(e)===band(tegen)?`Jullie gaven allebei ${band(e)} de band.`:`Jij gaf ${band(e)} de band, ${N(tegen)} koos ${band(tegen)}.`});
    if(k){
      for(const f of van(S(k[0]).t)){ const t=Date.parse(f.kickoff_time)-c.nu; if(!(t>0&&t<=20*MIN)) continue;
        const thuis=f.team_h===S(k[0]).t;
        uit.push({e,soort:"kapitein",sleutel:`aftrap:${r.gw}:${f.id}:${e}`,titel:`${band(e)} begint zo`,tekst:`Je aanvoerder speelt om ${klok(Date.parse(f.kickoff_time))} ${thuis?"thuis tegen":"uit bij"} ${g.clubs[thuis?f.team_a:f.team_h]}.`,naar:naarSpeler(r.gw,k[0])}); }
      if(klaar(S(k[0]).t)&&punten(k[0])!=null){
        const p=punten(k[0]), x=k[1]>1?k[1]:2, v=team.p.find(q=>q[3]), o={e,soort:"kapitein",sleutel:`band:${r.gw}:${e}`,naar:naarSpeler(r.gw,k[0])};
        if(minuten(k[0])===0) uit.push({...o,titel:`${band(e)} kwam niet in actie`,tekst:v&&(minuten(v[0])>0||!klaar(S(v[0]).t))?`Speelt ${S(v[0]).n}, dan neemt die de band over.`:"En je vice-aanvoerder ook niet. Geen dubbele punten deze week."});
        else uit.push({...o,titel:`${band(e)}: ${pt(p*x)} met de band`,tekst:p>=10?"Goud waard.":p>=5?"Een prima keuze.":p>=3?"Het had erger gekund.":"Daar had je meer van verwacht."});
      }
    }
    /* De aanvoerder van je tegenstander. Hadden jullie dezelfde, dan weet je het al. */
    const hc=tegen&&cap(tegen);
    if(hc&&k&&(hc[0]!==k[0]||hc[1]!==k[1])&&klaar(S(hc[0]).t)&&punten(hc[0])!=null){
      const v=g.picks[tegen].p.find(q=>q[3]), o={e,soort:"rivaal",sleutel:`rivaal:${r.gw}:${e}`,naar:naarDuel(r.gw,e,tegen)};
      uit.push(minuten(hc[0])===0?{...o,titel:`${band(tegen)} speelde niet voor ${N(tegen)}`,tekst:v&&(minuten(v[0])>0||!klaar(S(v[0]).t))?`De band kan nog naar ${S(v[0]).n} gaan.`:"De vice-aanvoerder ook niet. Dat scheelt dubbele punten."}
        :{...o,titel:`${band(tegen)}: ${pt(punten(hc[0])*Math.max(2,hc[1]))} voor ${N(tegen)}`,tekst:`De aanvoerder van ${N(tegen)} is klaar. ${duelstand(e,tegen)}`.trim()}); }
    /* Doelpunten en assists, alleen zolang de wedstrijd loopt: oud nieuws hoeft niet meer. */
    for(const [id,x] of team.p){
      const st=live.elementen.get(id); if(!st||!van(S(id).t).some(f=>f.started&&!f.finished&&c.nu-Date.parse(f.kickoff_time)<3*UUR)) continue;
      const hij=tegen&&P[tegen]?.p.find(q=>q[0]===id), wie=!tegen||!g.picks[tegen]?"":!hij?`${N(tegen)} heeft hem niet. `:hij[1]?`${N(tegen)} heeft hem ook. `:`Bij ${N(tegen)} zit hij op de bank. `;
      const tekst=((x?x>1?"Je aanvoerder! ":"":"Maar hij zit bij jou op de bank. ")+wie+(tegen?duelstand(e,tegen):"")).trim()||"Bekijk de stand in je duel.";
      for(const [veld,k1,t1,t2] of [["goals_scored","goal",`${S(id).n} scoort!`,n=>`${S(id).n} scoort de ${n}e!`],["assists","assist",`Assist van ${S(id).n}`,n=>`${n}e assist van ${S(id).n}`]])
        for(let n=st[veld]||0;n>0;n--) uit.push({e,soort:"goal",groep:`${k1}:${id}:${e}`,sleutel:`${k1}:${r.gw}:${id}:${n}:${e}`,naar:naarMoment(`${k1}:${r.gw}:${id}`),titel:n>1?t2(n):t1,tekst}); }
    /* Clean sheets per club: binnen na het laatste fluitsignaal, of alsnog weg door een tegengoal. */
    const veld=team.p.filter(q=>q[1]&&achterin(S,q[0])).map(q=>q[0]), clubs=new Set(veld.map(id=>S(id).t));
    for(const t of clubs){ const van1=l=>veld.filter(id=>S(id).t===t&&l(id)), rond=van(t).filter(f=>f.started&&c.nu-Date.parse(f.kickoff_time)<14*UUR), club=g.clubs[t]||"Je club";
      const heeft=van1(h.nul), kwijt=van1(id=>g.nulweg?.[id]&&c.nu-g.nulweg[id]<20*MIN), stand=tegen?duelstand(e,tegen):"";
      if(heeft.length&&rond.length&&rond.every(f=>f.finished||f.finished_provisional)) uit.push({e,soort:"nul",sleutel:`nul:${r.gw}:${t}:${e}`,naar:naarMoment(`nul:${r.gw}:${heeft[0]}`),titel:`Clean sheet voor ${lijstje(heeft.map(id=>S(id).n))}!`,tekst:`${club} hield de nul. ${stand}`.trim()});
      if(kwijt.length) uit.push({e,soort:"nul",sleutel:`nulweg:${r.gw}:${t}:${e}`,naar:naarSpeler(r.gw,kwijt[0]),titel:`Clean sheet weg voor ${lijstje(kwijt.map(id=>S(id).n))}`,tekst:`${club} kreeg toch een goal tegen. ${stand}`.trim()}); }
    /* Uitschieters van je andere spelers. Zijn het er meer tegelijk, dan kiest kies() de grootste. */
    for(const [id,x] of team.p.filter(q=>!q[2]&&klaar(S(q[0]).t)&&punten(q[0])>=(q[1]?12:9)).sort((a,b)=>punten(b[0])-punten(a[0]))){
      const ook=c.leden.filter(o=>o!==e&&g.picks[o]?.p.some(q=>q[0]===id)).length;
      uit.push({e,soort:"spelers",sleutel:`speler:${r.gw}:${id}:${e}`,groep:"speler:"+e,naar:naarSpeler(r.gw,id),titel:x?`${S(id).n} pakt ${pt(punten(id))}`:`${pt(punten(id))} op je bank`,
        tekst:x?(ook?`${ook===1?"Eén andere manager heeft":`${ook} anderen hebben`} hem ook.`:"En jij bent de enige die hem heeft."):`${S(id).n} bleef bij jou aan de kant.`}); }
  }
  spannend(c,uit,h); dagstand(c,uit,score);
  for(const x of c.ingehaald) for(const [e,ik,an,t] of [[x.wint,x.w,x.v,x.verliest],[x.verliest,x.v,x.w,x.wint]])
    uit.push({e,soort:"duel",sleutel:`inhaal:${r.gw}:${x.n}:${e}`,naar:naarDuel(r.gw,e,t),titel:e===x.wint?`Je haalt ${N(t)} in!`:`${N(t)} haalt je in`,
      tekst:`${ik.n} tegen ${an.n}. ${ik.over?`Jij hebt nog ${ik.over===1?"1 speler":`${ik.over} spelers`}`:"Jij bent klaar"}, ${N(t)} ${an.over?`nog ${an.over}`:ik.over?"is klaar":"ook"}.`});
}

/* Na afloop, zodra de uitslag definitief is. */
function uitslag(c,uit){
  const w=c.week, r=c.rondes.find(x=>x.gw===w?.gw); if(!w||w.gw<VANAF||!r||c.nu-Date.parse(r.deadline)>10*24*UUR) return;
  for(const e of c.leden){
    const x=w.per[e]; if(!x) continue; const d=x.duel, a=x.arena;
    if(d) uit.push({e,soort:"uitslag",sleutel:`uitslag:${w.gw}:${e}`,naar:naarDuel(w.gw,e,d.tegen,"arena/stand"),titel:d.uit==="g"?`Gelijk tegen ${N(d.tegen)}`:d.uit==="w"?`Gewonnen van ${N(d.tegen)}!`:`Verloren van ${N(d.tegen)}`,
      tekst:`${d.ik} tegen ${d.ander}.${a?a.plek===1&&a.vorige!==1?" Je bent de nieuwe koploper van de Arena.":` Je staat ${a.plek}e in de Arena.`:""}`});
    const b=x.beker;
    if(b) uit.push({e,soort:"beker",sleutel:`beker:${w.gw}:${e}`,naar:"arena/beker",...(b.door?b.volgende?{titel:`Door in de beker!`,tekst:`${b.ik} tegen ${b.ander}, langs ${N(b.tegen)}. De ${b.volgende[0].toLowerCase()} is in GW${b.volgende[1]}.`}
      :{titel:"Jij wint de Arena-beker!",tekst:`${b.ik} tegen ${b.ander} in de finale tegen ${N(b.tegen)}.`}:{titel:b.volgende?"Je ligt uit de beker":"Finale verloren",tekst:`${b.ik} tegen ${b.ander}. ${N(b.tegen)} ${b.volgende?"gaat door":"wint de beker"}.`})});
    const g=x.gewonnen, p=x.pijnlijk, rec=x.records[0];
    uit.push({e,soort:"prijzen",sleutel:`prijzen:${w.gw}:${e}`,naar:"wrapped",...(rec?{titel:"Je staat op de Recordmuur!",tekst:`${rec}. Bekijk je Wrapped van GW${w.gw}.`}
      :g.length>1?{titel:`${g.length} prijzen voor jou!`,tekst:`${lijstje(g)}. Bekijk je Wrapped.`}:g.length?{titel:`Prijs voor jou: ${g[0]}`,tekst:`Bekijk je Wrapped van GW${w.gw}.`}
      :p.length?{titel:`Pijnlijke prijs: ${p[0]}`,tekst:`Niet om trots op te zijn. Bekijk GW${w.gw} Wrapped.`}:{titel:`GW${w.gw} Wrapped staat klaar`,tekst:"Kijk wie er met de prijzen vandoor ging."})});
    if(w.gw===19) uit.push({e,soort:"prijzen",sleutel:`helft:${e}`,naar:"helft",titel:"Jouw eerste helft staat klaar",tekst:"Je beste week, je chips en wat voor manager je bent."});
  }
}

export function momenten(c){
  const uit=[]; deadline(c,uit);
  /* De stand houden we ook 's nachts bij, voor de tijdlijn. Alleen de meldingen wachten. */
  const h=c.h=c.live&&c.g?.picks?spelstand(c):null; c.ingehaald=h?inhalen(c,h):[]; if(h) nullen(c,h);
  if(h&&wakker(c.nu)) wedstrijden(c,h,uit); if(wakker(c.nu)) uitslag(c,uit); if(wakker(c.nu)) nieuws(c,uit);
  return uit;
}
/* Alleen wat nog niet verstuurd was, en uit een groep hooguit één. */
export function kies(berichten,nieuw){
  const al=new Set(); return berichten.filter(b=>{ if(!nieuw.has(b.sleutel)||b.groep&&al.has(b.groep)) return false; al.add(b.groep); return true; });
}
/* Alles staat aan tenzij je het uitzet, behalve wat hier staat: dat zet je zelf aan, met "aan" achter de naam. */
export const APART=["goal"];
export const wil=(uit,soort)=>APART.includes(soort)?uit.includes(soort+"aan"):!uit.includes(soort);
/* De ronde die nu gespeeld wordt: deadline voorbij, hooguit 6 dagen geleden. */
export const bezigeRonde=(rondes,nu)=>rondes.filter(r=>{ const d=nu-Date.parse(r.deadline); return d>=0&&d<6*24*UUR; }).at(-1)||null;
export const proef=()=>({titel:"Het werkt!",tekst:"Zo ziet een melding van Awards eruit.",naar:"week"});
