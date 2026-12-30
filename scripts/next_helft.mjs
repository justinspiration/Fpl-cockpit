/* De Wrapped van de eerste helft: alles van GW1 tot en met GW19 in één verhaal per manager.
   Het eerste deel rekent alleen (puur, getest in tests/test_next_helft.mjs), het tweede maakt er schermen van.
   Bron is het archief, via next_regels.mjs. Er wordt niets geschat; wat we niet kunnen weten, staat er niet. */
import {netto} from "./next_regels.mjs";
export const HELFT=19;

const som=(l,f=x=>x)=>l.reduce((t,x)=>t+f(x),0);
const factor=m=>m.chip==="3xc"?3:2;
const telt=m=>m.picks.filter(p=>p.basis||m.chip==="bboost");
const waard=(m,p)=>p.pt*(p.cap?factor(m):1);
const plekken=(per,hoog=true)=>Object.fromEntries(Object.keys(per).map(e=>[e,1+Object.values(per).filter(v=>hoog?v>per[e]:v<per[e]).length]));

/* Soorten managers. Elk meet één ding; niemand krijgt dezelfde. */
export const TYPES=["gokker","kapitein","muur","handelaar","trouw","klok","achtbaan","bank","rijk","kampioen","sprinter","meester"];
/* Verdeel de soorten zo dat het geheel het best past: elke manager precies één, geen soort dubbel. */
export function verdeel(es,z){
  const n=TYPES.length, best=new Map([[0,[0,[]]]]); let nu=best;
  for(const e of es){ const na=new Map(); for(const [m,[s,l]] of nu) for(let i=0;i<n;i++){ if(m&1<<i) continue; const v=z[TYPES[i]]?.[e]; if(v==null) continue; const k=m|1<<i, t=s+v; if(!na.has(k)||na.get(k)[0]<t) na.set(k,[t,[...l,TYPES[i]]]); } nu=na; }
  const top=[...nu.values()].sort((a,b)=>b[0]-a[0])[0]; return top?Object.fromEntries(es.map((e,i)=>[e,top[1][i]])):{};
}

