/* De live tijdlijn van de Arena, met reacties. De momenten komen van de server (supabase/functions/arena-melding/tijdlijn.mjs);
   hier staat hoe ze klinken en eruitzien. Eerst de pure kant (getest in tests/test_next_tijdlijn.mjs), daarna het scherm. */

export const TEKENS=[["lach","😂","Grappig"],["huil","😭","Pijnlijk"],["vuur","🔥","Sterk"],["dood","💀","Ik ga stuk"],["clown","🤡","Clown"],["klap","👏","Applaus"]];
const EMOJI=Object.fromEntries(TEKENS.map(([k,t])=>[k,t]));
export const rijtje=l=>l.length<2?l.join(""):l.slice(0,-1).join(", ")+" en "+l.at(-1);
const pt=n=>`${n} ${Math.abs(n)===1?"punt":"punten"}`;

/* Wat staat er bij een moment? {kop, sub, wie:[[label, [manager, …], toon]], beeld:["hemd", club, teken] | ["wie", [manager, …]], cap:Set}.
   N geeft de naam van een manager, is(e) zegt of jij dat bent. Namen zijn al veilig voor de pagina, esc doet dat voor spelers. */
export function verhaal(d,{N,is,esc=x=>x,gw}){
  const n=esc(d.n||""), Nm=e=>is(e)?"Jij":N(e), hem=e=>is(e)?"jou":N(e), eerst=l=>[...l].sort((a,b)=>is(b[0]||b)-is(a[0]||a));
  const duel=d.thuis?esc(`${d.thuis} ${d.st[0]}-${d.st[1]} ${d.uit}`):"", hemd=t=>["hemd",d.c||"",t];
  const groep=(w,goed="Punten voor")=>{ const van=s=>eerst(w.filter(x=>x[1]===s)).map(x=>x[0]);
    return [[goed,van("h"),"goed"],["Op de bank bij",van("b"),""],["Verkocht door",van("v"),"pijn"]].filter(x=>x[1].length).map(([t,l,k])=>[t,l,t==="Minpunten voor"?"pijn":k]); };
  const cap=new Set([...(d.w||[]),...(d.aw||[])].filter(x=>x[1]==="h"&&x[2]>1).map(x=>x[0])), bonus=d.nb?"De bonus moet nog komen":"";
  switch(d.k){
    case "goal": return {kop:d.x===3?`Hattrick van ${n}`:d.x>1?`${n} scoort de ${d.x}e`:`${n} scoort`,sub:duel+(d.a?`, assist van ${esc(d.a.n)}`:""),beeld:hemd("goals_scored"),cap,
      wie:d.a&&d.aw?.length?[...groep(d.w,"Goal voor"),...groep(d.aw,"Assist voor").map(([t,l,k])=>[t==="Assist voor"?t:`${esc(d.a.n)}: ${t.toLowerCase()}`,l,k])]:groep(d.w,"Goal voor")};
    case "assist": return {kop:`Assist van ${n}`,sub:duel,beeld:hemd("assists"),cap,wie:groep(d.w,"Assist voor")};
    case "penmis": return {kop:`${n} mist een penalty`,sub:duel,beeld:hemd("penalties_missed"),cap,wie:groep(d.w,"Minpunten voor")};
    case "penred": return {kop:`${n} stopt een penalty`,sub:duel,beeld:hemd("penalties_saved"),cap,wie:groep(d.w)};
    case "nul": return {kop:`Clean sheet voor ${n}`,sub:duel,beeld:hemd("clean_sheets"),cap,wie:groep(d.w)};
    case "rood": return {kop:`Rood voor ${n}`,sub:duel,beeld:hemd("red_cards"),cap,wie:groep(d.w,"Minpunten voor")};
    case "eigen": return {kop:`Eigen doelpunt van ${n}`,sub:duel,beeld:hemd("own_goals"),cap,wie:groep(d.w,"Minpunten voor")};
    case "top": return {kop:`${n} pakt ${pt(d.pt)}`,sub:bonus,beeld:hemd("bonus"),cap,wie:groep(d.w)};
    case "cap": {
      const per=new Map(); for(const [e,,x,naar] of d.w){ const t=d.dnp?naar?`De band gaat naar ${esc(naar)} bij`:"Geen dubbele punten voor":x>2?`${d.pt*x} met de Triple Captain voor`:`${d.pt*x} met de band voor`; per.set(t,[...(per.get(t)||[]),e]); }
      return {kop:d.dnp?`Aanvoerder ${n} speelde niet`:`Aanvoerder ${n}: ${pt(d.pt)}`,sub:d.dnp?"":bonus,beeld:["hemd",d.c||"","C"],cap:new Set(),wie:[...per].map(([t,l])=>[t,eerst(l),d.dnp?"pijn":"goed"])};
    }
    case "wis": return {kop:`${n} valt in bij ${hem(d.e)}`,sub:`Automatische wissel voor ${esc(d.voor)}, ${pt(d.pt)}`,beeld:["wie",[d.e]],cap,wie:[]};
    case "ruil": { const veel=d.l.length>1, w=d.l.map(x=>`${esc(x[3])} voor ${esc(x[1])}`), straf=d.straf?`${pt(d.straf)} straf`:"", b=["wie",[d.e]];
      if(d.chip) return {kop:`${Nm(d.e)} speelt de ${d.chip==="freehit"?"Free Hit":"Wildcard"}`,sub:`Nieuw: ${rijtje(d.l.map(x=>esc(x[3])))}`,beeld:b,cap,wie:[]};
      return {kop:veel?`${Nm(d.e)} wisselde ${d.l.length} keer`:`${Nm(d.e)} haalde ${w[0]}`,sub:[veel&&w.join(", "),straf].filter(Boolean).join(", "),beeld:b,cap,wie:[]}; }
    case "inhaal": return {kop:`${Nm(d.e)} haalt ${hem(d.o)} in`,sub:`${d.st[0]} tegen ${d.st[1]} in ${is(d.e)||is(d.o)?"jullie":"hun"} duel`,beeld:["wie",[d.e,d.o]],cap,wie:[]};
    case "duel": return {kop:d.st[0]===d.st[1]?`${rijtje(eerst([d.e,d.o]).map(Nm))} spelen gelijk`:`${Nm(d.e)} wint van ${hem(d.o)}`,sub:`${d.st[0]} tegen ${d.st[1]}`,beeld:["wie",[d.e,d.o]],cap,wie:[]};
    case "dag": { const top=eerst(d.top.filter(x=>x[1]===d.top[0][1])).map(x=>x[0]), veel=top.length>1;
      return {kop:d.einde?`${rijtje(top.map(Nm))} ${veel?"winnen":"wint"} GW${gw}`:`${rijtje(top.map(Nm))} ${veel?"staan":"staat"} bovenaan na ${d.dag}`,sub:"",beeld:["wie",top.slice(0,2)],cap,wie:[],stand:d.top.slice(0,3)}; }
  }
  return null;
}
/* Raakt het moment een van deze twee, en maakt het verschil in hun duel? Wat voor allebei even zwaar telt, valt weg. */
export function inDuel(d,a,b){
  if(d.k==="dag") return false; if(d.e) return [a,b].includes(d.e)&&(!d.o||[a,b].includes(d.o));
  const f=e=>[d.w,d.aw].map(w=>{ const x=(w||[]).find(q=>q[0]===e); return x?x[1]+(x[2]||""):""; }).join("|");
  return f(a)!==f(b);
}
/* Van losse momenten naar rijen: één rij per speler per wedstrijd, met alles wat hij daar deed. De rest blijft los.
   Geeft [{f, thuis, uit, st, t, spelers:[rij]} | {ruil:[moment], t} | {los:moment, t}], het nieuwste bovenaan. Een rij is {p, n, c, d:{daad: aantal},
   w, ms:[momenten, oudste eerst], bij, weg}. bij = de assist bij een goal die zelf ook een rij heeft: reageren doe je daar. */
