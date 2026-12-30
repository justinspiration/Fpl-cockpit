import {UUR,deel} from "./spel.mjs";
/* De snelle gok: per speeldag één vraag, wie van deze vier haalt vandaag de meeste punten? Puur: stand erin, vragen eruit.
   Een vraag is {dag, gw, dicht, opties:[{id,n,c}], punten:{id:n}, uitslag:[id] of null}. De database bewaart ze en houdt de keuzes geheim tot de aftrap. */
export const dagVan=f=>{ const d=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Amsterdam",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(Date.parse(f.kickoff_time)), v=t=>d.find(x=>x.type===t).value; return `${v("year")}-${v("month")}-${v("day")}`; };
const AANTAL=4, PER_CLUB=2;

/* De vier die het vaakst zijn opgesteld. Een aanvoerder telt dubbel, een keeper doet niet mee. */
export function kandidaten(c,h,fx){
  const speelt=new Set(fx.flatMap(f=>[f.team_h,f.team_a])), n=new Map(), club=new Map(), uit=[];
  for(const e of c.leden) for(const [id,x] of c.g.picks[e]?.p||[]) if(x&&h.S(id).p!=="GKP"&&speelt.has(h.S(id).t)) n.set(id,(n.get(id)||0)+Math.min(x,2));
  for(const [id] of [...n].sort((a,b)=>b[1]-a[1]||a[0]-b[0])){ const t=h.S(id).t; if((club.get(t)||0)>=PER_CLUB) continue; club.set(t,(club.get(t)||0)+1); uit.push({id,n:h.S(id).n,c:c.g.kort?.[t]||""}); if(uit.length===AANTAL) break; }
  return uit.length<2?null:uit;
}
/* Alleen de punten van die dag: met twee wedstrijden in één gameweek telt de andere niet mee. */
export const dagpunten=(uitleg,id,fx)=>{ const f=new Set(fx.map(x=>x.id)); return (uitleg?.get(id)||[]).filter(x=>f.has(x.fixture)).reduce((s,x)=>s+x.stats.reduce((q,y)=>q+(y.points||0),0),0); };

/* Wat er in de database moet veranderen: een nieuwe vraag, een verschoven aftrap, nieuwe punten of de uitslag. */
export function vragen(c,h,oud){
  if(!h||!c.live) return [];
  const {nu,ronde:r}=c, fx=h.fx.filter(f=>f.kickoff_time).sort((a,b)=>Date.parse(a.kickoff_time)-Date.parse(b.kickoff_time)), dagen=[...new Set(fx.map(dagVan))], uit=[];
  const er=new Map(oud.filter(q=>q.gw===r.gw).map(q=>[q.dag,q]));
  for(const [i,dag] of dagen.entries()){
    const die=fx.filter(f=>dagVan(f)===dag), dicht=Date.parse(die[0].kickoff_time), q=er.get(dag);
    if(!q){
      /* De volgende vraag komt pas als de vorige dag klaar is, en alleen als alle teams bekend zijn. */
      if(nu<dicht&&fx.every(f=>dagen.indexOf(dagVan(f))>=i||f.finished)&&c.leden.every(e=>c.g.picks[e])){ const opties=kandidaten(c,h,die); if(opties) uit.push({dag,gw:r.gw,dicht:new Date(dicht).toISOString(),opties,punten:null,uitslag:null}); }
      if(nu<dicht) break; continue;
    }
    const begonnen=die.some(f=>f.started), punten=begonnen?Object.fromEntries(q.opties.map(o=>[o.id,dagpunten(c.live.uitleg,o.id,die)])):null;
    const top=punten&&Math.max(...Object.values(punten)), uitslag=begonnen&&die.every(f=>f.finished)?q.opties.filter(o=>punten[o.id]===top).map(o=>o.id):null;
    const na={...q,dicht:nu<Date.parse(q.dicht)?new Date(dicht).toISOString():q.dicht,punten,uitslag}; delete na.keuzes;
    if(Date.parse(na.dicht)!==Date.parse(q.dicht)||JSON.stringify([na.punten,na.uitslag])!==JSON.stringify([orden(q),q.uitslag??null])) uit.push(na);
  }
  /* Is de hele dag afgelast na het sluiten, dan heeft niemand gelijk. */
  for(const q of er.values()) if(!dagen.includes(q.dag)&&nu>Date.parse(q.dicht)&&!q.uitslag){ const {keuzes,...x}=q; uit.push({...x,punten:null,uitslag:[]}); }
  return uit;
}
/* De database bewaart de punten in een eigen volgorde. */
const orden=q=>q.punten?Object.fromEntries(q.opties.map(o=>[o.id,q.punten[o.id]])):null;

const lijstje=l=>l.length<2?l[0]||"":l.slice(0,-1).join(", ")+" en "+l.at(-1);
export function gokMeldingen(c,gokken){
  const uit=[], {nu}=c;
  for(const q of gokken){
    const rest=Date.parse(q.dicht)-nu, koos=new Map(q.keuzes||[]), naar="week&doel=gok";
    if(rest>0&&rest<=4*UUR) for(const e of c.leden) if(!koos.has(e)) uit.push({e,soort:"gok",sleutel:`gok:${q.dag}:${e}`,naar,titel:"Wie haalt vandaag de meeste punten?",tekst:`${lijstje(q.opties.map(o=>o.n)).replace(/ en ([^,]*)$/," of $1")}. Kiezen kan tot ${deel(Date.parse(q.dicht),{hour:"2-digit",minute:"2-digit"})}.`});
    if(q.uitslag?.length&&-rest<30*UUR) for(const e of c.leden) if(q.uitslag.includes(koos.get(e))){ const o=q.opties.find(x=>x.id===koos.get(e)), ook=c.leden.filter(x=>x!==e&&q.uitslag.includes(koos.get(x))).length, p=q.punten?.[o.id];
      uit.push({e,soort:"gok",sleutel:`gokgoed:${q.dag}:${e}`,naar,titel:`Goed gegokt: ${o.n}!`,tekst:`${p===1?"1 punt":`${p} punten`}, de meeste van de vier. ${ook?`${ook===1?"Eén ander had":`${ook} anderen hadden`} het ook goed.`:"Jij was de enige die het goed had."}`}); }
  }
  return uit;
}