export function maakHelft(R,tot=HELFT){
  const gws=R.gws.filter(g=>g<=tot), L=gws.at(-1); if(L==null||gws.length<3) return null;
  const E=R.es(L).filter(e=>gws.every(g=>R.van(g,e))); if(E.length<2) return null;
  const M=(g,e)=>R.van(g,e), pt=(g,e)=>netto(M(g,e)), gem=g=>som(R.es(g),e=>pt(g,e))/R.es(g).length, S=R.stand(L);
  const per=f=>Object.fromEntries(E.map(e=>[e,f(e)]));
  const cap=per(e=>som(gws,g=>R.week(g,e).capPt)), achter=per(e=>som(gws,g=>R.week(g,e).achter));
  const mist=per(e=>gws.map(g=>{ const r=R.prijzen(g).coach.rij.find(x=>x.e===e); return {g,v:r?.v||0,d:r?.d||""}; }));
  const bank=per(e=>som(mist[e],x=>x.v));

  /* Aankopen en verkopen. Een Free Hit telt niet: het oude team komt daarna gewoon terug. */
  const handel=e=>{ const in1=new Map(), uit=new Map(); let vorig=null, n=0;
    for(const g of gws){ const m=M(g,e); if(m.chip==="freehit") continue; const ids=new Set(m.picks.map(p=>p.id));
      if(vorig){ for(const p of m.picks) if(!vorig.ids.has(p.id)){ n++; if(!in1.has(p.id)) in1.set(p.id,g); uit.delete(p.id); }
        for(const p of vorig.picks) if(!ids.has(p.id)) uit.set(p.id,{id:p.id,n:p.n,t:p.t,g}); }
      vorig={ids,picks:m.picks}; }
    return {in1,uit,n}; };
  const H=per(handel), spelerPt=new Map(gws.map(g=>[g,new Map(R.es(g).flatMap(e=>M(g,e).picks.map(p=>[p.id,p.pt])))]));

  const spelers=e=>{ const s=new Map(); for(const g of gws){ const m=M(g,e); for(const p of telt(m)){ const x=s.get(p.id)||{id:p.id,n:p.n,t:p.t,pt:0,keer:0,cap:0}; x.t=p.t; x.pt+=waard(m,p); x.keer++; if(p.cap) x.cap++; s.set(p.id,x); } } return [...s.values()].sort((a,b)=>b.pt-a.pt||a.keer-b.keer); };
  const SP=per(spelers);

  const duel=(a,b)=>gws.reduce((t,g)=>{ const d=pt(g,a)-pt(g,b); d>0?t.w++:d<0?t.v++:t.g++; return t; },{w:0,g:0,v:0});
  const spreid=e=>{ const d=gws.map(g=>pt(g,e)-gem(g)), m=som(d)/d.length; return Math.sqrt(som(d,x=>(x-m)**2)/d.length); };
  const deelt=e=>som(gws,g=>{ const b=som(telt(M(g,e)),p=>R.es(g).filter(o=>o!==e&&M(g,o).picks.some(q=>q.id===p.id)).length); return b/telt(M(g,e)).length; })/gws.length;
  const lang=e=>{ const n={}; gws.forEach(g=>M(g,e).picks.forEach(p=>n[p.id]=(n[p.id]||0)+1)); return Object.values(n).filter(x=>x===gws.length).length; };
  const vijf=gws.slice(-5), meet={gokker:per(e=>-deelt(e)),kapitein:cap,muur:achter,handelaar:per(e=>H[e].n),trouw:per(lang),klok:per(e=>-spreid(e)),achtbaan:per(spreid),bank,rijk:per(e=>+M(L,e).waarde),
    kampioen:per(e=>S[e].tot),sprinter:per(e=>som(vijf,g=>pt(g,e))),meester:per(e=>-bank[e])};
  const z=Object.fromEntries(Object.entries(meet).map(([k,o])=>{ const v=Object.values(o), m=som(v)/v.length, s=Math.sqrt(som(v,x=>(x-m)**2)/v.length); return [k,per(e=>Number.isFinite(o[e])&&s?(o[e]-m)/s:null)]; }));
  const type=verdeel(E,z), plekMeet=Object.fromEntries(Object.entries(meet).map(([k,o])=>[k,plekken(o)]));

  const prijs=(k,kant)=>per(e=>gws.filter(g=>R.prijzen(g)[k]?.[kant]?.includes(e)).length);
  const verhaal=e=>{
    const route=gws.map(g=>({g,plek:R.stand(g)[e].plek,tot:R.stand(g)[e].tot})), w=gws.map(g=>({g,v:pt(g,e),gem:gem(g),week:1+R.es(g).filter(o=>pt(g,o)>pt(g,e)).length})), best=w.reduce((a,b)=>b.v>a.v?b:a), slecht=w.reduce((a,b)=>b.v<a.v?b:a);
    const caps=SP[e].filter(p=>p.cap).map(p=>({...p,capPt:som(gws,g=>{ const m=M(g,e), q=m.picks.find(x=>x.cap); return q?.id===p.id?q.pt*factor(m):0; })})).sort((a,b)=>b.capPt-a.capPt);
    /* Een aankoop telt vanaf de week waarin hij kwam, niet voor een eerdere periode in het team. */
    const vanaf=(id,g0)=>som(gws.filter(g=>g>=g0),g=>{ const m=M(g,e), p=telt(m).find(q=>q.id===id); return p?waard(m,p):0; });
    const koop=[...H[e].in1].map(([id,g])=>({...SP[e].find(p=>p.id===id),g,id,pt:vanaf(id,g)})).filter(p=>p.n).sort((a,b)=>b.pt-a.pt)[0]||null;
    /* Van een verkochte speler kennen we alleen de weken waarin iemand in de league hem had. Daarom altijd "minstens". */
    const ex=[...H[e].uit.values()].map(p=>{ const wk=gws.filter(g=>g>=p.g&&spelerPt.get(g).has(p.id)); return {...p,pt:som(wk,g=>spelerPt.get(g).get(p.id)),weken:wk.length}; }).sort((a,b)=>b.pt-a.pt)[0]||null;
    const tegen=E.filter(o=>o!==e).map(o=>({e:o,...duel(e,o)})), bang=[...tegen].sort((a,b)=>b.v-a.v||a.w-b.w)[0], prooi=[...tegen].filter(x=>x.e!==bang.e).sort((a,b)=>b.w-a.w||a.v-b.v)[0];
    return {e,tot:S[e].tot,plek:S[e].plek,van:E.length,route,hoog:Math.min(...route.map(r=>r.plek)),laag:Math.max(...route.map(r=>r.plek)),weken:w,best,slecht,boven:w.filter(x=>x.v>x.gem).length,
      speler:SP[e][0],top:SP[e].slice(0,5),alles:SP[e],aantal:SP[e].length,capWeken:gws.map(g=>({g,v:R.week(g,e).capPt})),cap:{tot:cap[e],plek:plekken(cap)[e],top:caps[0]||null,keuzes:caps.length},
      bank:{tot:bank[e],plek:plekken(bank,false)[e],...(erg=>({erg,ergBank:M(erg.g,e).picks.filter(p=>!p.basis).map(p=>({n:p.n,pt:p.pt})).sort((a,b)=>b.pt-a.pt)}))(mist[e].reduce((a,b)=>b.v>a.v?b:a))},koop,ex,transfers:H[e].n,bang,prooi,type:type[e],typePlek:plekMeet[type[e]]?.[e],typeWaarde:meet[type[e]]?.[e]};
  };
  return {gws,L,E,klaar:L===HELFT,stand:E.map(e=>({e,...S[e]})).sort((a,b)=>a.plek-b.plek),verhaal,meet,prijs,gem};
}