const DAAD={goal:"goals_scored",assist:"assists",penmis:"penalties_missed",penred:"penalties_saved",rood:"red_cards",eigen:"own_goals",nul:"clean_sheets"};
export function rijen(momenten,fixture=()=>null){
  const uit=[], per=new Map(), later=[];
  const wedstrijd=(f,m,kop)=>{ let s=per.get(f); if(!s){ s={f,...kop,t:m.t,spelers:[]}; per.set(f,s); uit.push(s); } return s; };
  const zet=(s,m,{p,n,c,w,daad,bij=false})=>{ let r=s.spelers.find(x=>x.p===p); if(!r) s.spelers.push(r={p,n,c,d:{},w:null,ms:[],bij:true,weg:true});
    if(!m.weg){ r.weg=false; if(daad) r.d[daad]=(r.d[daad]||0)+1; } if(!r.w||r.leeg&&!m.weg){ r.w=w||[]; r.leeg=m.weg; } if(!bij){ r.bij=false; r.ms.unshift(m); } };
  for(const m of momenten){
    const d=m.d; if(d.k==="ruil"){ const s=uit.find(x=>x.ruil); if(s) s.ruil.push(m); else uit.push({ruil:[m],t:m.t}); continue; }
    if(["cap","top"].includes(d.k)&&!d.dnp){ later.push(m); continue; } if(!DAAD[d.k]||d.f==null){ uit.push({los:m,t:m.t}); continue; }
    const s=wedstrijd(d.f,m,{thuis:d.thuis,uit:d.uit,st:d.st}), eigen=d.w?.length||!d.aw?.length;
    if(eigen) zet(s,m,{p:d.p,n:d.n,c:d.c,w:d.w,daad:DAAD[d.k]});
    if(d.a&&d.aw?.length) zet(s,m,{p:d.a.p,n:d.a.n,c:d.c,w:d.aw,daad:"assists",bij:!!eigen});
  }
  /* Een speler met veel punten of een aanvoerder die klaar is: dat staat al in zijn rij. Heeft hij er nog geen, dan komt die er. */
  for(const m of later){ const d=m.d, s=uit.find(x=>x.spelers?.some(r=>r.p===d.p)), r=s?.spelers.find(r=>r.p===d.p);
    if(r){ if(!r.bij) r.ms.push(m); else { r.bij=false; r.ms=[m]; } continue; } const f=fixture(d.c); if(!f){ uit.push({los:m,t:m.t}); continue; }
    zet(wedstrijd(f.f,m,f),m,{p:d.p,n:d.n,c:d.c,w:d.w}); }
  return uit.sort((a,b)=>Date.parse(b.t)-Date.parse(a.t));
}
/* Alle reacties op een rij, één per manager: zijn nieuwste telt. */
export const samen=ms=>{ const m=new Map(); for(const x of ms) for(const [e,k] of x.r) m.set(e,k); return [...m]; };
/* Reacties per teken, in de vaste volgorde: [[teken, [manager, …]]]. */
export const perTeken=r=>TEKENS.map(([k])=>[k,r.filter(x=>x[1]===k).map(x=>x[0])]).filter(x=>x[1].length);
/* Een tik: dezelfde nog een keer haalt hem weg, een andere vervangt hem. */
export const tik=(r,ik,k)=>{ const was=r.find(x=>x[0]===ik)?.[1]; return {nieuw:was===k?null:k,r:[...r.filter(x=>x[0]!==ik),...(was===k?[]:[[ik,k]])]}; };
export const heel=x=>Array.isArray(x?.momenten)&&Array.isArray(x.weken)&&x.momenten.every(m=>typeof m.s==="string"&&m.d&&Array.isArray(m.r)&&Number.isFinite(Date.parse(m.t)));

/* Het nieuwste moment van een speler: zijn goal, zijn assist (die kan bij een goal horen) of zijn clean sheet. */
export const zoekMoment=(l,k,id)=>l.filter(m=>!m.weg&&(m.d.k===k&&m.d.p===id||k==="assist"&&m.d.a?.p===id)).sort((a,b)=>Date.parse(b.t)-Date.parse(a.t))[0]||null;

/* Waar vragen we op Week je mening over? Loopt de ronde, dan het nieuwste. Daarna eerst jouw duel, de weekwinnaar en de aanvoerder
   die de meesten hadden, dan waar anderen al op reageerden. Hooguit vijf, en van elke speler één. */
