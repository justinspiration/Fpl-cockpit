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
    case "rood": return {kop:`Rood voor ${n}`,sub:duel,beeld:hemd("red_cards"),cap,wie:groep(d.w,"Minpunten voor")};
    case "eigen": return {kop:`Eigen doelpunt van ${n}`,sub:duel,beeld:hemd("own_goals"),cap,wie:groep(d.w,"Minpunten voor")};
    case "top": return {kop:`${n} pakt ${pt(d.pt)}`,sub:bonus,beeld:hemd("bonus"),cap,wie:groep(d.w)};
    case "cap": {
      const per=new Map(); for(const [e,,x,naar] of d.w){ const t=d.dnp?naar?`De band gaat naar ${esc(naar)} bij`:"Geen dubbele punten voor":x>2?`${d.pt*x} met de Triple Captain voor`:`${d.pt*x} met de band voor`; per.set(t,[...(per.get(t)||[]),e]); }
      return {kop:d.dnp?`Aanvoerder ${n} speelde niet`:`Aanvoerder ${n}: ${pt(d.pt)}`,sub:d.dnp?"":bonus,beeld:["hemd",d.c||"","C"],cap:new Set(),wie:[...per].map(([t,l])=>[t,eerst(l),d.dnp?"pijn":"goed"])};
    }
    case "wis": return {kop:`${n} valt in bij ${hem(d.e)}`,sub:`Automatische wissel voor ${esc(d.voor)}, ${pt(d.pt)}`,beeld:["wie",[d.e]],cap,wie:[]};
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
/* Reacties per teken, in de vaste volgorde: [[teken, [manager, …]]]. */
export const perTeken=r=>TEKENS.map(([k])=>[k,r.filter(x=>x[1]===k).map(x=>x[0])]).filter(x=>x[1].length);
/* Een tik: dezelfde nog een keer haalt hem weg, een andere vervangt hem. */
export const tik=(r,ik,k)=>{ const was=r.find(x=>x[0]===ik)?.[1]; return {nieuw:was===k?null:k,r:[...r.filter(x=>x[0]!==ik),...(was===k?[]:[[ik,k]])]}; };
export const heel=x=>Array.isArray(x?.momenten)&&Array.isArray(x.weken)&&x.momenten.every(m=>typeof m.s==="string"&&m.d&&Array.isArray(m.r)&&Number.isFinite(Date.parse(m.t)));

