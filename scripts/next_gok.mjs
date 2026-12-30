/* De snelle gok: per speeldag één vraag, wie van deze vier haalt vandaag de meeste punten?
   Eerst de regels (puur, getest in tests/test_gok.mjs), daarna hoe het eruitziet. De vragen maakt arena-melding. */

/* Eén punt per goede gok. Een afgelaste dag telt niet mee. */
export function gokStand(gokken){
  const s=new Map(); for(const g of gokken) if(g.uitslag?.length) for(const [e,k] of g.keuzes){ const r=s.get(e)||{e,punten:0,gokken:0}; r.gokken++; if(g.uitslag.includes(k)) r.punten++; s.set(e,r); }
  const l=[...s.values()].sort((a,b)=>b.punten-a.punten||a.gokken-b.gokken); return l.map(r=>({...r,plek:1+l.filter(x=>x.punten>r.punten).length}));
}
/* De vraag die nu telt: open tot de aftrap, bezig, en na de uitslag nog drie dagen. */
export function gokNu(gokken,nu){
  const g=[...gokken].sort((a,b)=>a.dag<b.dag?1:-1)[0]; if(!g) return null; const d=nu-Date.parse(g.dicht);
  return d<0?{g,fase:"open"}:!g.uitslag?d<864e5?{g,fase:"bezig"}:null:d<3*864e5?{g,fase:"klaar"}:null;
}
export const heelGok=x=>Array.isArray(x?.gokken)&&x.gokken.every(g=>g.dag&&g.dicht&&Array.isArray(g.opties)&&Array.isArray(g.keuzes));

