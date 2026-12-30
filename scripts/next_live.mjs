/* De pagina Live: Nu, Tijdlijn en Stand. Hier staat alles wat er op dit moment gebeurt, en nergens anders.
   Eerst de pure kant (getest in tests/test_next_live.mjs), daarna het scherm. */

/* Waar ligt de naad tussen twee managers? 50 is gelijk, hij schuift naar wie achterstaat en nooit verder dan 15. */
export const naad=(x,y)=>50+Math.max(-15,Math.min(15,(x-y)*.8));
/* De wedstrijden van een week op volgorde van belang: eerst wat nu bezig is, dan wat nog komt. */
export function rooster(wedstrijden){
  const op=l=>[...l].sort((a,b)=>String(a.k).localeCompare(String(b.k))||String(a.h).localeCompare(String(b.h))), straks=op(wedstrijden.filter(f=>f.st===0)), per=new Map();
  for(const f of straks) per.set(f.k,[...(per.get(f.k)||[]),f]);
  return {nu:op(wedstrijden.filter(f=>f.st===1)),straks:[...per].map(([k,l])=>({k,l})),klaar:op(wedstrijden.filter(f=>f.st===2)).reverse()};
}
/* Drie plekken om jou heen: wie staat er net boven en net onder je? */
export const rondom=(l,i,n=3)=>{ const van=Math.max(0,Math.min((i<0?0:i)-Math.floor(n/2),l.length-n)); return l.slice(van,van+n); };