/* ── Het scherm ── */
const PAD="/rest/v1/rpc/arena_tijdlijn", STUK=15;
export function maakTijdlijn(o){
  const {esc,knop,N,isIk,mini,T,iconen}=o, DATA=new Map(), ST={gw:null,laatst:null,open:null,meer:STUK,duelopen:false,fout:"",stuk:false,bezig:new Set(),nieuw:new Set()}; let loopt=null, klok=0, op=0;
  const z={timeZone:"Europe/Amsterdam"}, uur=t=>new Date(t).toLocaleTimeString("nl-NL",{...z,hour:"2-digit",minute:"2-digit"}), dag=t=>new Date(t).toLocaleDateString("nl-NL",{...z,weekday:"long",day:"numeric",month:"long"});
  /* De laatste stand staat er bij verversen meteen weer. */
  try{ const x=JSON.parse(localStorage.awLijn||"null"); if(heel(x)&&Date.now()-x.op<864e5){ DATA.set(x.gw,x); ST.laatst=x.gw; } }catch{}
  const nu=()=>DATA.get(ST.gw??ST.laatst), ctx=x=>({N,is:isIk,esc,gw:x.gw});
  const mij=d=>[d.e,d.o,...(d.w||[]).map(x=>x[0]),...(d.aw||[]).map(x=>x[0])].some(isIk);
  const kop=(e,cap)=>`<span class="tl-k${isIk(e)?" n-ik":""}">${mini(e)}${cap?"<i>C</i>":""}</span>`;
  const beeld=([soort,a,t])=>soort==="hemd"?`<span class="tl-hemd">${T.hemd(a,"")}<i class="${t==="C"?"n-c":""}">${t==="C"?"C":T.teken1(t)}</i></span>`:`<span class="tl-duo n${a.length}">${a.map(e=>mini(e)).join("")}</span>`;
  const wieRij=([t,l,k],cap)=>`<li class="${k?"n-"+k:""}"><span>${t}</span><span class="tl-wie"><span class="tl-ks">${l.map(e=>kop(e,cap.has(e))).join("")}</span><b>${l.length>3?`${rijtje(l.slice(0,2).map(e=>isIk(e)?"jij":N(e)).concat(`${l.length-2} anderen`))}`:rijtje(l.map(e=>isIk(e)?"jij":N(e)))}</b></span></li>`;
  const balk=(m,x,eerste)=>{ if(m.weg&&!m.r.length) return ""; const mijn=m.r.find(r=>isIk(r[0]))?.[1], dicht=x.dicht||m.weg, open=!dicht&&(ST.open===m.s||eerste&&!mijn&&ST.open!=="-"+m.s), per=perTeken(m.r);
    const pil=([k,l])=>{ const t=TEKENS.find(q=>q[0]===k), wie=[...l].sort((a,b)=>isIk(b)-isIk(a)), lees=`${t[2]}: ${rijtje(wie.map(e=>isIk(e)?"jij":N(e)))}`;
      return dicht?`<span class="tl-pil" role="img" aria-label="${lees}"><u>${t[1]}</u><span class="tl-ks">${wie.map(e=>kop(e)).join("")}</span></span>`
        :knop(`tlr:${m.s}|${k}`,`<u>${t[1]}</u><span class="tl-ks">${wie.map(e=>kop(e)).join("")}</span>`,"tl-pil",`aria-pressed="${k===mijn}" aria-label="${lees}"`); };
    return `<div class="tl-r"><div>${per.map(pil).join("")}${dicht?"":knop(`tlopen:${m.s}`,iconen.lach,"tl-plus",`aria-expanded="${open}" aria-label="Reageer"`)}</div>${m.weg?"":knop(`tldeel:${m.s}`,iconen.deel,"tl-deel",'aria-label="Deel dit moment"')}</div>
      ${open?`<div class="tl-bak" role="group" aria-label="Kies je reactie">${TEKENS.map(([k,t,n])=>knop(`tlr:${m.s}|${k}`,t,"",`aria-label="${n}" aria-pressed="${k===mijn}"`)).join("")}</div>`:""}${ST.fout&&ST.foutBij===m.s?`<p class="tl-fout" role="alert">${esc(ST.fout)}</p>`:""}${ST.tip===m.s?tip():""}`; };
  /* Net gereageerd en nog geen meldingen: dan vertellen we waarom ze leuk zijn. */
  const tip=()=>{ const t=o.tip?.(); return t?`<div class="tl-tip"><p><b>${t.kop}</b>${t.tekst}</p>${knop(t.doe,t.knop,"tl-aan")}${knop("tltipweg",iconen.kruis,"tl-tipx",'aria-label="Niet meer tonen"')}</div>`:""; };
  const item=(m,x,eerste)=>{ const v=verhaal(m.d,ctx(x)); if(!v) return "";
    return `<li class="tl-i${m.weg?" n-weg":""}${mij(m.d)?" n-mij":""}${ST.nieuw.has(m.s)?" n-vers":""}" data-tl="${esc(m.s)}">${beeld(v.beeld)}<div class="tl-b"><h4>${v.kop}</h4>${m.d.z?"":`<time datetime="${esc(m.t)}">${uur(m.t)}</time>`}
      ${v.sub||m.weg?`<p>${m.weg?"<em>Telt niet meer.</em> ":""}${v.sub}</p>`:""}${v.stand?`<ol class="tl-top">${v.stand.map(([e,n],i)=>`<li><i>${1+v.stand.findIndex(q=>q[1]===n)}</i>${mini(e)}<span>${isIk(e)?"Jij":N(e)}</span><b>${n}</b></li>`).join("")}</ol>`:""}
      ${v.wie.length&&!m.weg?`<ul class="tl-w">${v.wie.map(w=>wieRij(w,v.cap)).join("")}</ul>`:""}</div><div class="tl-voet">${balk(m,x,eerste)}</div></li>`; };
  const rijen=x=>{ let vorige=""; const eerste=x.momenten.find(m=>!m.weg)?.s;
    return x.momenten.slice(0,ST.meer).map(m=>{ const d=dag(m.t), k=d===vorige?"":`<li class="tl-dag"><h3>${d}</h3></li>`; vorige=d; return k+item(m,x,m.s===eerste); }).join(""); };
  const leeg=()=>`<div class="blk tl-leeg"><h3>${ST.stuk?"De tijdlijn laadt niet":"Hier komt de tijdlijn"}</h3><p>${ST.stuk?"We proberen het vanzelf opnieuw.":"Zodra er gespeeld wordt, zie je hier elke goal, kaart en inhaalactie die iemand in de league raakt. En je kunt erop reageren."}</p></div>`;
  const laden=()=>`<ol class="tl tl-laad" aria-hidden="true">${'<li class="tl-i"><span class="tl-hemd"></span><div class="tl-b"><i></i><i></i></div></li>'.repeat(4)}</ol>`;
  function inhoud(){
    const x=nu(); if(!x) return ST.stuk||op?leeg():laden(); if(!x.momenten.length) return leeg();
    const i=x.weken.indexOf(x.gw), pijl=(d,g,t)=>knop(`tlgw:${g??""}`,d,"",`aria-label="${t}"${g==null?" disabled":""}`);
    return `${x.weken.length>1?`<div class="wk tl-wk" role="group" aria-label="Gameweek van de tijdlijn">${pijl(iconen.links,x.weken[i+1],"Vorige gameweek")}<span aria-live="polite">GW${x.gw}</span>${pijl(iconen.rechts,x.weken[i-1],"Volgende gameweek")}</div>`:""}
      <ol class="tl">${rijen(x)}</ol>${x.momenten.length>ST.meer?knop("tlmeer",`Toon ouder (${x.momenten.length-ST.meer})`,"tl-meer"):""}${x.dicht?`<p class="tl-dicht">Reageren op GW${x.gw} kan niet meer. De nieuwe gameweek is begonnen.</p>`:""}`;
  }
  /* Het verloop van één duel, compact en zonder reacties. */
  function verloop(a,b,gw){
    const x=DATA.get(gw); if(!x) return ""; const l=x.momenten.filter(m=>!m.weg&&inDuel(m.d,a,b)); if(!l.length) return "";
    const kort=ST.duelopen?l:l.slice(0,5), rij=m=>{ const v=verhaal(m.d,ctx(x)), wie=[...new Set([...(m.d.w||[]),...(m.d.aw||[])].filter(q=>[a,b].includes(q[0])).map(q=>q[0]))];
      const van=w=>v.wie.find(q=>q[1].includes(w)), t=m.d.w?rijtje(wie.map(e=>`${(van(e)?.[0]||"").toLowerCase()} ${isIk(e)?"jou":N(e)}`)):v.sub;
      return `<li>${beeld(m.d.w?v.beeld:["wie",v.beeld[1]])}<div><b>${v.kop}</b><small>${t.charAt(0).toUpperCase()+t.slice(1)}</small></div>${m.d.z?"":`<time datetime="${esc(m.t)}">${uur(m.t)}</time>`}</li>`; };
    return `<section class="blk tl-duel"><h3>Zo loopt het duel</h3><ol>${kort.map(rij).join("")}</ol>${l.length>5?knop("tlduel",ST.duelopen?"Toon minder":`Toon alle ${l.length} momenten`,"tl-meer"):""}</section>`;
  }
  /* Op Week: het laatste moment, met de weg naar de rest. */
  function laatste(){
    const x=DATA.get(ST.laatst), m=x&&!x.dicht&&x.momenten.find(q=>!q.weg); if(!m) return ""; const v=verhaal(m.d,ctx(x)); if(!v) return ""; const n=m.r.length;
    return knop("blad:arena/live",`${beeld(v.beeld)}<span><b>${v.kop}</b><small>${n?`${perTeken(m.r).map(([k])=>EMOJI[k]).join("")} ${n===1?"1 reactie":`${n} reacties`}`:v.sub||"Wat vind jij ervan?"}</small></span><em>Tijdlijn</em>`,"tl-kaart");
  }
  const vul=(id,f)=>{ const el=document.getElementById(id); if(!el) return; const h=f(el); if(el._h===h) return; const a=el.contains(document.activeElement)&&document.activeElement.dataset.nx; el.innerHTML=el._h=h;
    if(a) (el.querySelector(`[data-nx="${CSS.escape(a)}"]`)||el.querySelector(`[data-tl="${CSS.escape((a.split(/:(.*)/s)[1]||"").split("|")[0])}"] .tl-plus`))?.focus({preventScroll:true}); };
  const teken=()=>{ vul("nxlijn",inhoud); vul("nxverloop",el=>verloop(el.dataset.a,el.dataset.b,+el.dataset.gw)); vul("nxlaatst",laatste); };
  const neem=x=>{ const was=DATA.get(x.gw); ST.nieuw=new Set(was?x.momenten.filter(m=>!was.momenten.some(q=>q.s===m.s)).map(m=>m.s):[]);
    /* Loopt er nog een eigen tik, dan blijft die staan tot de server hem kent. */
    if(was) for(const m of x.momenten) if(ST.bezig.has(m.s)) m.r=was.momenten.find(q=>q.s===m.s)?.r||m.r;
    DATA.set(x.gw,x); if(x.gw===Math.max(...x.weken)){ ST.laatst=x.gw; try{ localStorage.awLijn=JSON.stringify({...x,op:Date.now()}); }catch{} } };
  const roep=async data=>{ const m=await o.stemMod(); let x; if(m.sessie()?.access_token) try{ x=await m.alsIk(PAD,data); }catch(e){ if(data.actie==="reageer") throw e; }
    x??=await m.vraag(PAD,data); if(!heel(x)) throw Error("Onvolledige tijdlijn"); return x; };
  async function haal(gw=null){ try{ const x=await roep(gw?{ronde:gw}:{}); ST.stuk=false; if(x.gw==null){ op=Date.now(); return; } neem(x); }catch{ ST.stuk=true; } op=Date.now(); }
  const zichtbaar=()=>["nxlijn","nxverloop","nxlaatst"].some(id=>document.getElementById(id));
  async function ververs(){
    clearTimeout(klok); if(!zichtbaar()||document.hidden) return; teken();
    if(Date.now()-op>2e4){ loopt??=haal(ST.gw).finally(()=>{ loopt=null; }); await loopt; teken(); }
    const el=document.getElementById("nxverloop"), g=el&&+el.dataset.gw; if(g&&!DATA.has(g)&&nu()?.weken.includes(g)){ const x=await roep({ronde:g}).catch(()=>null); if(x) DATA.set(g,x); teken(); }
    clearTimeout(klok); klok=setTimeout(ververs,3e4);
  }
  document.addEventListener("visibilitychange",()=>{ if(!document.hidden) ververs(); });

  async function reageer(s,k){
    const x=nu(), m=x?.momenten.find(q=>q.s===s), ik=o.ik(); if(!m||x.dicht||ST.bezig.has(s)) return; if(!ik||!o.ingelogd()) return o.inlog();
    const was=m.r, t=tik(m.r,ik,k); m.r=t.r; ST.open=t.nieuw?"-"+s:ST.open; ST.fout=""; ST.bezig.add(s); ST.nieuw.clear(); teken();
    const pil=t.nieuw&&document.querySelector(`[data-tl="${CSS.escape(s)}"] .tl-pil[aria-pressed=true] u`);
    if(!o.rustig()) pil?.animate?.([{transform:"scale(.4)"},{transform:"scale(1.5) rotate(-9deg)",offset:.55},{transform:"none"}],{duration:380,easing:"cubic-bezier(.2,1.2,.4,1)"});
    try{ const y=await roep({actie:"reageer",moment:s,reactie:t.nieuw}); ST.bezig.delete(s); neem(y); if(t.nieuw) ST.tip=s; }
    catch(e){ ST.bezig.delete(s); m.r=was; ST.foutBij=s; ST.fout=/inloggen|Log/.test(e.message)?"Log opnieuw in om te reageren.":/afgesloten|bestaat|gekoppelde/.test(e.message)?e.message+".":"Je reactie kwam niet aan. Probeer het nog eens."; }
    ST.nieuw.clear(); teken();
  }
  /* Eén moment als staande afbeelding, voor in de groepsapp. */
  async function deel(s,el){
    const x=nu(), m=x?.momenten.find(q=>q.s===s), v=m&&verhaal(m.d,{...ctx(x),is:()=>false}); if(!v||ST.deelt) return; ST.deelt=1; el.disabled=true; let kloon;
    try{
      ST.bestand=ST.bestand?.s===s&&ST.bestand.r===JSON.stringify(m)?ST.bestand:null;
      if(!ST.bestand){ kloon=document.createElement("div"); kloon.className="nx tl-kloon"; const wie=(l,c)=>l.map(e=>`<span class="tl-k">${mini(e)}${c?.has(e)?"<i>C</i>":""}</span>`).join("");
        kloon.innerHTML=`<div class="tl-beeld"><small>De FPL-Arena, GW${x.gw}</small>${beeld(v.beeld)}<b>${v.kop}</b><p>${v.sub}</p>${v.stand?`<ol class="tl-top">${v.stand.map(([e,n],i)=>`<li><i>${1+v.stand.findIndex(q=>q[1]===n)}</i>${mini(e)}<span>${N(e)}</span><b>${n}</b></li>`).join("")}</ol>`:""}<ul class="tl-w">${v.wie.map(([t,l,k])=>`<li class="${k?"n-"+k:""}"><span>${t}</span><span class="tl-ks">${wie(l,v.cap)}</span></li>`).join("")}</ul>${m.r.length?`<div class="tl-r"><div>${perTeken(m.r).map(([k,l])=>`<span class="tl-pil"><u>${EMOJI[k]}</u><span class="tl-ks">${wie(l)}</span></span>`).join("")}</div></div>`:""}</div>`;
        document.body.append(kloon); await Promise.all([...kloon.querySelectorAll("img")].map(i=>i.decode().catch(()=>{})));
        const lib=await import("https://cdn.jsdelivr.net/npm/html-to-image@1.11.11/+esm"), blob=await lib.toBlob(kloon.firstElementChild,{pixelRatio:1080/405,width:405,height:506}); if(!blob) throw Error("geen beeld");
        ST.bestand={s,r:JSON.stringify(m),f:new File([blob],"arena-moment.png",{type:"image/png"})}; }
      const f=ST.bestand.f; if(navigator.canShare?.({files:[f]})) await navigator.share({files:[f],title:"De FPL-Arena"}); else { const a=document.createElement("a"); a.href=URL.createObjectURL(f); a.download=f.name; a.click(); }
    }catch(e){ if(e?.name!=="AbortError"){ ST.foutBij=s; ST.fout=e?.name==="NotAllowedError"&&ST.bestand?"Klaar. Tik nog een keer op delen.":"Delen lukt nu niet. Maak een schermafbeelding."; teken(); } }
    finally{ kloon?.remove(); ST.deelt=0; el.disabled=false; }
  }
  /* Geeft true terug als de tik voor de tijdlijn was. */
  function doe(act,arg,el){
    if(act==="tlr"){ const [s,k]=arg.split("|"); reageer(s,k); }
    else if(act==="tlopen"){ ST.nieuw.clear(); ST.open=el.getAttribute("aria-expanded")==="true"?"-"+arg:arg; teken(); }
    else if(act==="tlmeer"){ ST.nieuw.clear(); ST.meer+=30; teken(); } else if(act==="tlduel"){ ST.duelopen=!ST.duelopen; teken(); } else if(act==="tldeel") deel(arg,el);
    else if(act==="tltipweg"){ ST.tip=null; o.tipWeg(); teken(); }
    else if(act==="tlgw"){ if(arg){ ST.gw=+arg===ST.laatst?null:+arg; ST.meer=STUK; op=0; ververs(); } } else return false;
    return true;
  }
  /* html: meteen gevuld met wat we al weten, zodat er bij het openen niets verspringt. */
  const vak=(id,h,extra="")=>`<div id="${id}"${extra}>${h}</div>`;
  return {ververs,doe,lijn:()=>vak("nxlijn",inhoud()),laatste:()=>vak("nxlaatst",laatste()),duel:(a,b,gw)=>vak("nxverloop",verloop(a,b,gw),` data-a="${a}" data-b="${b}" data-gw="${gw}"`)};
}