const PAD="/rest/v1/rpc/arena_gok", z={timeZone:"Europe/Amsterdam"};
export function maakGok(o){
  const {esc,knop,N,isIk,ik,mini,T,iconen}=o, ST={x:null,op:0,fout:"",bezig:false,klok:0,loopt:null}, pt=n=>n===1?"1 punt":`${n} punten`;
  try{ const x=JSON.parse(localStorage.awGok||"null"); if(heelGok(x)) ST.x=x; }catch{}
  const alle=()=>ST.x?.gokken||[], uur=t=>new Date(t).toLocaleTimeString("nl-NL",{...z,hour:"2-digit",minute:"2-digit"}), dagKey=t=>new Date(t).toLocaleDateString("en-CA",z);
  const dag=t=>dagKey(t)===dagKey(Date.now())?"vandaag":dagKey(t)===dagKey(Date.now()+864e5)?"morgen":new Date(t).toLocaleDateString("nl-NL",{...z,weekday:"long"});
  const rij=l=>l.length<2?l.join(""):l.slice(0,-1).join(", ")+" en "+l.at(-1), eerst=l=>[...l].sort((a,b)=>isIk(b)-isIk(a)), hoofd=e=>`<span class="${isIk(e)?"n-ik":""}">${mini(e)}</span>`;

  function kaart(){
    const q=gokNu(alle(),Date.now()); if(!q) return ""; const {g,fase}=q, mijn=g.keuzes.find(k=>isIk(k[0]))?.[1], open=fase==="open", d=dag(g.dicht), klaar=fase==="klaar";
    const per=id=>eerst(g.keuzes.filter(k=>k[1]===id).map(k=>k[0])), l=open?g.opties:[...g.opties].sort((a,b)=>(g.punten?.[b.id]??0)-(g.punten?.[a.id]??0));
    const vraag=open?`Wie haalt ${d} de meeste punten?`:klaar?`${rij(g.uitslag.map(id=>esc(g.opties.find(x=>x.id===id).n)))||"Afgelast"}${g.uitslag.length?g.uitslag.length>1?" haalden de meeste punten":" haalde de meeste punten":""}`:"Wie haalt de meeste punten?";
    const goed=klaar&&g.uitslag.includes(mijn), sub=open?`Kiezen kan tot ${uur(g.dicht)}`:mijn==null?"Jij koos deze keer niemand":klaar?!g.uitslag.length?"Deze gok telt niet mee":goed?"Goed gegokt, 1 punt voor jou":`Jij koos ${esc(g.opties.find(x=>x.id===mijn)?.n)}`:`Jij koos ${esc(g.opties.find(x=>x.id===mijn)?.n)}`;
    const wie=eerst(g.keuzes.map(k=>k[0]));
    const vakken=open?`<div class="sg-k" role="group" aria-label="Kies een speler">${l.map(p=>knop(`sgkies:${g.dag}|${p.id}`,`${T.hemd(p.c,"")}<b>${esc(p.n)}</b>`,"",`aria-pressed="${p.id===mijn}"`)).join("")}</div>
        <p class="sg-wie">${wie.length?`<span class="sg-h">${wie.map(hoofd).join("")}</span>${wie.length===1&&isIk(wie[0])?"Jij koos als eerste":`${wie.length} ${wie.length===1?"heeft":"hebben"} gekozen`}`:"Nog niemand heeft gekozen"}</p>`
      :`<ol class="sg-l">${l.map(p=>{ const w=per(p.id), win=klaar&&g.uitslag.includes(p.id); return `<li class="${win?"n-win":""}${p.id===mijn?" n-mijn":""}">${T.hemd(p.c,"")}<b>${esc(p.n)}</b><span class="sg-h" role="img" aria-label="${w.length?`Gekozen door ${rij(w.map(e=>isIk(e)?"jou":N(e)))}`:"Door niemand gekozen"}">${w.map(hoofd).join("")}</span><strong>${g.punten?.[p.id]??"-"}</strong></li>`; }).join("")}</ol>`;
    return `<section class="sg sg-${fase}"><header><h3>${vraag}</h3>${knop("sgstand",`Stand${iconen.rechts}`)}<p${goed?' class="n-goed"':""}>${sub}</p></header>${vakken}${ST.fout?`<p class="sg-fout" role="alert">${esc(ST.fout)}</p>`:""}</section>`;
  }
  const stand=()=>{ const l=gokStand(alle()), n=alle().filter(g=>g.uitslag?.length).length;
    return `<div class="vel sd-man sg-vel"><header><h2>Snelle gok</h2>${knop("vel-dicht",iconen.kruis,"x",'aria-label="Sluiten"')}</header><div class="knoppen"><p class="sg-uit">Elke speeldag één vraag. Zit je goed, dan krijg je 1 punt.${n?` Er ${n===1?"is 1 dag":`zijn ${n} dagen`} gespeeld.`:""}</p>
      ${l.length?`<ol class="pl-lijst sg-st">${l.map(r=>`<li class="${isIk(r.e)?"n-ik":""}"><i>${r.plek}</i>${mini(r.e)}<span><b>${N(r.e)}</b><small>${r.punten} van ${r.gokken} goed</small></span><strong>${r.punten}</strong></li>`).join("")}</ol>`:`<p class="n-vp">De stand begint na de eerste speeldag.</p>`}</div></div>`; };
  /* Een regel naar de stand, voor in de Arena. */
  const strook=()=>{ const l=gokStand(alle()); if(!l.length) return ""; const top=l.filter(r=>r.plek===1).map(r=>r.e), mij=l.find(r=>isIk(r.e)); return o.strook("sgstand",top.slice(0,2).map(mini).join(""),"Snelle gok",`${top.length>2?`${top.length} managers staan`:`${rij(top.map(e=>isIk(e)?"Jij":N(e)))} ${top.length>1?"staan":"staat"}`} bovenaan${mij&&mij.plek>1?`, jij bent ${mij.plek}e`:""}`,String(l[0].punten)); };

  const neem=x=>{ ST.x=x; ST.op=Date.now(); try{ localStorage.awGok=JSON.stringify(x); }catch{} };
  const roep=async data=>{ const m=await o.stemMod(); let x; if(m.sessie()?.access_token) try{ x=await m.alsIk(PAD,data); }catch(e){ if(data.actie) throw e; } x??=await m.vraag(PAD,data); if(!heelGok(x)) throw Error("Onvolledige gok"); return x; };
  const teken=()=>{ for(const [id,f] of [["nxgok",kaart],["nxgokst",strook]]) o.zetIn(document.getElementById(id),f()); };
  async function ververs(){
    clearTimeout(ST.klok); if(document.hidden||!document.getElementById("nxgok")&&!document.getElementById("nxgokst")) return; teken();
    if(Date.now()-ST.op>2e4&&!ST.bezig){ ST.loopt??=roep({}).then(x=>{ if(!ST.bezig) neem(x); }).catch(()=>{ ST.op=Date.now(); }).finally(()=>{ ST.loopt=null; }); await ST.loopt; teken(); }
    /* Precies bij de aftrap gaan de keuzes open. */
    const q=gokNu(alle(),Date.now()), rest=q?.fase==="open"?Date.parse(q.g.dicht)-Date.now()+1500:Infinity; clearTimeout(ST.klok); ST.klok=setTimeout(()=>{ if(rest<=45e3) ST.op=0; ververs(); },Math.min(45e3,Math.max(1e3,rest)));
  }
  document.addEventListener("visibilitychange",()=>{ if(!document.hidden) ververs(); });
  async function kies(dag,id){
    const g=alle().find(x=>x.dag===dag), e=ik(); if(!g||ST.bezig) return; if(!e||!o.ingelogd()) return o.inlog(); const was=g.keuzes, al=was.find(k=>isIk(k[0]))?.[1]; if(al===id) return;
    ST.bezig=true; ST.fout=""; g.keuzes=al==null?[...was,[e,id]]:was.map(k=>isIk(k[0])?[k[0],id]:k); teken(); o.tril();
    const b=document.querySelector(`#nxgok [aria-pressed=true]`); b?.focus({preventScroll:true}); if(!o.rustig()) b?.querySelector("svg,img,i")?.animate?.([{transform:"none"},{transform:"translateY(-7px) scale(1.12)"},{transform:"none"}],{duration:320,easing:"cubic-bezier(.2,.8,.3,1)"});
    try{ neem(await roep({actie:"kies",vraag:dag,speler:id})); }catch(x){ g.keuzes=was; ST.fout=/begonnen|gekoppelde/.test(x.message)?x.message+".":/inloggen|Log/.test(x.message)?"Log opnieuw in om te kiezen.":"Je keuze kwam niet aan. Probeer het nog eens."; }
    ST.bezig=false; teken();
  }
  /* html: meteen gevuld met wat we al weten, zodat er bij het openen niets verspringt. */
  return {ververs,teken,stand,kaart:()=>`<div id="nxgok">${kaart()}</div>`,strook:()=>`<div id="nxgokst">${strook()}</div>`,doe:(act,arg)=>{ if(act!=="sgkies") return false; const [d,id]=arg.split("|"); kies(d,+id); return true; }};
}