export function maakLive(o){
  const {T,L,P,knop,N,isIk,ik,mini,esc,foto,kleuren,iconen}=o, {zetIn}=o.teams, min=n=>String(n).replace("-","−"), VOOR=new Map();
  /* Welke ronde staat er op Live? De ronde die bezig is, en tussen twee rondes in de laatste uitslag. */
  const ronde=()=>{ const r=o.ronde(); return T.begonnen(r.gw)&&r.paren.length?{gw:r.gw,paren:r.paren.map(p=>[String(p.a),String(p.b)]),loopt:true}:r.vorige?{gw:r.vorige.gw,paren:r.vorige.paren.map(p=>[String(p.a),String(p.b)]),loopt:false}:null; };
  /* Jouw duel staat vooraan, en jij staat links. */
  const reeks=r=>{ const l=[...r.paren].sort((p,q)=>q.some(isIk)-p.some(isIk)); return l.map(([a,b])=>isIk(b)?[b,a]:[a,b]); };
  const nog=t=>[t.speelt&&`${t.speelt} bezig`,t.straks&&`${t.straks} ${t.straks===1?"moet":"moeten"} nog`].filter(Boolean).join(", ")||"Klaar";
  const naar=(a,b,gw)=>`duel:${a},${b}|${gw}`;

  /* Tellen naar de nieuwe stand als er punten bijkomen terwijl je kijkt. */
  const cijfer=(sl,n)=>{ const was=VOOR.get(sl); if(n!=null) VOOR.set(sl,n); return n==null?"":`<span${was!=null&&was!==n?` data-van="${was}" data-naar="${n}"`:""}>${min(n)}</span>`; };
  function held(a,b,gw){
    const S=T.lees(a,b,gw), telt=S&&["bezig","klaar"].includes(S.fase), [x,y]=telt?[S.a.nu,S.b.nu]:[null,null], [ca,cb]=kleuren(a,b);
    const wat=T.mislukt(gw)?"Stand niet op te halen":!S?"De stand wordt opgehaald":S.fase==="klaar"?`Eindstand GW${gw}`:S.fase==="aftrap"?`GW${gw}, begint zo`:T.actief(gw)?"Nu live":`Tussenstand GW${gw}`;
    const kant=(t,e,n,m,r)=>`<span class="lv-c${r?" n-r":""}"><strong class="${n!=null&&n<m?"n-min":""}">${cijfer(`${a}-${b}-${gw}-${e}`,n)}</strong><b>${N(e)}</b><small>${t&&telt&&S.fase!=="klaar"?nog(t):"&nbsp;"}</small></span>`;
    return knop(naar(a,b,gw),`<span class="lv-z n-r"><img src="img/vs/${b}-l.webp" alt="" decoding="sync" draggable="false"></span><span class="lv-z n-l"><img src="img/vs/${a}-r.webp" alt="" decoding="sync" draggable="false"></span><span class="lv-naad"></span><span class="lv-vloer"></span><span class="lv-wat${T.actief(gw)?" n-aan":""}">${wat}</span>${kant(S?.a,a,x,y)}${kant(S?.b,b,y,x,1)}`,"lv-held",
      `style="--a:${ca};--b:${cb};--s:${telt?naad(x,y):50}%" aria-label="Open het duel. ${N(a)}${telt?` ${min(x)}`:""} tegen ${N(b)}${telt?` ${min(y)}`:""}"`);
  }
  const balk=(a,b,gw)=>{ const S=T.lees(a,b,gw), telt=S&&["bezig","klaar"].includes(S.fase), [x,y]=telt?[S.a.nu,S.b.nu]:[null,null], [ca,cb]=kleuren(a,b), s=telt?naad(x,y):50;
    return knop(naar(a,b,gw),`<span class="lv-dr">${mini(a)}<b>${N(a)}</b><strong class="${telt&&x<y?"n-min":""}">${cijfer(`${a}-${b}-${gw}-${a}`,x)}</strong><i></i><strong class="${telt&&y<x?"n-min":""}">${cijfer(`${a}-${b}-${gw}-${b}`,y)}</strong><b class="n-r">${N(b)}</b>${mini(b)}</span><span class="lv-du" aria-hidden="true"><u style="flex:${s};background:${ca}"></u><u style="flex:${100-s};background:${cb}"></u></span>${S&&S.fase!=="klaar"?`<span class="lv-dn"><small>${nog(S.a)}</small><small>${nog(S.b)}</small></span>`:""}`,"lv-duel",`aria-label="Open het duel: ${N(a)}${telt?` ${min(x)}`:""} tegen ${N(b)}${telt?` ${min(y)}`:""}"`); };

  /* Per wedstrijd: links de spelers van de een, rechts die van de ander. */
  const clubs=(f,s)=>`<header>${T.club(f.h)}<strong>${s}</strong>${T.club(f.a,1)}</header>`;
  const erin=(t,f)=>t.lijst.filter(p=>p.t===f.h||p.t===f.a).sort((p,q)=>(q.x>0)-(p.x>0)||q.pt*q.x-p.pt*p.x);
  const kop=(t,h="")=>`<h3 class="lv-t">${t}${h}</h3>`, meer=(sub,t)=>knop("blad:live/"+sub,`${t}${iconen.rechts}`);
  function wedstrijd(f,S){
    const duo=`${S.a.e},${S.b.e}`, kol=t=>{ const l=erin(t,f); return `<div><p>${isIk(t.e)?"Jij":N(t.e)}</p>${l.map(p=>knop(`speler:${p.id}|${S.gw}|${duo}`,`<span><b>${esc(p.n)}</b>${T.band(p)||T.wissel(p)}${T.merken(p)}</span>${T.punt(p)}`,p.x?"":"n-res",`aria-haspopup="dialog" aria-label="${esc(T.zeg(p))}${p.x?"":", op de bank"}"`)).join("")||"<small>Niemand</small>"}</div>`; };
    const leeg=!erin(S.a,f).length&&!erin(S.b,f).length;
    return `<section class="lv-w">${clubs(f,`${f.sh??0}-${f.sa??0}<em>${f.min||0}'</em>`)}${leeg?"":`<div class="lv-tw">${kol(S.a)}${kol(S.b)}</div>`}</section>`;
  }
  function straks(l,S){
    const wie=(t,f)=>{ const s=erin(t,f).filter(p=>p.x); return s.length?`<span>${mini(t.e)}${s.map(p=>esc(p.n)+(p.band?" (C)":"")).join(", ")}</span>`:""; };
    return `<section class="lv-w lv-s">${l.flatMap(({k,l:q})=>q.map((f,i)=>`<div>${i?"<i></i>":`<i class="pv n-st">${T.dag(k)}</i>`}<p><b>${f.h} - ${f.a}</b>${[wie(S.a,f),wie(S.b,f)].join("")}</p></div>`)).join("")}</section>`;
  }
  const anderen=r=>{ const l=reeks(r); return `${kop(ik()&&l[0].some(isIk)?"De andere duels":"Alle duels")}<div class="lv-rij">${l.slice(1).map(([a,b])=>balk(a,b,r.gw)).join("")}</div>`; };
  function deel(){
    const r=ronde(); if(!r) return {held:`<p class="n-vp">Live begint zodra de eerste ronde van start gaat.</p>`,mid:"",zij:""};
    const [a,b]=reeks(r)[0], S=T.lees(a,b,r.gw), w=T.week(r.gw);
    if(T.mislukt(r.gw)&&!w) return {held:held(a,b,r.gw),mid:`<p class="n-vp">De cijfers van GW${r.gw} zijn nu niet op te halen. De app probeert het vanzelf opnieuw.</p>`,zij:""};
    if(!S||!w) return {held:held(a,b,r.gw),mid:`<div class="lv-laad" aria-hidden="true"><i></i><i></i></div>`,zij:`<div class="lv-laad" aria-hidden="true"><i></i></div>`};
    const R=rooster(w.bron.wedstrijden), komt=R.straks.slice(0,2), rest=R.straks.slice(2).reduce((n,x)=>n+x.l.length,0), telt=(p,q)=>erin(S.a,q).length+erin(S.b,q).length-erin(S.a,p).length-erin(S.b,p).length, mom=L.kort(r.gw,3);
    const rust=!R.nu.length&&!r.loopt?o.klaar(r.gw):"";
    return {held:held(a,b,r.gw),
      mid:`${rust}${R.nu.length?kop("Nu bezig")+[...R.nu].sort(telt).map(f=>wedstrijd(f,S)).join(""):""}${komt.length?kop("Straks")+straks(komt,S)+(rest?`<p class="lv-u">Daarna nog ${rest} ${rest===1?"wedstrijd":"wedstrijden"}.</p>`:""):""}`,
      zij:`${anderen(r)}${mom?kop(R.nu.length?"Net gebeurd":"Laatste momenten",meer("lijn","Tijdlijn"))+mom:""}`};
  }
  const vakken=()=>{ const d=deel(); return `<div class="nx lv-nu" data-nxgw="${ronde()?.gw??""}"><div><div id="lvheld">${d.held}</div><div id="lvmid">${d.mid}</div></div><div id="lvzij">${d.zij}</div></div>`; };
  const blad=()=>vakken();

  /* Nieuwe cijfers: de naad schuift, de stand telt op. De rest wordt stil vervangen. */
  const rustig=()=>o.rustig();
  function tel(el){ el?.querySelectorAll("[data-van]").forEach(e=>{ const v=+e.dataset.van, n=+e.dataset.naar; e.removeAttribute("data-van"); if(rustig()) return; const t0=performance.now(), f=t=>{ if(!e.isConnected) return; const q=Math.min(1,Math.max(0,(t-t0)/650)); e.textContent=min(Math.round(v+(n-v)*(1-(1-q)**3))); if(q<1) requestAnimationFrame(f); }; requestAnimationFrame(f); }); }
  function schuif(el,h){ if(!el) return; const was=el.querySelector(".lv-held")?.style.getPropertyValue("--s"); if(!zetIn(el,h)) return; const k=el.querySelector(".lv-held"), na=k?.style.getPropertyValue("--s");
    if(k&&was&&was!==na&&!rustig()){ k.style.setProperty("--s",was); k.getBoundingClientRect(); requestAnimationFrame(()=>k.style.setProperty("--s",na)); } tel(el); }
  function teken(){
    const el=document.getElementById("lvheld"); if(el){ const x=deel(); schuif(el,x.held); zetIn(document.getElementById("lvmid"),x.mid); zetIn(document.getElementById("lvzij"),x.zij); }
  }
  return {blad,teken,ronde,reeks,held,schuif};
}
