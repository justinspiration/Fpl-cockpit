// Alleen openbare FPL-data. De bezoeker kan geen bron of entry-id meegeven.
const basis="https://fantasy.premierleague.com/api/";
async function lees(pad){
  const res=await fetch(basis+pad,{signal:AbortSignal.timeout(9000),redirect:"error"});
  if(!res.ok)throw Error("FPL "+res.status);
  return res.json();
}

export function stand(teams,spelers,duels){
  const stats=new Map(spelers.map(p=>[p.id,p.stats]));
  const bezig=new Set(), later=new Set();
  for(const d of duels){
    if(d.finished||d.finished_provisional)continue;
    const set=d.started?bezig:later;
    set.add(d.team_h);set.add(d.team_a);
  }
  return teams.map(({entry,picks,entry_history:h})=>{
    if(picks.length!==15||new Set(picks.map(p=>p.element)).size!==15||
       !Number.isInteger(h.event_transfers_cost)||h.event_transfers_cost<0)throw Error("Onvolledig team");
    let punten=-h.event_transfers_cost, speelt=0, teGaan=0;
    for(const {element,multiplier} of picks){
      const p=stats.get(element);
      if(!p||!Number.isInteger(p.total_points)||![0,1,2,3].includes(multiplier))throw Error("Onvolledige speler");
      punten+=p.total_points*multiplier;
      if(multiplier&&bezig.has(p.team))speelt++;
      if(multiplier&&later.has(p.team))teGaan++;
    }
    return {entry,punten,speelt,teGaan,hits:h.event_transfers_cost};
  }).sort((a,b)=>b.punten-a.punten);
}

// Deel ook lopende verzoeken binnen een warme functie-instantie.
export function maakFeed(get=lees,klok=Date.now){
  const cache=new Map();
  function haal(k,ms,fn){
    const oud=cache.get(k);
    if(oud&&oud.tot>klok())return oud.data;
    const data=fn().catch(e=>{if(cache.get(k)?.data===data)cache.delete(k);throw e;});
    cache.set(k,{tot:klok()+ms,data});
    return data;
  }
  return ()=>haal("stand",55000,async()=>{
    const bs=await haal("bs",240000,()=>get("bootstrap-static/"));
    const event=bs.events.find(e=>e.is_current);
    if(!event)throw Error("Geen gameweek");
    const gw=event.id;
    const fx=await get("fixtures/?event="+gw);
    if(!fx.length)throw Error("Geen programma");
    const actief=fx.some(f=>f.started&&!f.finished&&!f.finished_provisional);
    const start=fx.filter(f=>!f.started&&f.kickoff_time).map(f=>f.kickoff_time).sort()[0];
    const tijd=new Date(klok()).toISOString();
    if(event.finished||!fx.some(f=>f.started))return {gw,tijd,actief:false,start,rijen:[]};
    const teams=await haal("teams"+gw,actief?600000:180000,async()=>{
      const league=await get("leagues-classic/81158/standings/");
      const ids=league.standings.results.map(r=>r.entry);
      if(!ids.length||ids.length>30||league.standings.has_next||!ids.every(Number.isInteger))throw Error("League onvolledig");
      const lijst=[];
      for(let i=0;i<ids.length;i+=5){
        lijst.push(...await Promise.all(ids.slice(i,i+5).map(async entry=>{
          const {picks,entry_history}=await get("entry/"+entry+"/event/"+gw+"/picks/");
          if(entry_history?.event!==gw||picks?.length!==15)throw Error("Selectie nog niet gepubliceerd");
          return {entry:String(entry),picks,entry_history};
        })));
      }
      return lijst;
    });
    const data=await get("event/"+gw+"/live/");
    const clubs=new Map(bs.elements.map(p=>[p.id,p.team]));
    const spelers=data.elements.map(p=>({id:p.id,stats:{...p.stats,team:clubs.get(p.id)}}));
    return {gw,tijd:new Date(klok()).toISOString(),actief,start,rijen:stand(teams,spelers,fx)};
  });
}
