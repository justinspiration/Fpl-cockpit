/* De standen van de awards-app: de league (Seizoen > Stand) en de Arena (Arena > Stand).
   Eén vorm voor allebei: de top drie op het podium, daaronder een rij per manager.
   Eerst de pure kant (getest in tests/test_next_stand.mjs), daarna het scherm. */

const weken=A=>Object.keys(A?.duels||{}).map(Number).sort((a,b)=>a-b);
const telt=d=>d.gespeeld&&!d.voorlopig&&d.b;
/* De Arena-stand na een eerdere gameweek, opgeteld uit de duels. De plek komt uit arena.json, dus met dezelfde regels bij een gelijke stand. */
export function standNa(A,g){
  if(!g||g>=A.laatste_gw) return A.tabel.map(r=>({...r,entry:String(r.entry)}));
  const st={}; for(const r of A.tabel) st[r.entry]={entry:String(r.entry),gespeeld:0,w:0,g:0,v:0,voor:0,tegen:0,vorm:[]};
  for(const x of weken(A)) if(x<=g) for(const d of A.duels[x]) if(telt(d)) for(const [e,v,t] of [[d.a,d.sa,d.sb],[d.b,d.sb,d.sa]]){
    const r=st[e]; if(!r) continue; const u=d.winnaar==null||d.winnaar===""?"G":String(d.winnaar)===String(e)?"W":"V"; r.gespeeld++; r.voor+=v; r.tegen+=t; r[u.toLowerCase()]++; r.vorm.push(u); }
  const pl=A.plekken?.[g]||{}, pv=A.plekken?.[g-1]||{};
  return Object.values(st).map(r=>({...r,punten:r.w*3+r.g,saldo:r.voor-r.tegen,plek:pl[r.entry],plek_vorige:pv[r.entry]})).sort((a,b)=>(a.plek||99)-(b.plek||99)||b.punten-a.punten||b.saldo-a.saldo);
}
/* Alle duels van één manager tot en met een gameweek, met zijn grootste zege en zwaarste nederlaag. */
export function duelsVan(A,e,tot=Infinity){
  const l=weken(A).filter(g=>g<=tot).flatMap(g=>A.duels[g].filter(d=>telt(d)&&[String(d.a),String(d.b)].includes(e)).map(d=>{ const t=String(d.a)===e; return {gw:g,tegen:String(t?d.b:d.a),x:t?d.sa:d.sb,y:t?d.sb:d.sa}; }));
  const uiterste=(f,k)=>l.filter(f).sort((p,q)=>k*((q.x-q.y)-(p.x-p.y)))[0]||null;
  return {duels:[...l].reverse(),zege:uiterste(d=>d.x>d.y,1),verlies:uiterste(d=>d.x<d.y,-1),gem:l.length?l.reduce((s,d)=>s+d.x,0)/l.length:null};
}