/* ── Chips ── */
export const CHIP={wildcard:"Wildcard",freehit:"Free Hit",bboost:"Bench Boost","3xc":"Triple Captain"};
const GRENS={"3xc":[9,6],bboost:[15,10],freehit:[8,0],wildcard:[20,0]};
/* Vanaf de eerste grens goed ingezet, onder de tweede niet. */
export const oordeel=(chip,winst)=>{ const [a,b]=GRENS[chip]; return winst>=a?"goed":winst>=b?"matig":"mis"; };
const WOORD={goed:"Goed",matig:"Matig",mis:"Mis"};

const plekTxt=p=>p===1?"nummer 1":p===2?"nummer 2":p===3?"nummer 3":`${p}e`;
const SOORT={
  gokker:["De gokker","#0d0713","#b98aff",(v,p)=>`Jij kiest spelers die de rest laat staan. Met een eigen team ben je ${plekTxt(p)} van de league.`],
  kapitein:["De kapitein","#4a3a00","#ffd60a",(v,p)=>`Jouw band zat goed. ${v} punten uit je aanvoerders, ${p===1?"het meeste":p+"e"} van de league.`],
  muur:["De muur","#2a0b3c","#cf97e8",(v,p)=>`Bij jou begint het achterin. Je keeper en verdedigers pakten ${v} punten, ${p===1?"het meeste":p+"e"} van de league.`],
  handelaar:["De handelaar","#0b3f45","#2fd3c4",(v,p)=>`Stilzitten kun je niet. ${v} nieuwe spelers haalde je binnen, ${p===1?"het meeste":p+"e"} van de league.`],
  trouw:["De trouwe","#5c1430","#ff6f91",(v,p)=>`${v} ${v===1?"speler zat":"spelers zaten"} elke week in je team. Wie jij kiest, die mag blijven.`],
  klok:["De klok","#12324f","#6cc4f0",(v,p)=>`Jij loopt gelijk met de league. Goede week voor de rest? Dan ook voor jou. Daarin ben je ${plekTxt(p)}.`],
  achtbaan:["De achtbaan","#6b1a10","#ff7a3d",(v,p,x)=>`Van ${x.slecht.v} punten in GW${x.slecht.g} naar ${x.best.v} in GW${x.best.g}. Bij jou weet je het nooit.`],
  bank:["De bankdirecteur","#241a2b","#a48fb5",v=>`${v} punten bleven er op je bank liggen. Je selectie was vaak beter dan je opstelling.`],
  rijk:["De zakenman","#0f4631","#2fe36f",(v,p)=>`Jouw selectie is £${String(v).replace(".",",")}m waard, ${p===1?"het meeste":p+"e"} van de league.`],
  kampioen:["De kampioen","#4a3a00","#ffd60a",v=>`${v} punten. Zo simpel is het.`],
  sprinter:["De sprinter","#0b3f45","#2fe36f",(v,p)=>`${v} punten in de laatste vijf weken, ${p===1?"het meeste":p+"e"} van de league. Jij komt eraan.`],
  meester:["De opsteller","#0d3b2a","#2fe36f",(v,p)=>`Er bleven maar ${-v} punten op je bank liggen. ${p===1?"Niemand stelt beter op.":`Alleen ${p-1} ${p===2?"manager stelt":"managers stellen"} beter op.`}`]};

