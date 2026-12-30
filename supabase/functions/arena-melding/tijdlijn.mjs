import {MIN,UUR,deel,achterin} from "./spel.mjs";
/* De live tijdlijn. Puur: stand erin, momenten eruit. index.ts bewaart ze en de app maakt er zinnen van.
   Een moment is {s: vaste sleutel, t: tijd, weg: telt niet meer, d: gegevens}. Alleen wat iemand in de league raakt, komt erop.
   d.k zegt wat het is: nul (clean sheet), goal, assist, penmis, penred, rood, eigen, cap, top, wis, inhaal, duel, dag of ruil.
   d.w = wie het raakt: [manager, "h", factor] heeft hem opgesteld, [manager, "b"] op de bank, [manager, "v", gw] verkocht.
   d.z = 1: we zagen het pas achteraf en weten dus alleen de dag. */
const LOS=[["penalties_missed","penmis"],["penalties_saved","penred"],["red_cards","rood"],["own_goals","eigen"]];
const HERSTEL=6*MIN, SAMEN=12*MIN;

/* De wissels van één gameweek uit de transferlijst van FPL: [[eruit, erin]]. Wie iemand haalt en voor de deadline
   weer verkoopt, deed dat voor niets: alleen het verschil met het oude team telt. */
export function geruild(lijst,gw){
  const van=new Map();
  for(const x of lijst.filter(x=>x.event===gw).sort((a,b)=>Date.parse(a.time)-Date.parse(b.time))){
    const oud=van.get(x.element_out)??x.element_out; van.delete(x.element_out); if(oud===x.element_in) continue;
    const terug=[...van].find(([,u])=>u===x.element_in)?.[0]; van.set(terug??x.element_in,oud);
  }
  return [...van].map(([erin,uit])=>[uit,erin]);
}