export function stapel(l,ik,loopt){
  const uit=[], op=new Set(), zwaar=d=>[...(d.w||[]),...(d.aw||[])].filter(q=>q[1]!=="b").length, van=d=>d.k==="duel"||d.k==="inhaal"?d.k+[d.e,d.o].sort().join("-"):d.p?"p"+d.p:null;
  const rang=m=>{ const d=m.d; return d.k==="duel"&&[d.e,d.o].includes(ik)?0:d.k==="dag"?1:d.k==="cap"?2:3; };
  const kan=l.filter(m=>!m.weg&&!["wis","assist","ruil"].includes(m.d.k)&&(m.d.k!=="dag"||loopt||m.d.einde));
  kan.sort((a,b)=>loopt?Date.parse(b.t)-Date.parse(a.t):rang(a)-rang(b)||b.r.length-a.r.length||zwaar(b.d)-zwaar(a.d));
  for(const m of kan){ const k=van(m.d); if(k&&op.has(k)) continue; if(k) op.add(k); uit.push(m); if(uit.length===5) break; }
  /* Reageerde je al op een ander moment van dezelfde speler, dan vragen we het niet nog eens. Behalve live: een tweede goal is nieuw. */
  return uit.filter(m=>!l.some(q=>(q.s===m.s||!loopt&&van(m.d)&&van(q.d)===van(m.d))&&q.r.some(x=>x[0]===ik)));
}