/* ── Schermen ── h komt uit next_app.mjs: {N,foto,mini,shirt,esc,lijstje,orden} */
export function helftSchermen(H,me,D,h){
  const {N,foto,mini,shirt,esc,lijstje}=h, S=[], n=H.E.length, d=x=>`--d:${(+x).toFixed(2)}s`, pt=v=>`${v} ${Math.abs(v)===1?"punt":"punten"}`, sg=v=>v>0?"+"+v:String(v).replace("-","−"), tot=H.klaar?"":` tot en met GW${H.L}`;
  const tel=(v,ms=1000,na=0)=>`<span data-tel="${v}" data-ms="${ms}" data-na="${na}">${v}</span>`, vv=(c,t="44%")=>`<div class="n-vv" style="--g:${c};top:${t}"></div>`;
  const on=(b,p,j,t=.6)=>`<div class="n-on"><b class="n-ins" style="${d(t)}">${b}</b>${p?`<p class="n-ins" style="${d(t+.12)}">${p}</p>`:""}${j?`<p class="jij n-ins" style="${d(t+.24)}">${j}</p>`:""}</div>`;
  const zet=(bg,html)=>S.push([bg,html]);
  const alle=D.helft?.chips||[], rangO=c=>["mis","matig","goed"].indexOf(oordeel(c.chip,c.winst)), gebruikt=e=>alle.filter(c=>c.entry===e).sort((a,b)=>rangO(b)-rangO(a)||b.winst-a.winst), ex=e=>D.helft?.ex?.[e]||null;
  const E=h.orden(H.E), V=Object.fromEntries(H.E.map(e=>[e,H.verhaal(e)])), x=me&&V[me]?V[me]:null;

  if(x){
    { const y=p=>((p-1)/(n-1)*100).toFixed(2), X=i=>(i/(H.gws.length-1)*100).toFixed(2), pad=e=>V[e].route.map((r,i)=>`${i?"L":"M"}${X(i)} ${y(r.plek)}`).join(""), b=x.route[0].plek, piek=x.route.filter(r=>r.plek===x.hoog), dal=x.route.filter(r=>r.plek===x.laag);
      zet("#3b0f6b",`<h2>Jouw weg</h2><div class="hw-weg"><ol aria-hidden="true">${Array.from({length:n},(_,i)=>`<li>${i+1}</li>`).join("")}</ol><div><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${H.E.filter(e=>e!==me).map(e=>`<path d="${pad(e)}"/>`).join("")}<path class="hw-ik" d="${pad(me)}"/></svg><span class="n-ins" style="top:${y(x.plek)}%;${d(1.5)}">${mini(me)}</span></div><p><span>GW1</span><span>GW${H.L}</span></p></div>${on(x.plek===b?`Begonnen en geëindigd op plek ${b}`:`Van plek ${b} naar plek ${x.plek}`,`${x.hoog===x.laag?`Je stond elke week op plek ${x.hoog}.`:`Je hoogste plek was ${x.hoog}${piek.length>1?`, ${piek.length} weken lang`:` in GW${piek[0].g}`}. Je laagste was ${x.laag}${dal.length>1?`, ${dal.length} weken lang`:` in GW${dal[0].g}`}.`}`,`${x.tot} punten in totaal.`,1.3)}`); }

    zet("#0c0710",`<h2>Top en flop</h2><div class="half vl" style="left:0;width:54%;background:linear-gradient(#0b6b45,#06281c)">${foto("juich",me,"","height:min(58cqh,100cqh - 320px);left:50%;translate:-50%")}</div><div class="half vr" style="right:0;width:46%;background:linear-gradient(#4a3f52,#17101c)">${foto("verlies",me,"grijs","height:min(48cqh,100cqh - 380px);left:50%;translate:-50%")}</div><span class="zij hw-zij" style="left:20px">${tel(x.best.v,1200,300)}<small>GW${x.best.g}</small></span><span class="zij hw-zij" style="right:20px;text-align:right">${tel(x.slecht.v,1200,300)}<small>GW${x.slecht.g}</small></span>${vv("#0c0710")}${on(x.best.week===1?`GW${x.best.g} was van jou`:`Je piek was GW${x.best.g}`,`${x.best.week===1?"Niemand scoorde die week meer.":x.best.week===n?"Toch werd je die week laatste, want iedereen scoorde.":`Je werd die week ${x.best.week}e.`} GW${x.slecht.g} vergeten we snel${x.slecht.week===n?", want toen werd je laatste":""}.`,`${x.boven} van de ${H.gws.length} weken scoorde je boven het gemiddelde.`,1.1)}`);

    { const t=x.top, g=k=>{ const l=H.E.filter(e=>e!==me).map(e=>V[e].alles.find(p=>p.id===k.id)?.pt||0); return k.pt-l.reduce((a,b)=>a+b,0)/l.length; }, eigen=[...x.alles].sort((a,b)=>g(b)-g(a))[0], samen=H.E.filter(e=>V[e].speler.id===t[0].id).length, gemi=Math.round(eigen.pt-g(eigen));
      zet("#7a1246",`<h2>Jouw dragers</h2><div class="hw-sh"><div class="n-op">${shirt(t[0].n,String(t[0].pt),t[0].t)}</div><div>${t.slice(1).map((p,i)=>`<div class="n-op" style="${d(.2+i*.1)}">${shirt(p.n,String(p.pt),p.t)}</div>`).join("")}</div></div>${vv("#2e0a1e","58%")}${on(`${esc(t[0].n)}, ${pt(t[0].pt)}`,`Je gebruikte ${x.aantal} spelers, en deze vijf droegen je team.${samen===n?` ${esc(t[0].n)} was bij iedereen de topscorer.`:""}`,eigen.id===t[0].id?`Niemand haalde zoveel meer uit een speler dan de rest. Gemiddeld was dat ${gemi}.`:`Jouw verschil met de rest: ${esc(eigen.n)}. ${eigen.pt} bij jou, gemiddeld ${gemi} bij de anderen.`,.8)}`); }

    { const c=x.capWeken, mx=Math.max(...c.map(w=>w.v));
      zet("#5a0a66",`<h2>Jouw aanvoerders</h2><div class="hw-cap">${c.map((w,i)=>`<div class="${w.v===mx?"hw-max":w.v<=4?"hw-laag":""} n-ins" style="${d(.1+i*.045)}"><b>${w.v}</b><small>${w.g}</small></div>`).join("")}</div>${foto("cap",me,"n-op",`left:50%;translate:-50%;height:min(44cqh,100cqh - 400px);bottom:128px;z-index:3;${d(.7)}`)}${vv("#2b0034","52%")}${on(`${tel(x.cap.tot,1500,400)} punten met de band`,`${x.cap.plek===1?"Het meeste":"Plek "+x.cap.plek} van de league. ${x.cap.top?`${esc(x.cap.top.n)} droeg hem ${x.cap.top.cap} keer.`:""}`,`${c.filter(w=>w.v<=4).length} keer leverde je aanvoerder 4 punten of minder op.`,.9)}`); }

    { const l=gebruikt(me), over=Object.keys(CHIP).filter(k=>!l.some(c=>c.chip===k)), goed=l.filter(c=>oordeel(c.chip,c.winst)==="goed").length, bij=c=>c.chip==="3xc"?`${esc(c.n)} gaf ${pt(c.winst)} extra`:c.chip==="bboost"?`${esc([...c.bank].sort((a,b)=>b[1]-a[1])[0][0])} was de beste op je bank`:c.chip==="freehit"?`${c.nieuw} punten, je oude team had ${c.oud}`:`In ${c.weken===1?"één week":c.weken+" weken"} ${c.winst===0?"net zoveel als":c.winst>0?"meer dan":"minder dan"} met je oude team`;
      const rang=c=>1+alle.filter(o=>o.chip===c.chip&&o.winst>c.winst).length, top=l.filter(c=>rang(c)===1), laatst=[...l].sort((a,b)=>a.winst-b.winst)[0];
      if(l.length) zet("#1a1033",`<h2>Jouw chips</h2><div class="hw-chips">${l.map((c,i)=>{ const o=oordeel(c.chip,c.winst); return `<div class="hw-${o} n-ins" style="${d(.15+i*.22)}"><div><b>${CHIP[c.chip]}</b><small>GW${c.gw}. ${bij(c)}</small></div><strong>${sg(c.winst)}<em>${WOORD[o]}</em></strong></div>`; }).join("")}${over.map(k=>`<div class="hw-over n-ins" style="${d(1.1)}"><div><b>${CHIP[k]}</b><small>${H.klaar?"Niet gebruikt en nu vervallen":"Nog niet gebruikt, kan tot en met GW19"}</small></div></div>`).join("")}</div>${on(goed===l.length?"Allemaal goed ingezet":goed?`${goed} van de ${l.length} goed ingezet`:"Geen chip pakte echt goed uit",`${top.length?`Je ${lijstje(top.map(c=>CHIP[c.chip]))} ${top.length>1?"waren":"was"} de beste van de league.`:laatst.winst<0?`Zonder je ${CHIP[laatst.chip]} had je ${-laatst.winst} punten meer gehad.`:`Samen leverden ze ${l.reduce((s,c)=>s+c.winst,0)} punten op.`}`,"",1.2)}`); }
  }

  if(alle.length){ const K=["wildcard","freehit","bboost","3xc"], rij=H.E.map(e=>({e,som:gebruikt(e).reduce((s,c)=>s+c.winst,0)})).sort((a,b)=>b.som-a.som), b=[...alle].sort((p,q)=>q.winst-p.winst);
    zet("#1a1033",`<h2>Ieders chips</h2><table class="hw-tab"><thead><tr><th></th><th>Wild<br>card</th><th>Free<br>Hit</th><th>Bench<br>Boost</th><th>Triple<br>Capt.</th></tr></thead><tbody>${rij.map((r,i)=>`<tr class="${r.e===me?"hw-ik ":""}n-ins" style="${d(.1+i*.07)}"><th>${mini(r.e)}<span>${N(r.e)}</span></th>${K.map(k=>{ const c=gebruikt(r.e).find(c=>c.chip===k); return c?`<td class="hw-${oordeel(k,c.winst)}"><b>${sg(c.winst)}</b></td>`:'<td class="hw-geen"><b aria-label="niet gebruikt">-</b></td>'; }).join("")}</tr>`).join("")}</tbody></table>${on(`${N(b[0].entry)} deed het het best`,`${CHIP[b[0].chip]} in GW${b[0].gw}, goed voor ${sg(b[0].winst)}. De ${CHIP[b.at(-1).chip]} van ${N(b.at(-1).entry)} pakte het slechtst uit met ${sg(b.at(-1).winst)}.`,"",1)}<p class="hw-leg"><i class="hw-goed"></i>Goed<i class="hw-matig"></i>Matig<i class="hw-mis"></i>Mis</p>`); }

  if(x){
    { const b=x.bank, p=b.ergBank||[];
      zet("#241a2b",`<h2>Op de bank</h2><div class="dug">${p.map((q,i)=>`<div class="zak${i?"":" h"}" style="${d(.9-i*.2)}"><strong>${q.pt}</strong>${esc(q.n)}</div>`).join("")}</div>${foto("verlies",me,"n-ins grijs",`left:50%;translate:-50%;height:min(46cqh,100cqh - 390px);bottom:128px;z-index:3;${d(1.1)}`)}${vv("#17101c")}${on(`${tel(b.tot,1200,500)} punten laten liggen`,`Zoveel had je meer gehad met elke week de beste opstelling. ${b.plek===1?"Niemand deed het beter.":`Dat is plek ${b.plek} van de league.`}`,b.erg.v?`Het duurst was GW${b.erg.g}: ${pt(b.erg.v)}.`:"",1.2)}`); }

    { const k=x.koop, w=ex(me)||x.ex;
      if(k&&w) zet("#06281c",`<h2>Kopen en verkopen</h2><div class="half vl" style="left:0;width:50%;background:linear-gradient(#0b6b45,#06281c)"><div class="hw-koop"><small>Beste aankoop</small>${shirt(k.n,String(k.pt),k.t)}</div></div><div class="half vr" style="right:0;width:50%;background:linear-gradient(#8a1c2c,#2c0910)"><div class="hw-koop"><small>De ex</small>${shirt(w.n,String(w.pt),w.t)}</div></div>${foto("staand",me,"n-op",`left:50%;translate:-50%;height:min(44cqh,100cqh - 400px);bottom:150px;z-index:3;${d(.4)}`)}${vv("#0c0710")}${on(k.pt>=w.pt?`${esc(k.n)} was een schot in de roos`:`${esc(w.n)} mis je nog steeds`,`${esc(k.n)} kwam in GW${k.g} en leverde je ${pt(k.pt)} op. ${esc(w.n)} ging weg in GW${w.gw||w.g} en pakte daarna ${w.gw?"":"minstens "}nog ${w.pt}.`,`Je haalde ${x.transfers} spelers binnen.`,1)}`); }

    zet("#0c0710",`<h2>Vijand en prooi</h2><div class="half vl" style="left:0;width:50%;background:linear-gradient(#a01f33,#2c0910)">${foto("juich",x.bang.e,"","height:min(56cqh,100cqh - 340px);left:50%;translate:-50%")}</div><div class="half vr" style="right:0;width:50%;background:linear-gradient(#2b63a8,#0d2342)">${foto("verlies",x.prooi.e,"","height:min(50cqh,100cqh - 370px);left:50%;translate:-50%")}</div><span class="zij hw-zij" style="left:20px">${x.bang.w}-${x.bang.v}<small>${N(x.bang.e)}</small></span><span class="zij hw-zij" style="right:20px;text-align:right">${x.prooi.w}-${x.prooi.v}<small>${N(x.prooi.e)}</small></span>${vv("#0c0710")}${on(x.bang.v>x.bang.w?`${N(x.bang.e)} is je angstgegner`:"Niemand is jou de baas",`${N(x.bang.e)} scoorde in ${x.bang.v} van de ${H.gws.length} weken meer dan jij. Van ${N(x.prooi.e)} won je er zelf ${x.prooi.w}.`,"",1)}`);

    { const [naam,bg,kl,tk]=SOORT[x.type], ws=naam.toUpperCase().split(" "), lang=Math.max(...ws.map(w=>w.length));
      zet(bg,`<h2>Jouw type</h2><div class="hw-type" style="color:${kl};font-size:min(30cqw,${Math.round(168/lang)}cqw)">${ws.map((w,i)=>`<i class="druk" style="${d(.5+i*.18)}">${w}</i>`).join("")}</div>${foto(x.type==="kapitein"?"cap":x.type==="bank"?"verlies":"juich",me,"n-op",`left:50%;translate:-50%;height:min(56cqh,100cqh - 330px);bottom:130px;z-index:3;${d(1)}`)}${vv(bg)}${on(naam,tk(x.typeWaarde,x.typePlek,x),"",1.4)}`); }
  }

  zet("#37003c",`<h2>Ieders type</h2><ul class="hw-ty" style="--n:${n}">${H.stand.map((r,i)=>`<li class="${r.e===me?"hw-ik ":""}n-ins" style="${d(.1+i*.07)}">${mini(r.e)}<span>${N(r.e)}</span><b style="color:${SOORT[V[r.e].type][2]}">${SOORT[V[r.e].type][0]}</b></li>`).join("")}</ul>${on("Niemand is hetzelfde","Iedereen kreeg het type dat het best past, en geen type komt twee keer voor.","",.9)}`);

  { const [a,b,c]=H.stand, tr=[[b,0,30,2],[a,1,42,1],[c,2,22,3]].filter(([r])=>r);
    zet("#4a3a00",`<h2>${H.klaar?"Winterkampioen":`De stand na GW${H.L}`}</h2><div class="hw-pod">${tr.map(([r,i,hg,p])=>`<div style="left:${i*33.33}%"><u class="groei" style="height:${hg}cqh;${d(.1+(3-p)*.25)}"><b>${p}</b><small>${r.tot}</small></u>${foto(p===1?"juich":"staand",r.e,"n-op",`height:${p===1?34:28}cqh;bottom:calc(${hg}cqh - 4px);${d(.5+(3-p)*.25)}`,N(r.e))}</div>`).join("")}</div>${vv("#1f1800","62%")}${on(`${N(a.e)}, ${tel(a.tot,1400,700)}`,b?`${a.tot===b.tot?"Gelijk met":`${pt(a.tot-b.tot)} meer dan`} ${N(b.e)}.${c?` ${N(c.e)} staat derde.`:""}`:"",x&&x.plek>3?`Jij staat ${x.plek}e en hebt ${pt(a.tot-x.tot)} achterstand.`:x?.plek===1?"Dat ben jij. Nu volhouden.":"",1.3)}`); }

  if(x){ const [naam,bg,kl]=SOORT[x.type], l=gebruikt(me)[0], f=(v,t)=>`<div><b>${v}</b><span>${t}</span></div>`;
    zet("#37003c",`<div class="hw-kaart" style="--k:${kl};--kb:${bg}"><div class="hw-kf">${foto("staand",me)}<p><small>De eerste helft van</small><b>${N(me)}</b><em>${naam}</em></p></div><div class="hw-kc">${f(`${x.plek}e`,`${x.tot} punten`)}${f(x.best.v,`beste week, GW${x.best.g}`)}${f(x.cap.tot,"punten met de band")}${f(x.speler.pt,esc(x.speler.n))}${x.koop?f(x.koop.pt,`${esc(x.koop.n)}, beste koop`):""}${l?f(sg(l.winst),`${CHIP[l.chip]}, beste chip`):""}</div></div><div class="n-on hw-deel"><button type="button" class="dt" data-nx="wr-deel">Deel je kaart</button></div>`); }
  { const voor=E.slice(5,10), achter=E.slice(0,5);
    S.unshift(["#6a0c78",`<div class="hw-op"><i class="druk">DE EERSTE</i><em class="druk" style="${d(.15)}">HELFT</em></div><div class="gr">${[...voor.map((e,i)=>[e,0,14+i*18]),...achter.map((e,i)=>[e,1,10+i*20])].map(([e,a,l],i)=>foto("juich",e,"n-op",`left:${l}%;translate:-50%;height:34cqh;bottom:${a?"118px":"calc(148px + 13cqh)"};${d(.45+i*.06)}`)).join("")}</div>${vv("#37003c")}${on(`${H.gws.length} weken in ${S.length+1} schermen`,x?`Dit is jouw half jaar, ${N(me)}.${H.klaar?"":` Voorlopig${tot}.`}`:`Van GW1 tot en met GW${H.L}.`,"",1)}`]); }
  return S;
}