export function tijdlijn(c,h,oud=[]){
  const {g,nu,ronde:r}=c; if(!h||!c.leden.some(e=>g.picks[e])) return [];
  const D=g.doel||={goals:[],as:{},los:[]}, gat=!D.nu||nu-D.nu>SAMEN, stond=new Map(oud.map(m=>[m.s,m])), uit=[], gezien=new Set(), {S,P,punten,minuten,van,klaar,score}=h, gw=r.gw;
  D.nu=nu;
  const aftrap=f=>Date.parse(f.kickoff_time);
  /* Zagen we het niet zelf gebeuren, dan zetten we het bij de wedstrijd, zonder tijd. */
  const tijd=(f,na=0)=>gat&&nu-aftrap(f)>SAMEN?{t:Math.min(nu,aftrap(f)+na),z:1}:{t:nu};
  const laatst=l=>[...l].sort((a,b)=>aftrap(b)-aftrap(a))[0];
  const zet=(s,d,{t,z},weg=false)=>{ gezien.add(s); const o=stond.get(s); if(o?o.d.z:z) d.z=1; uit.push({s,t:new Date(t).toISOString(),d,weg}); };
  const wie=id=>c.leden.filter(e=>g.picks[e]).flatMap(e=>{ const q=g.picks[e].p.find(p=>p[0]===id), v=!q&&g.verkocht?.[e]?.find(x=>x[0]===id); return q?[q[1]?[e,"h",q[1]]:[e,"b"]]:v?[[e,"v",v[1]]]:[]; });
  const club=t=>g.kort?.[t]||"", speler=id=>({p:id,n:S(id).n,c:club(S(id).t)}), duel=f=>({f:f.id,thuis:club(f.team_h),uit:club(f.team_a)});

  const bekend=new Set();
  for(const f of h.fx){
    if(!f.started||!f.stats?.length) continue; bekend.add(f.id);
    const lijst=(k,zij)=>f.stats.find(s=>s.identifier===k)?.[zij]||[], tel=(k,zij)=>lijst(k,zij).reduce((n,x)=>n+x.value,0);
    /* De uitslag van FPL loopt soms een minuut achter op de doelpuntenmakers. De hoogste van de twee klopt. */
    const stand=[Math.max(f.team_h_score??0,tel("goals_scored","h")+tel("own_goals","a")),Math.max(f.team_a_score??0,tel("goals_scored","a")+tel("own_goals","h"))];
    for(const zij of ["h","a"]){
      const goals=lijst("goals_scored",zij), van1=id=>D.goals.filter(x=>x.f===f.id&&x.id===id);
      for(const id of new Set([...goals.map(x=>x.element),...D.goals.filter(x=>x.f===f.id&&x.zij===zij).map(x=>x.id)])){
        const n=goals.find(x=>x.element===id)?.value||0; let staat=van1(id).filter(x=>!x.weg);
        while(staat.length>n){ const x=staat.pop(); x.weg=nu; }
        while(staat.length<n){
          const terug=van1(id).filter(x=>x.weg&&nu-x.weg<HERSTEL).at(-1);
          if(terug){ delete terug.weg; staat.push(terug); continue; }
          const x={s:`goal:${gw}:${f.id}:${id}:${van1(id).length+1}`,f:f.id,zij,id,x:staat.length+1,st:stand,...tijd(f)}; D.goals.push(x); staat.push(x);
        }
      }
      /* FPL zegt niet bij welke goal een assist hoort. Alleen als er maar één goal in aanmerking komt, zetten we ze bij elkaar. */
      const as=lijst("assists",zij), team=D.goals.filter(x=>x.f===f.id&&x.zij===zij&&!x.weg);
      const van2=id=>D.los.filter(x=>x.f===f.id&&x.id===id);
      for(const id of new Set([...as.map(x=>x.element),...D.los.filter(x=>x.f===f.id&&x.zij===zij).map(x=>x.id)])){
        const n=as.find(x=>x.element===id)?.value||0, staat=van2(id).filter(x=>!x.weg);
        while(staat.length>n){ const i=Math.max(0,staat.findIndex(x=>D.goals.some(y=>y.s===x.bij&&y.weg))), x=staat.splice(staat.some(q=>D.goals.some(y=>y.s===q.bij&&y.weg))?i:staat.length-1,1)[0]; x.weg=nu;
          const y=D.goals.find(q=>q.s===x.bij); if(y&&!y.weg) delete y.a; }
        while(staat.length<n){
          const terug=van2(id).filter(x=>x.weg&&nu-x.weg<HERSTEL).at(-1), t=tijd(f);
          const kan=team.filter(x=>!x.a&&x.id!==id&&(t.z?team.length===1:!x.z&&nu-x.t<SAMEN));
          const x=terug||{s:`assist:${gw}:${f.id}:${id}:${van2(id).length+1}`,f:f.id,zij,id,st:stand,...t};
          if(terug){ delete terug.weg; const y=D.goals.find(q=>q.s===terug.bij); if(y) y.a=id; }
          else { if(kan.length===1){ kan[0].a=id; x.bij=kan[0].s; } D.los.push(x); }
          staat.push(x);
        }
      }
      for(const [veld,k] of LOS) for(const {element:id,value} of lijst(veld,zij)){ const w=wie(id); if(w.length) for(let n=1;n<=value;n++) zet(`${k}:${gw}:${f.id}:${id}:${n}`,{k,...speler(id),...duel(f),st:stond.get(`${k}:${gw}:${f.id}:${id}:${n}`)?.d.st||stand,w},tijd(f)); }
    }
  }
  const van3=id=>duel(h.fx.find(f=>f.id===id)||{id});
  for(const x of D.goals){ const w=wie(x.id), aw=x.a?wie(x.a):[]; if(w.length||aw.length) zet(x.s,{k:"goal",...speler(x.id),...van3(x.f),st:x.st,x:x.x,w,...(x.a?{a:{p:x.a,n:S(x.a).n},aw}:{})},x,!!x.weg); }
  for(const x of D.los){ const w=wie(x.id); if(!x.bij&&w.length) zet(x.s,{k:"assist",...speler(x.id),...van3(x.f),st:x.st,w},x,!!x.weg); }

  /* Na het laatste fluitsignaal: aanvoerders, uitschieters en automatische wissels. Zolang de bonus nog niet vaststaat
     staat er d.nb, en lopen de punten vanzelf nog mee. */
  const gespeeld=t=>van(t).length>0&&van(t).every(f=>f.finished||f.finished_provisional), nb=t=>klaar(t)?{}:{nb:1};
  const klaarOm=id=>tijd(laatst(van(S(id).t)),2*UUR), bandVan=new Map();
  for(const e of c.leden){ const k=h.cap(e); if(k) bandVan.set(k[0],[...(bandVan.get(k[0])||[]),[e,k[1]>1?k[1]:2]]); }
  for(const [id,es] of bandVan) if(gespeeld(S(id).t)&&punten(id)!=null){ const dnp=minuten(id)===0;
    zet(`cap:${gw}:${id}`,{k:"cap",...speler(id),pt:punten(id),...nb(S(id).t),w:es.map(([e,x])=>{ const naar=dnp&&P[e].p.find(q=>q[1]>1&&q[0]!==id); return [e,"h",x,...(naar?[S(naar[0]).n]:[])]; }),...(dnp?{dnp:1}:{})},klaarOm(id)); }
  const alle=new Set(c.leden.flatMap(e=>[...(g.picks[e]?.p||[]).map(q=>q[0]),...(g.verkocht?.[e]||[]).map(v=>v[0])]));
  for(const id of alle) if(!bandVan.has(id)&&(punten(id)>=12||stond.has(`top:${gw}:${id}`))&&gespeeld(S(id).t)) zet(`top:${gw}:${id}`,{k:"top",...speler(id),pt:punten(id),...nb(S(id).t),w:wie(id)},klaarOm(id));
  for(const id of alle) if(achterin(S,id)&&h.nul(id)&&gespeeld(S(id).t)){ const f=laatst(van(S(id).t)), w=wie(id).filter(x=>x[1]!=="v"); if(w.length) zet(`nul:${gw}:${id}`,{k:"nul",...speler(id),...duel(f),st:[f.team_h_score??0,f.team_a_score??0],w},klaarOm(id)); }
  for(const e of c.leden) for(const [van0,naar] of P[e]?.w||[]) if(minuten(naar)>0) zet(`wis:${gw}:${e}:${van0}:${naar}`,{k:"wis",e,...speler(naar),pt:punten(naar),voor:S(van0).n,...nb(S(naar).t)},tijd(laatst(van(S(naar).t).filter(f=>f.started)),2*UUR));

  /* Na de deadline: wie haalde wie? Die staan bij de deadline zelf, ook als FPL ze later vrijgeeft. */
  for(const e of c.leden){ const l=g.ruil?.[e], t=g.picks[e]; if(!t||!l?.length||l.flat().some(id=>!S(id)?.n)) continue;
    zet(`ruil:${gw}:${e}`,{k:"ruil",e,l:l.map(([u,i])=>[u,S(u).n,i,S(i).n]),...(["wildcard","freehit"].includes(t.chip)?{chip:t.chip}:{}),...(t.straf?{straf:t.straf}:{})},{t:Date.parse(r.deadline)||nu}); }

  for(const x of c.ingehaald||[]) zet(`inhaal:${gw}:${x.paar}:${x.n}`,{k:"inhaal",e:x.wint,o:x.verliest,st:[x.w.n,x.v.n]},{t:x.t});
  for(const [paar,[a,b]] of Object.entries(r.duels)){
    if(!P[a]||!P[b]) continue; const fs=h.fx.filter(f=>[...P[a].p,...P[b].p].some(q=>[f.team_h,f.team_a].includes(S(q[0]).t))), x=score(a), y=score(b);
    if(fs.length&&fs.every(f=>f.finished)&&x&&y) zet(`duel:${gw}:${paar}`,{k:"duel",e:x.n>=y.n?a:b,o:x.n>=y.n?b:a,st:[Math.max(x.n,y.n),Math.min(x.n,y.n)]},tijd(laatst(fs),2*UUR));
  }
  /* De stand na een speeldag. Die blijft zoals hij toen was, ook als er later wordt doorgespeeld. */
  const fx=h.fx.filter(f=>f.kickoff_time).sort((a,b)=>aftrap(a)-aftrap(b)), dag=f=>deel(aftrap(f),{year:"numeric",month:"2-digit",day:"2-digit"}), dagen=[...new Set(fx.map(dag))];
  dagen.forEach((d,i)=>{ const s=`dag:${gw}:${i+1}`, die=fx.filter(f=>dag(f)===d); if(stond.has(s)||!die.every(f=>f.finished)||fx.some(f=>dagen.indexOf(dag(f))>i&&f.started)) return;
    const st=c.leden.map(e=>[e,score(e)?.n]).sort((a,b)=>b[1]-a[1]); if(st.some(x=>x[1]==null)) return;
    zet(s,{k:"dag",dag:deel(aftrap(die[0]),{weekday:"long"}),top:st,...(i===dagen.length-1?{einde:1}:{})},tijd(die.at(-1),2*UUR)); });

  /* Wat er wel stond en nu niet meer klopt, zoals een kaart die is ingetrokken. */
  for(const m of oud) if(!gezien.has(m.s)&&!m.weg&&(["wis","nul"].includes(m.d.k)||LOS.some(([,k])=>k===m.d.k)&&bekend.has(m.d.f))) uit.push({s:m.s,d:m.d,weg:true});
  /* Alleen wat nieuw of veranderd is hoeft naar de database. */
  const gelijk=(a,b)=>JSON.stringify(sorteer(a))===JSON.stringify(sorteer(b));
  return uit.filter(m=>{ const o=stond.get(m.s); return !o||o.weg!==m.weg||!gelijk(o.d,m.d); });
}
/* De database geeft sleutels in een eigen volgorde terug. */
const sorteer=x=>Array.isArray(x)?x.map(sorteer):x&&typeof x==="object"?Object.fromEntries(Object.keys(x).sort().map(k=>[k,sorteer(x[k])])):x;