const CHIP={bboost:"Bench Boost",freehit:"Free Hit",wildcard:"Wildcard","3xc":"Triple Captain",manager:"Assistent-manager"};
export function maakStand(o){
  const {A,knop,svg,mini,foto,N,isIk,esc,iconen}=o, min=n=>String(n).replace("-","−"), plus=n=>n>0?"+"+n:min(n), ST={gw:null,klok:0,week:false};
  const zet=v=>!v?"":`<u class="${v>0?"op":"neer"}"><span class="sr">${v>0?"omhoog":"omlaag"} </span>${svg(v>0?iconen.op:iconen.neer)}${Math.abs(v)}</u>`;
  const vorm=l=>`<span class="sd-vorm" aria-hidden="true">${l.slice(-4).map(u=>`<s class="n-${u.toLowerCase()}">${u}</s>`).join("")}</span>`;
  /* r = {e, plek, punten, sub, zet, vorm} */
  const naam=r=>r.e?N(r.e):esc(r.naam);
  const podium=(l,act,beeld)=>`<div class="sd-pod">${l.map((r,i)=>knop(act+r.e,`${r.e?foto(r.plek===1?beeld:"staand",r.e):""}<span><i>${r.plek??""}</i><b>${naam(r)}</b><strong>${min(r.punten)}</strong><small>${r.sub}</small></span>`,`n-p${i+1}${isIk(r.e)?" n-ik":""}`,`aria-haspopup="dialog"${r.e?"":" disabled"} data-sd="${r.e}" aria-label="${r.plek}. ${naam(r)}, ${r.punten} punten"`)).join("")}</div>`;
  const rijen=(l,act)=>`<ol class="pl-lijst sd-lijst${l[0]?.vorm?"":" n-kort"}">${l.map(r=>`<li data-sd="${r.e}">${knop(act+r.e,`<i>${r.plek??"-"}</i>${r.e?mini(r.e):"<em></em>"}<span><b>${naam(r)}${zet(r.zet)}</b><small>${r.sub}</small></span>${r.vorm?vorm(r.vorm):""}<strong>${min(r.punten)}</strong>`,isIk(r.e)?"n-ik":"",`aria-haspopup="dialog"${r.e?"":" disabled"}`)}</li>`).join("")}</ol>`;
  const blok=(l,act,beeld)=>podium(l.slice(0,3).map(r=>({...r,sub:r.kort??r.sub})),act,beeld)+rijen(l.slice(3),act);

  /* ── League ── */
  function league(lees){
    const {rijen:R,gw,voorlopig}=lees(ST.week), kop=`<div class="sd-kop"><div class="n-sub klein" role="group" aria-label="Welke stand">${[["0","Totaal"],["1","Deze week"]].map(([k,t])=>knop("sdweek:"+k,t,"",`aria-pressed="${(k==="1")===ST.week}"`)).join("")}</div><small>${gw?`${ST.week?"":"Na "}GW${gw}${voorlopig?", loopt nog":""}`:""}</small></div>`;
    if(!R.length) return `<div class="nx sd">${kop}<p class="n-vp">Voor deze gameweek is er nog geen stand.</p></div>`;
    const top=R[0], l=R.map(r=>{ const d=top.punten-r.punten, af=d?`${d} achter ${r.e&&top.e?N(top.e):"de koploper"}`:"", w=ST.week?r.chip?CHIP[r.chip]||esc(r.chip):"":Number.isFinite(r.week)?`${plus(r.week)} deze week`:"";
      return {...r,naam:r.team,zet:ST.week?0:r.verschil,af,w}; });
    return `<div class="nx sd">${kop}${podium(l.slice(0,3).map(r=>({...r,sub:r.w})),"man:",ST.week&&!voorlopig?"juich":"staand")}${rijen(l.slice(3).map(r=>({...r,sub:[r.af,r.w].filter(Boolean).join(", ")})),"man:")}</div>`;
  }

  /* ── Arena ── */
  const START=()=>A.start_gw||1, nu=()=>ST.gw&&ST.gw>=START()&&ST.gw<A.laatste_gw?ST.gw:A.laatste_gw;
  function inhoud(){
    const g=nu(), begon=g>=START(), t=begon?standNa(A,g):A.tabel.map(r=>({...r,entry:String(r.entry)}));
    const l=t.map(r=>({e:r.entry,plek:begon?r.plek:"",punten:r.punten,vorm:begon?r.vorm||[]:null,zet:begon&&r.plek_vorige?r.plek_vorige-r.plek:0,kort:begon?`${r.w} gewonnen`:"",sub:begon?`${r.w} van ${r.gespeeld} gewonnen${r.g?`, ${r.g} gelijk`:""}`:"Nog niet gespeeld"}));
    const pijl=(d,i,x,z)=>knop("sdgw:"+d,svg(i),"n-pijl",`aria-label="${x}"${z?" disabled":""}`);
    return `${begon&&A.laatste_gw>START()?`<div class="sd-tijd" role="group" aria-label="Stand na gameweek">${pijl(-1,iconen.links,"Een gameweek eerder",g<=START())}<b aria-live="polite">Na GW${g}</b>${pijl(1,iconen.rechts,"Een gameweek later",g>=A.laatste_gw)}${knop("sdspeel",`${svg(ST.klok?"M8 5v14M16 5v14":"M8 5.500v13l10-6.500z",ST.klok?"":"n-vol")}${ST.klok?"Pauze":"Speel af"}`,"n-speel")}</div>`:""}
      ${begon?"":`<p class="n-vp">De eerste ronde begint in GW${START()}.</p>`}${blok(l,"arman:","juich")}`;
  }
  const arena=()=>(A.tabel||[]).length?`<div class="nx sd" id="sdarena">${inhoud()}</div>`:`<div class="nx"><p class="n-vp">De Arena heeft nog geen gespeelde duels.</p></div>`;
  const plekken=el=>new Map([...el.querySelectorAll("[data-sd]")].map(x=>[x.dataset.sd,x.getBoundingClientRect()]));
  /* De rijen schuiven van hun oude naar hun nieuwe plek. */
  function teken(){
    const el=document.getElementById("sdarena"); if(!el) return stop(); const was=plekken(el), f=el.contains(document.activeElement)&&document.activeElement.dataset.nx; el.innerHTML=inhoud();
    if(f) (el.querySelector(`[data-nx="${CSS.escape(f)}"]:not(:disabled)`)||el.querySelector(".n-speel"))?.focus({preventScroll:true});
    if(o.rustig()) return;
    for(const x of el.querySelectorAll("[data-sd]")){ const a=was.get(x.dataset.sd), b=x.getBoundingClientRect(), pod=!!x.closest(".sd-pod"); if(!a) continue;
      if(pod!==(a.height>100)) x.animate([{opacity:0},{opacity:1}],{duration:260}); else if(Math.abs(a.top-b.top)+Math.abs(a.left-b.left)>1) x.animate([{transform:`translate(${a.left-b.left}px,${a.top-b.top}px)`},{transform:"none"}],{duration:520,easing:"cubic-bezier(.16,1,.3,1)"}); }
  }
  function stop(){ clearTimeout(ST.klok); ST.klok=0; }
  function stap(){ if(!document.getElementById("sdarena")) return stop(); const g=nu(); if(g>=A.laatste_gw){ stop(); ST.gw=null; return teken(); } ST.gw=g+1; ST.klok=setTimeout(stap,1000); teken(); }
  function speel(){
    if(ST.klok){ stop(); return teken(); }
    for(const r of A.tabel) for(const s of ["staand","juich"]) new Image().src=`img/${s}/${r.entry}.webp`;
    if(nu()>=A.laatste_gw) ST.gw=START(); ST.klok=setTimeout(stap,1000); teken();
  }
  /* Eén manager in de Arena: zijn cijfers, zijn uitschieters en al zijn duels. */
  function man(e){
    const g=nu(), r=standNa(A,g).find(x=>x.entry===e)||{}, p=duelsVan(A,e,g), uit=(k,d)=>d?knop(`duel:${e},${d.tegen}|${d.gw}`,`<span><small>${k}</small><b>${d.x}-${d.y} tegen ${N(d.tegen)}</b></span><small>GW${d.gw}</small>${svg(iconen.rechts)}`):"";
    return `<div class="vel sd-man"><header>${mini(e)}<h2>${isIk(e)?"Jij":N(e)} in de Arena</h2>${knop("vel-dicht",svg(iconen.kruis),"x",'aria-label="Sluiten"')}</header><div class="knoppen">
      <div class="sd-drie"><p><b>${r.plek?r.plek+"e":"-"}</b>met ${r.punten??0} ${r.punten===1?"punt":"punten"}</p><p><b>${r.w??0}-${r.g??0}-${r.v??0}</b>winst, gelijk, verlies</p><p><b>${p.gem==null?"-":p.gem.toFixed(1).replace(".",",")}</b>gemiddeld per duel</p></div>
      ${p.zege||p.verlies?`<div class="sd-uit">${uit("Grootste zege",p.zege)}${uit("Zwaarste nederlaag",p.verlies)}</div>`:""}
      ${p.duels.length?`<h3>Alle duels</h3><ol class="sd-duels">${p.duels.map(d=>`<li>${knop(`duel:${e},${d.tegen}|${d.gw}`,`<small>GW${d.gw}</small>${mini(d.tegen)}<b>${N(d.tegen)}</b><span class="sd-vorm"><s class="n-${d.x>d.y?"w":d.x<d.y?"v":"g"}">${d.x>d.y?"W":d.x<d.y?"V":"G"}</s></span><strong>${d.x}-${d.y}</strong>`)}</li>`).join("")}</ol>`:`<p class="n-vp">Nog geen duel gespeeld.</p>`}
      <div class="acties">${knop("man:"+e,isIk(e)?"Bekijk je team":`Bekijk het team van ${N(e)}`,"wit")}${knop("sdkast:"+e,isIk(e)?"Je trofeeën":`Trofeeën van ${N(e)}`)}</div></div></div>`;
  }
  function doe(act,arg){
    if(act==="sdweek"){ ST.week=arg==="1"; return true; }
    if(act==="sdgw"){ stop(); const g=nu()+ +arg; ST.gw=g>=A.laatste_gw?null:Math.max(START(),g); return teken(); }
    if(act==="sdspeel") return speel();
  }
  return {league,arena,man,doe,stop};
}