/* ── Het scherm ── */
const PAD="/rest/v1/rpc/arena_tijdlijn", STUK=8;
export function maakTijdlijn(o){
  const {esc,knop,N,isIk,mini,T,iconen}=o, DATA=new Map(), ST={gw:null,laatst:null,open:null,meer:STUK,mij:false,duelopen:false,fout:"",stuk:false,bezig:new Set(),nieuw:new Set(),wat:null,over:new Set()}; let loopt=null, klok=0, op=0;
  const z={timeZone:"Europe/Amsterdam"}, uur=t=>new Date(t).toLocaleTimeString("nl-NL",{...z,hour:"2-digit",minute:"2-digit"}), dag=t=>new Date(t).toLocaleDateString("nl-NL",{...z,weekday:"long",day:"numeric",month:"long"});
  /* De laatste stand staat er bij verversen meteen weer. */
  try{ const x=JSON.parse(localStorage.awLijn||"null"); if(heel(x)&&Date.now()-x.op<864e5){ DATA.set(x.gw,x); ST.laatst=x.gw; } }catch{}
  const nu=()=>DATA.get(ST.gw??ST.laatst), ctx=x=>({N,is:isIk,esc,gw:x.gw});
  const mij=d=>[d.e,d.o,...(d.w||[]).map(x=>x[0]),...(d.aw||[]).map(x=>x[0])].some(isIk);
  const kop=(e,cap)=>`<span class="tl-k${isIk(e)?" n-ik":""}">${mini(e)}${cap?"<i>C</i>":""}</span>`;
  const beeld=([soort,a,t])=>soort==="hemd"?`<span class="tl-hemd">${T.hemd(a,"")}<i class="${t==="C"?"n-c":""}">${t==="C"?"C":T.teken1(t)}</i></span>`:`<span class="tl-duo n${a.length}">${a.map(e=>mini(e)).join("")}</span>`;
  /* Reageren gaat per rij. Had je al gereageerd, dan pas je die aan, anders krijgt het nieuwste moment hem. */
  const doelMoment=ms=>[...ms].reverse().find(m=>m.r.some(r=>isIk(r[0])))||[...ms].reverse().find(m=>!m.weg&&!["cap","top"].includes(m.d.k))||ms.at(-1);
  const RIJ=new Map(), sleutelVan=ms=>ms[0].s;
  const pillen=(ms,s,dicht)=>{ const r=samen(ms), mijn=r.find(x=>isIk(x[0]))?.[1]; return perTeken(r).map(([k,l])=>{ const t=TEKENS.find(q=>q[0]===k), wie=[...l].sort((a,b)=>isIk(b)-isIk(a)), lees=`${t[2]}: ${rijtje(wie.map(e=>isIk(e)?"jij":N(e)))}`, h=`<u>${t[1]}</u><span class="tl-ks">${wie.slice(0,wie.length>3?2:3).map(e=>kop(e)).join("")}</span>${wie.length>3?`<b>+${wie.length-2}</b>`:""}`;
      return dicht?`<span class="tl-pil" role="img" aria-label="${lees}">${h}</span>`:knop(`tlr:${s}|${k}`,h,"tl-pil",`aria-pressed="${k===mijn}" aria-label="${lees}"`); }).join(""); };
  /* Drie tekens die bij het moment passen. Eén tik en je reactie staat er. */
  const SNEL={rood:["dood","lach","huil"],penmis:["dood","lach","clown"],eigen:["clown","dood","huil"],inhaal:["vuur","clown","klap"],duel:["klap","lach","huil"],dag:["klap","vuur","clown"],ruil:["klap","clown","lach"],nul:["klap","vuur","huil"]};
  const snel=ms=>{ const d=(ms.findLast?.(m=>!m.weg)||ms.at(-1)).d; return d.k==="cap"&&(d.dnp||d.pt<4)?["clown","huil","dood"]:SNEL[d.k]||["vuur","huil","lach"]; };
  /* Onderkant van een rij: de reacties en de knoppen om er zelf een te geven. */
  const voet=(ms,x)=>{ const s=sleutelVan(ms), dicht=x.dicht||ms.every(m=>m.weg), open=ST.open===s, mijn=samen(ms).find(r=>isIk(r[0]))?.[1], p=pillen(ms,s,dicht); RIJ.set(s,ms);
    const al=perTeken(samen(ms)).map(q=>q[0]), kies=dicht||mijn||open?[]:snel(ms).filter(k=>!al.includes(k)).slice(0,Math.max(0,3-al.length)), weg=dicht&&ms.every(m=>m.weg);
    const vlug=kies.map(k=>{ const t=TEKENS.find(q=>q[0]===k); return knop(`tlr:${s}|${k}`,`<u>${t[1]}</u>`,"tl-pil tl-snel",`aria-label="Reageer met ${t[2]}"`); }).join("");
    const plus=weg?"":knop(`tlopen:${s}`,dicht?iconen.deel:iconen.lach,"tl-plus",`aria-expanded="${open}" aria-label="${dicht?"Delen":"Alle reacties en delen"}"`);
    return `${p||vlug||plus?`<div class="tl-r">${p}${vlug}${plus}</div>`:""}${open?`<div class="tl-bak" role="group" aria-label="Kies je reactie">${dicht?"":TEKENS.map(([k,t,n])=>knop(`tlr:${s}|${k}`,t,"",`aria-label="${n}" aria-pressed="${k===mijn}"`)).join("")}${knop(`tldeel:${s}`,dicht?`${iconen.deel}Deel dit moment`:iconen.deel,"tl-deel",'aria-label="Deel dit moment"')}</div>`:""}${ST.fout&&ST.foutBij===s?`<p class="tl-fout" role="alert">${esc(ST.fout)}</p>`:""}${ST.tip===s?tip():""}`; };
  /* De reacties bij één moment, voor op een andere pagina. */
  const los=s=>{ const x=DATA.get(+s.split(":")[1]), m=x?.momenten.find(q=>q.s===s); return m?`<div class="tl-elders" data-tl="${esc(s)}">${voet([m],x)}</div>`:""; };
  /* Waar gaat het deze week het meest over? Pas vanaf drie reacties. */
  const druk=x=>{ const m=[...x.momenten].filter(q=>!q.weg&&q.r.length>2).sort((a,b)=>b.r.length-a.r.length)[0], v=m&&verhaal(m.d,ctx(x)); return v?knop(`tlnaar:${m.s}`,`${beeld(v.beeld)}<span><small>Meest besproken</small><b>${v.kop}</b></span><em>${perTeken(m.r).map(([k])=>EMOJI[k]).join("")}<b>${m.r.length}</b></em>`,"tl-druk",`aria-label="Meest besproken: ${v.kop}, ${m.r.length} reacties"`):""; };
  /* Net gereageerd en nog geen meldingen: dan vertellen we waarom ze leuk zijn. */
  const tip=()=>{ const t=o.tip?.(); return t?`<div class="tl-tip"><p><b>${t.kop}</b>${t.tekst}</p>${knop(t.doe,t.knop,"tl-aan")}${knop("tltipweg",iconen.kruis,"tl-tipx",'aria-label="Niet meer tonen"')}</div>`:""; };
  /* Wie heeft hem, en wat betekent dat voor jou? De teams van nu gaan voor, want daar zitten wissels al in. */
  const bezit=(r,x)=>{ const w=T.week(x.gw), h=[], b=[], v=r.w.filter(q=>q[1]==="v").map(q=>q[0]); let n=0;
    if(w) for(const t of w.teams){ const q=t.lijst.find(p=>p.id===r.p); if(q) (q.x?h:b).push([t.e,q.x]); n++; } else for(const [e,s,k] of r.w) if(s!=="v") (s==="h"?h:b).push([e,k||0]);
    const eerst=l=>l.sort((p,q)=>isIk(q[0])-isIk(p[0])||q[1]-p[1]); return {h:eerst(h),b:eerst(b),v:v.sort((p,q)=>isIk(q)-isIk(p)).map(e=>[e,0]),n}; };
  const daden=r=>Object.values(DAAD).filter(k=>r.d[k]).map(k=>[k,r.d[k]]);
  const spelerRij=(r,x)=>{ const z=bezit(r,x), pt=T.punten(x.gw,r.p), ik=l=>l.find(q=>isIk(q[0])), mh=ik(z.h), alle=z.n>2&&z.h.length===z.n, caps=z.h.filter(q=>q[1]>1).length;
    /* Het grote getal zijn de punten van de speler, ernaast staat wat dat in jouw duel doet. */
    const tg=o.tegen?.(x.gw), zij=tg&&z.h.find(q=>q[0]===tg), net=((mh?.[1]||0)-(zij?.[1]||0))*(pt||0);
    const [soort,wat]=tg&&(mh||zij)&&pt!=null?net?[net>0?"n-goed":"n-pijn",`${net>0?"+":"\u2212"}${Math.abs(net)} in je duel`]:mh&&zij?["","voor allebei"]:["","in je duel"]:mh?["n-goed",mh[1]>1?`x${mh[1]} voor jou`:"voor jou"]:ik(z.b)?["n-zit","op je bank"]:ik(z.v)?["n-pijn","verkocht"]:["",pt===1?"punt":"punten"];
    const groep=(t,l)=>l.length?`<span class="tl-gr"><small>${t}</small><span class="tl-ks">${l.map(([e,k])=>kop(e,k>1)).join("")}</span></span>`:"", onder=r.bij?"":voet(r.ms,x), s=r.bij?"":sleutelVan(r.ms);
    const icoon=daden(r).map(([k,n])=>`<i>${T.teken1(k)}${n>1?n:""}</i>`).join(""), lees=[...daden(r).map(([k,n])=>T.telNaam(k,n)),...(pt==null?[]:[`${pt} ${pt===1?"punt":"punten"}, ${wat}`])].join(", ");
    return `<li class="tl-i${r.weg?" n-weg":""}${r.ms.some(m=>ST.nieuw.has(m.s))?" n-vers":""}"${s?` data-tl="${esc(s)}"`:""}>${knop(`speler:${r.p}|${x.gw}`,`${T.hemd(r.c||"","")}<b class="tl-n"><span>${esc(r.n)}</span>${icoon}</b><span class="tl-pt ${r.weg?"":soort}"><b>${pt??"-"}</b>${wat}</span>`,"tl-kop",`aria-haspopup="dialog" aria-label="${esc(r.n)}: ${r.weg?"telt niet meer":lees}"`)}
      <div class="tl-wie">${r.weg?"<small>Telt niet meer</small>":alle?`<small>Iedereen heeft hem${caps?`, ${caps} keer aanvoerder`:""}</small>`:groep("Heeft",z.h)+groep("Bank",z.b)+groep("Verkocht",z.v)}</div>${onder}</li>`; };
  const losRij=(m,x)=>{ const v=verhaal(m.d,ctx(x)); if(!v) return ""; const onder=voet([m],x), extra=v.stand?v.stand.map(([e,n])=>`${isIk(e)?"Jij":N(e)} ${n}`).join(", "):v.wie.map(([t,l])=>`${t} ${rijtje(l.map(e=>isIk(e)?"jou":N(e)))}`).join(". ");
    return `<li class="tl-i tl-los${m.weg?" n-weg":""}${ST.nieuw.has(m.s)?" n-vers":""}" data-tl="${esc(m.s)}">${beeld(v.beeld)}<div><b class="tl-n">${v.kop}</b><small>${m.weg?"Telt niet meer. ":""}${[v.sub,extra].filter(Boolean).join(". ")}</small></div>${onder?`<div class="tl-onder">${onder}</div>`:""}</li>`; };
  /* Wie wisselde wie, en wat leverde het op? Een tik opent de wissels van die manager. */
  const ruilRij=(m,x)=>{ const d=m.d, onder=voet([m],x), s=o.saldo?.(d.e,x.gw), regels=d.chip?[verhaal(d,ctx(x)).sub]:d.l.map(q=>`${esc(q[3])} <i>voor ${esc(q[1])}</i>`), bij=d.chip?d.chip==="freehit"?"Free Hit":"Wildcard":d.straf?`${pt(d.straf)} straf`:"";
    return `<li class="tl-i tl-ruil${ST.nieuw.has(m.s)?" n-vers":""}" data-tl="${esc(m.s)}">${knop(`ruil:${d.e}`,`${mini(d.e)}<span><b class="tl-n"><span>${isIk(d.e)?"Jij":N(d.e)}</span>${bij?`<em>${bij}</em>`:""}</b>${regels.map(t=>`<small>${t}</small>`).join("")}</span>${s==null?"":`<span class="tl-pt ${s>0?"n-goed":s<0?"n-pijn":""}"><b>${s>0?"+":s<0?"\u2212":""}${Math.abs(s)}</b></span>`}`,"tl-kop",'aria-haspopup="dialog"')}${onder?`<div class="tl-onder">${onder}</div>`:""}</li>`; };
  const status=(s,x)=>{ const f=T.week(x.gw)?.bron.wedstrijden.find(q=>q.id===s.f), st=f?.sh!=null?[f.sh,f.sa]:s.st; return `<header><b>${esc(s.thuis)}</b><strong>${st[0]}-${st[1]}</strong><b>${esc(s.uit)}</b><small${f?.st===1?' class="n-nu"':""}>${f?.st===1?`${f.min||0}'`:f?.st===2||!f&&x.dicht?"Afgelopen":""}</small></header>`; };
  function blokken(x){
    let vorige=""; RIJ.clear(); const fx=c=>{ const f=T.week(x.gw)?.bron.wedstrijden.find(q=>q.h===c||q.a===c); return f&&{f:f.id,thuis:f.h,uit:f.a,st:[f.sh??0,f.sa??0]}; };
    const raakt=r=>{ const z=bezit(r,x); return [...z.h,...z.b,...z.v].some(q=>isIk(q[0])); };
    const l=rijen(x.momenten,fx).map(b=>b.ruil?(k=>k.length?{...b,ruil:k}:null)(b.ruil.filter(m=>!ST.mij||mij(m.d)).sort((p,q)=>isIk(q.d.e)-isIk(p.d.e))):b.los?!ST.mij||mij(b.los.d)?b:null:(k=>k.length?{...b,spelers:k}:null)(b.spelers.filter(r=>(!r.weg||r.ms.some(m=>m.r.length))&&(!ST.mij||raakt(r))))).filter(Boolean);
    if(!l.length) return `<p class="tl-dicht">${ST.mij?"Nog niets over jouw spelers.":"Nog geen momenten."}</p>`;
    const h=l.slice(0,ST.meer).map(b=>{ const d=dag(b.t), k=d===vorige?"":`<h3 class="tl-dag">${d}</h3>`; vorige=d;
      return k+(b.ruil?`<section class="tl-wed"><header><b>Transfers voor GW${x.gw}</b>${b.ruil.some(m=>o.saldo?.(m.d.e,x.gw)!=null)?'<small class="tl-sal">Saldo</small>':""}</header><ul>${b.ruil.map(m=>ruilRij(m,x)).join("")}</ul></section>`:b.los?`<ul class="tl-wed">${losRij(b.los,x)}</ul>`:`<section class="tl-wed" aria-label="${esc(b.thuis)} tegen ${esc(b.uit)}">${status(b,x)}<ul>${b.spelers.map(r=>spelerRij(r,x)).join("")}</ul></section>`); }).join("");
    return h+(l.length>ST.meer?knop("tlmeer",`Toon ouder (${l.length-ST.meer})`,"tl-meer"):"");
  }
  const leeg=()=>`<div class="blk tl-leeg"><h3>${ST.stuk?"De tijdlijn laadt niet":"Hier komt de tijdlijn"}</h3><p>${ST.stuk?"We proberen het vanzelf opnieuw.":"Zodra er gespeeld wordt, zie je hier elke goal, kaart en inhaalactie die iemand in de league raakt. En je kunt erop reageren."}</p></div>`;
  const laden=()=>`<div class="tl-laad" aria-hidden="true">${'<div class="tl-wed"><i></i><i></i><i></i></div>'.repeat(3)}</div>`;
  function inhoud(){
    const x=nu(); if(!x) return ST.stuk||op?leeg():laden(); if(!x.momenten.length) return leeg();
    const i=x.weken.indexOf(x.gw), pijl=(d,g,t)=>knop(`tlgw:${g??""}`,d,"",`aria-label="${t}"${g==null?" disabled":""}`);
    return `<div class="tl-bar" data-nxgw="${x.gw}">${x.weken.length>1?`<div class="wk" role="group" aria-label="Gameweek van de tijdlijn">${pijl(iconen.links,x.weken[i+1],"Vorige gameweek")}<span aria-live="polite">GW${x.gw}</span>${pijl(iconen.rechts,x.weken[i-1],"Volgende gameweek")}</div>`:`<b>GW${x.gw}</b>`}<div role="group" aria-label="Welke momenten">${[[0,"Alles"],[1,"Over mij"]].map(([k,t])=>knop("tlmij:"+k,t,"",`aria-pressed="${ST.mij===!!k}"`)).join("")}</div></div>
      ${ST.mij?"":druk(x)}${blokken(x)}${x.dicht?`<p class="tl-dicht">Reageren op GW${x.gw} kan niet meer. De nieuwe gameweek is begonnen.</p>`:""}`;
  }
  /* Op Week: één moment tegelijk, één tik en je krijgt het volgende. Pas na je eigen keuze zie je die van de anderen. */
  function wat(el){
    const g=+el.dataset.gw, x=DATA.get(g), ik=o.ik(); if(!x||x.dicht||!ik) return ""; const net=ST.wat&&x.momenten.find(m=>m.s===ST.wat), l=stapel(x.momenten,ik,el.dataset.loopt==="1").filter(m=>!ST.over.has(m.s)&&m!==net), m=net||l[0]; ST.vraag=m?.s;
    if(!m) return druk(x); const v=verhaal(m.d,ctx(x)); if(!v) return "";
    const r=m.r.filter(q=>!isIk(q[0])).map(q=>q[0]), mijn=m.r.find(q=>isIk(q[0]))?.[1], n=l.length+(net?1:0);
    const extra=v.stand?v.stand.map(([e,p])=>`${isIk(e)?"Jij":N(e)} ${p}`).join(", "):v.wie.slice(0,1).map(([t,w])=>`${t} ${rijtje(w.map(e=>isIk(e)?"jou":N(e)))}`).join("");
    return `<section class="blk wt" aria-label="Reageer op de week"><header><h3>Wat vind jij?</h3>${net?"":knop(`tlwv:${m.s}`,n>1?`Volgende${iconen.rechts}`:"Overslaan","wt-v",`aria-label="${n>1?"Volgend moment":"Overslaan"}"`)}</header>
      <div class="wt-m" data-wt="${esc(m.s)}">${beeld(v.beeld)}<div><b>${v.kop}</b><small>${[v.sub,extra].filter(Boolean).join(". ")}</small></div></div>
      ${mijn&&net?`<div class="wt-r" role="status">${perTeken(m.r).map(([k,w])=>`<span class="tl-pil${k===mijn?" n-ik":""}"><u>${EMOJI[k]}</u><span class="tl-ks">${w.slice(0,w.length>3?2:3).map(e=>kop(e)).join("")}</span>${w.length>3?`<b>+${w.length-2}</b>`:""}</span>`).join("")}</div>`
        :`<div class="wt-k" role="group" aria-label="Kies je reactie">${TEKENS.map(([k,t,n])=>knop(`tlw:${m.s}|${k}`,t,"",`aria-label="${n}"`)).join("")}</div>`}
      <p class="wt-o">${ST.fout&&ST.foutBij===m.s?`<span class="tl-fout" role="alert">${esc(ST.fout)}</span>`:mijn&&net?r.length?"Zo reageerden jullie":"Jij bent de eerste":r.length?`<span class="tl-ks">${r.slice(0,4).map(e=>kop(e)).join("")}</span>${rijtje(r.length>2?[N(r[0]),`${r.length-1} anderen`]:r.map(N))} ${r.length>1?"gingen":"ging"} je voor`:"Nog niemand reageerde"}</p></section>`;
  }
  /* Het volgende moment schuift erin, van rechts. */
  const watVerder=()=>{ ST.wat=null; ST.fout=""; const was=document.querySelector("#nxwat .wt-m"), ga=()=>{ teken(); const el=document.querySelector("#nxwat .wt-m"); if(el&&!o.rustig()) el.animate?.([{transform:"translateX(36px)",opacity:0},{transform:"none",opacity:1}],{duration:260,easing:"cubic-bezier(.2,.8,.2,1)"}); };
    if(!was?.animate||o.rustig()) return ga(); was.animate([{transform:"none",opacity:1},{transform:"translateX(-36px)",opacity:0}],{duration:130,easing:"ease-in",fill:"forwards"}).finished.then(ga,ga); };
  /* Het verloop van één duel, compact en zonder reacties. */
  function verloop(a,b,gw){
    const x=DATA.get(gw); if(!x) return ""; const l=x.momenten.filter(m=>!m.weg&&inDuel(m.d,a,b)); if(!l.length) return "";
    const kort=ST.duelopen?l:l.slice(0,5), rij=m=>{ const v=verhaal(m.d,ctx(x)), wie=[...new Set([...(m.d.w||[]),...(m.d.aw||[])].filter(q=>[a,b].includes(q[0])).map(q=>q[0]))];
      const van=w=>v.wie.find(q=>q[1].includes(w)), t=m.d.w?rijtje(wie.map(e=>`${(van(e)?.[0]||"").toLowerCase()} ${isIk(e)?"jou":N(e)}`)):v.sub;
      return `<li>${beeld(m.d.w?v.beeld:["wie",v.beeld[1]])}<div><b>${v.kop}</b><small>${t.charAt(0).toUpperCase()+t.slice(1)}</small></div>${m.d.z?"":`<time datetime="${esc(m.t)}">${uur(m.t)}</time>`}</li>`; };
    return `<section class="blk tl-duel"><h3>Zo loopt het duel</h3><ol>${kort.map(rij).join("")}</ol>${l.length>5?knop("tlduel",ST.duelopen?"Toon minder":`Toon alle ${l.length} momenten`,"tl-meer"):""}</section>`;
  }
  /* De laatste momenten in het kort, voor op Live. */
  function kort(gw,n){
    const x=DATA.get(gw); if(!x) return ""; const l=x.momenten.filter(m=>!m.weg&&!(m.s===ST.vraag&&document.querySelector("#nxwat .wt"))).slice(0,n); if(!l.length) return "";
    return `<ol class="lv-m">${l.map(m=>{ const v=verhaal(m.d,ctx(x)); if(!v) return ""; const r=perTeken(m.r), wie=v.wie.map(([t,q])=>`${t} ${rijtje(q.map(e=>isIk(e)?"jou":N(e)))}`).slice(0,1)[0]||v.sub; return `<li>${knop("tlnaar:"+m.s,`${beeld(v.beeld)}<p><b>${v.kop}</b><small>${wie}</small></p>${r.length?`<span class="lv-mr">${r.slice(0,3).map(([k])=>EMOJI[k]).join("")}</span>`:m.d.z?"":`<time datetime="${esc(m.t)}">${uur(m.t)}</time>`}`)}</li>`; }).join("")}</ol>`;
  }
  const vul=(id,f)=>{ const el=document.getElementById(id); if(!el) return; const h=f(el); if(el._h===h) return; const a=el.contains(document.activeElement)&&document.activeElement.dataset.nx; el.innerHTML=el._h=h;
    if(a) (el.querySelector(`[data-nx="${CSS.escape(a)}"]`)||el.querySelector(`[data-tl="${CSS.escape((a.split(/:(.*)/s)[1]||"").split("|")[0])}"] .tl-plus`))?.focus({preventScroll:true}); };
  const teken=()=>{ vul("nxlijn",inhoud); vul("nxwat",wat); vul("nxverloop",el=>verloop(el.dataset.a,el.dataset.b,+el.dataset.gw)); o.nieuw?.(); };
  const neem=x=>{ const was=DATA.get(x.gw); ST.nieuw=new Set(was?x.momenten.filter(m=>!was.momenten.some(q=>q.s===m.s)).map(m=>m.s):[]);
    /* Loopt er nog een eigen tik, dan blijft die staan tot de server hem kent. */
    if(was) for(const m of x.momenten) if(ST.bezig.has(m.s)) m.r=was.momenten.find(q=>q.s===m.s)?.r||m.r;
    DATA.set(x.gw,x); if(x.gw===Math.max(...x.weken)){ ST.laatst=x.gw; try{ localStorage.awLijn=JSON.stringify({...x,op:Date.now()}); }catch{} } };
  const roep=async data=>{ const m=await o.stemMod(); let x; if(m.sessie()?.access_token) try{ x=await m.alsIk(PAD,data); }catch(e){ if(data.actie==="reageer") throw e; }
    x??=await m.vraag(PAD,data); if(!heel(x)) throw Error("Onvolledige tijdlijn"); return x; };
  async function haal(gw=null){ try{ const x=await roep(gw?{ronde:gw}:{}); ST.stuk=false; if(x.gw==null){ op=Date.now(); return; } neem(x); }catch{ ST.stuk=true; } op=Date.now(); }
  const zichtbaar=()=>["nxlijn","nxverloop","lvzij","nxruil","nxweeknet","nxwat"].some(id=>document.getElementById(id));
  async function ververs(){
    clearTimeout(klok); if(!zichtbaar()||document.hidden) return; teken();
    if(Date.now()-op>2e4){ loopt??=haal(ST.gw).finally(()=>{ loopt=null; }); await loopt; teken(); }
    const el=document.getElementById("nxverloop"), g=el&&+el.dataset.gw; if(g&&!DATA.has(g)&&nu()?.weken.includes(g)){ const x=await roep({ronde:g}).catch(()=>null); if(x) DATA.set(g,x); teken(); }
    T.ververs(); clearTimeout(klok); klok=setTimeout(ververs,3e4);
  }
  document.addEventListener("visibilitychange",()=>{ if(!document.hidden) ververs(); });

  async function reageer(s,k,los=false){
    const x=DATA.get(+s.split(":")[1]), rij=s, m=(los||RIJ.has(rij))&&x?.momenten.find(q=>q.s===(los?s:doelMoment(RIJ.get(rij)).s)), ik=o.ik(); if(!m||x.dicht||ST.bezig.has(m.s)) return; if(!ik||!o.ingelogd()) return o.inlog();
    s=m.s; const was=m.r, t=tik(m.r,ik,k); m.r=t.r; ST.open=t.nieuw?null:ST.open; ST.fout=""; ST.bezig.add(s); ST.nieuw.clear(); if(los) ST.wat=s; teken();
    const pil=t.nieuw&&document.querySelector(los?"#nxwat .tl-pil.n-ik u":`[data-tl="${CSS.escape(rij)}"] .tl-pil[aria-pressed=true] u`);
    if(los) setTimeout(()=>{ if(ST.wat===s) watVerder(); },1500);
    if(!o.rustig()) pil?.animate?.([{transform:"scale(.4)"},{transform:"scale(1.5) rotate(-9deg)",offset:.55},{transform:"none"}],{duration:380,easing:"cubic-bezier(.2,1.2,.4,1)"});
    if(t.nieuw&&!o.rustig()) plof(pil,EMOJI[t.nieuw]);
    try{ const y=await roep({actie:"reageer",moment:s,reactie:t.nieuw}); ST.bezig.delete(s); neem(y); if(t.nieuw&&!los) ST.tip=rij; }
    catch(e){ ST.bezig.delete(s); m.r=was; if(ST.wat===s) ST.wat=null; ST.foutBij=rij; ST.fout=/inloggen|Log/.test(e.message)?"Log opnieuw in om te reageren.":/afgesloten|bestaat|gekoppelde/.test(e.message)?e.message+".":"Je reactie kwam niet aan. Probeer het nog eens."; }
    ST.nieuw.clear(); teken();
  }
  /* Je teken spat er een keer uit. Alleen voor het oog, dus onzichtbaar voor een schermlezer. */
  function plof(el,teken){ const r=el?.getBoundingClientRect(); if(!r||!document.body.animate) return; const doos=document.createElement("div"); doos.className="nx tl-plof"; doos.setAttribute("aria-hidden","true"); document.body.append(doos);
    for(let i=0;i<9;i++){ const u=document.createElement("span"), hoek=-Math.PI*(.12+.76*i/8), ver=54+(i*37)%52; u.textContent=teken; u.style.cssText=`left:${r.left+r.width/2}px;top:${r.top+r.height/2}px;font-size:${16+(i*5)%12}px`; doos.append(u);
      u.animate([{transform:"translate(-50%,-50%) scale(.4)",opacity:1},{transform:`translate(calc(-50% + ${Math.cos(hoek)*ver}px),calc(-50% + ${Math.sin(hoek)*ver}px)) scale(1.1) rotate(${(i-4)*9}deg)`,opacity:1,offset:.5},{transform:`translate(calc(-50% + ${Math.cos(hoek)*ver*1.2}px),calc(-50% + ${Math.sin(hoek)*ver+46}px)) scale(.8) rotate(${(i-4)*16}deg)`,opacity:0}],{duration:820+i*22,easing:"cubic-bezier(.16,.8,.4,1)",fill:"forwards"}); }
    setTimeout(()=>doos.remove(),1100); }
  /* Eén moment als staande afbeelding, voor in de groepsapp. */
  async function deel(s,el){
    const x=DATA.get(+s.split(":")[1]), rij=s, l=RIJ.get(rij)||[], m=[...l].reverse().find(q=>!q.weg&&q.d.k!=="cap"&&q.d.k!=="top")||l.at(-1), v=m&&verhaal(m.d,{...ctx(x),is:()=>false}); if(!v||ST.deelt) return; ST.deelt=1; el.disabled=true; s=m.s; let kloon;
    try{
      ST.bestand=ST.bestand?.s===s&&ST.bestand.r===JSON.stringify(m)?ST.bestand:null;
      if(!ST.bestand){ kloon=document.createElement("div"); kloon.className="nx tl-kloon"; const wie=(l,c)=>l.map(e=>`<span class="tl-k">${mini(e)}${c?.has(e)?"<i>C</i>":""}</span>`).join("");
        kloon.innerHTML=`<div class="tl-beeld"><small>De FPL-Arena, GW${x.gw}</small>${beeld(v.beeld)}<b>${v.kop}</b><p>${v.sub}</p>${v.stand?`<ol class="tl-top">${v.stand.map(([e,n],i)=>`<li><i>${1+v.stand.findIndex(q=>q[1]===n)}</i>${mini(e)}<span>${N(e)}</span><b>${n}</b></li>`).join("")}</ol>`:""}<ul class="tl-w">${v.wie.map(([t,l,k])=>`<li class="${k?"n-"+k:""}"><span>${t}</span><span class="tl-ks">${wie(l,v.cap)}</span></li>`).join("")}</ul>${m.r.length?`<div class="tl-r"><div>${perTeken(m.r).map(([k,l])=>`<span class="tl-pil"><u>${EMOJI[k]}</u><span class="tl-ks">${wie(l)}</span></span>`).join("")}</div></div>`:""}</div>`;
        document.body.append(kloon); await Promise.all([...kloon.querySelectorAll("img")].map(i=>i.decode().catch(()=>{})));
        const lib=await import("https://cdn.jsdelivr.net/npm/html-to-image@1.11.11/+esm"), blob=await lib.toBlob(kloon.firstElementChild,{pixelRatio:1080/405,width:405,height:506}); if(!blob) throw Error("geen beeld");
        ST.bestand={s,r:JSON.stringify(m),f:new File([blob],"arena-moment.png",{type:"image/png"})}; }
      const f=ST.bestand.f; if(navigator.canShare?.({files:[f]})) await navigator.share({files:[f],title:"De FPL-Arena"}); else { const a=document.createElement("a"); a.href=URL.createObjectURL(f); a.download=f.name; a.click(); }
    }catch(e){ if(e?.name!=="AbortError"){ ST.foutBij=rij; ST.fout=e?.name==="NotAllowedError"&&ST.bestand?"Klaar. Tik nog een keer op delen.":"Delen lukt nu niet. Maak een schermafbeelding."; teken(); } }
    finally{ kloon?.remove(); ST.deelt=0; el.disabled=false; }
  }
  /* Geeft true terug als de tik voor de tijdlijn was. */
  function doe(act,arg,el){
    if(act==="tlr"){ const [s,k]=arg.split("|"); reageer(s,k); }
    else if(act==="tlw"){ const [s,k]=arg.split("|"); reageer(s,k,true); }
    else if(act==="tlwv"){ ST.over.add(arg); watVerder(); }
    else if(act==="tlopen"){ ST.nieuw.clear(); ST.open=el.getAttribute("aria-expanded")==="true"?null:arg; ST.fout=""; teken(); }
    else if(act==="tlnaar"){ const x=DATA.get(+arg.split(":")[1]); if(!x) return true; ST.gw=x.gw===ST.laatst?null:x.gw; ST.mij=false; ST.meer=99; const el2=()=>{ const s=[...RIJ].find(([,ms])=>ms.some(m=>m.s===arg))?.[0]; return s&&document.querySelector(`#nxlijn [data-tl="${CSS.escape(s)}"]`); };
      if(!document.getElementById("nxlijn")) o.naarLijn(); teken(); const li=el2(); li?.scrollIntoView({block:"center",behavior:o.rustig()?"auto":"smooth"}); if(li&&!o.rustig()) li.animate?.([{background:"#7a2a8c"},{background:"#7a2a8c00"}],{duration:1500,easing:"ease-out"}); }
    else if(act==="tlmij"){ ST.nieuw.clear(); ST.mij=arg==="1"; ST.meer=STUK; teken(); }
    else if(act==="tlmeer"){ ST.nieuw.clear(); ST.meer+=20; teken(); } else if(act==="tlduel"){ ST.duelopen=!ST.duelopen; teken(); } else if(act==="tldeel") deel(arg,el);
    else if(act==="tltipweg"){ ST.tip=null; o.tipWeg(); teken(); }
    else if(act==="tlgw"){ if(arg){ ST.gw=+arg===ST.laatst?null:+arg; ST.meer=STUK; op=0; ververs(); } } else return false;
    return true;
  }
  /* De rij van één moment. Een melding kent alleen de speler ("goal:18:430"): dan telt zijn nieuwste. Null zolang hij er nog niet is. */
  function vind(s){
    const [k,g,id]=s.split(":"), x=DATA.get(+g); if(!x){ if(ST.laatst!=null&&+g!==ST.laatst&&ST.gw!==+g){ ST.gw=+g; op=0; ververs(); } return null; }
    const m=x.momenten.find(q=>q.s===s)||zoekMoment(x.momenten,k,+id); if(!m) return null;
    const rij=()=>{ const t=[...RIJ].find(([,ms])=>ms.some(q=>q.s===m.s))?.[0]; return t?document.querySelector(`#nxlijn [data-tl="${CSS.escape(t)}"]`):null; };
    const gw=+g===ST.laatst?null:+g; if(ST.gw!==gw||ST.mij||!rij()){ ST.gw=gw; ST.mij=false; ST.meer=99; teken(); } return rij();
  }
  /* html: meteen gevuld met wat we al weten, zodat er bij het openen niets verspringt. */
  const vak=(id,h,extra="")=>`<div id="${id}"${extra}>${h}</div>`;
  return {ververs,teken,doe,vind,lijn:()=>vak("nxlijn",inhoud()),kort,los,wat:(gw,loopt)=>vak("nxwat","",` data-gw="${gw}" data-loopt="${loopt?1:0}"`),duel:(a,b,gw)=>vak("nxverloop",verloop(a,b,gw),` data-a="${a}" data-b="${b}" data-gw="${gw}"`)};
}