/* Wie heeft er gereageerd op iets van jou? Hooguit twee meldingen per moment: de eerste als er 2 minuten rust was
   of als er al drie zijn, de tweede vanaf vijf. Alleen wie het moment echt raakt, krijgt hem. */
const lijstje=l=>l.length<2?l[0]||"":l.slice(0,-1).join(", ")+" en "+l.at(-1);
export const TEKENS={lach:"😂",huil:"😭",vuur:"🔥",dood:"💀",clown:"🤡",klap:"👏"};
function raakt(d){
  const op=(w,n,rol)=>w.map(([e,s])=>[e,s==="v"?`je verkoop van ${n}`:s==="b"?`${n} op je bank`:rol]);
  switch(d.k){
    case "goal": return [...op(d.w,d.n,`je goal van ${d.n}`),...op(d.aw||[],d.a?.n,`je assist van ${d.a?.n}`)];
    case "assist": return op(d.w,d.n,`je assist van ${d.n}`);
    case "penmis": return op(d.w,d.n,`de gemiste penalty van ${d.n}`); case "penred": return op(d.w,d.n,`de gestopte penalty van ${d.n}`);
    case "nul": return op(d.w,d.n,`je clean sheet van ${d.n}`); case "rood": return op(d.w,d.n,`de rode kaart van ${d.n}`); case "eigen": return op(d.w,d.n,`het eigen doelpunt van ${d.n}`);
    case "cap": return d.w.map(([e])=>[e,`je aanvoerder ${d.n}`]); case "top": return op(d.w,d.n,`je ${d.pt} punten van ${d.n}`);
    case "wis": return [[d.e,`je automatische wissel ${d.n}`]];
    case "ruil": return [[d.e,d.chip==="freehit"?"je Free Hit":d.chip?"je Wildcard":d.l.length>1?`je ${d.l.length} wissels`:`je wissel ${d.l[0][3]} voor ${d.l[0][1]}`]];
    case "inhaal": case "duel": return [[d.e,"je duel"],[d.o,"je duel"]];
    case "dag": return [[d.top[0][0],"je eerste plek"]];
  } return [];
}
export function reacties(momenten,lijst,nu,naam){
  const uit=[], per=new Map(); for(const x of lijst) per.set(x.s,[...(per.get(x.s)||[]),x]);
  for(const m of momenten){ const alle=per.get(m.s); if(!alle||m.weg) continue; const gehad=new Set();
    for(const [e,wat] of raakt(m.d)){ if(gehad.has(e)) continue; gehad.add(e);
      const l=alle.filter(x=>x.e!==e), rust=l.length&&nu-Math.max(...l.map(x=>Date.parse(x.t)))>=2*MIN; if(!l.length||nu-Math.min(...l.map(x=>Date.parse(x.t)))>12*UUR) continue;
      const wie=l.length>3?`${naam(l[0].e)}, ${naam(l[1].e)} en ${l.length-2} anderen`:lijstje(l.map(x=>naam(x.e))), lacht=l.every(x=>x.k==="lach"), een=l.length===1;
      const b={e,soort:"reactie",groep:`reactie:${m.s}:${e}`,naar:m.d.k==="ruil"?`analyse/transfers&doel=ruil|${m.s.split(":").slice(1).join("|")}`:`live/lijn&doel=moment|${m.s}`,titel:`${[...new Set(l.map(x=>TEKENS[x.k]))].join("")} ${wie}`,tekst:lacht?`${een?"Lacht":"Lachen"} om ${wat}.`:`${een?"Reageert":"Reageren"} op ${wat}.`};
      if(l.length>=5) uit.push({...b,sleutel:`reactie:${m.s}:${e}:2`}); if(rust||l.length>=3) uit.push({...b,sleutel:`reactie:${m.s}:${e}:1`}); }
  }
  return uit;
}
