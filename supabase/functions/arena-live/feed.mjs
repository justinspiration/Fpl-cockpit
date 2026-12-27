import {wissel,speelstaat} from "./wissels.mjs";
// Alleen openbare FPL-data. De bezoeker kiest hooguit een gespeelde gameweek, nooit een bron of entry-id.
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

const SOORT=["","GKP","DEF","MID","FWD"];
/* Zolang FPL de wissels niet heeft doorgevoerd, doen wij dat alvast. Daarna gelden die van FPL. */
export function metWissels(teams,live,fx,bs){
  const kaart=new Map(bs.elements.map(p=>[p.id,p])), stats=new Map(live.map(p=>[p.id,p.stats])), staat=new Map();
  const van=id=>{
    if(!staat.has(id)){const k=kaart.get(id);staat.set(id,{p:SOORT[k?.element_type],...speelstaat(stats.get(id),fx.filter(f=>f.team_h===k?.team||f.team_a===k?.team))});}
    return staat.get(id);
  };
  return teams.map(t=>{
    if(t.automatic_subs?.length)return t;
    const rij=[...t.picks].sort((a,b)=>a.position-b.position), los=new Map(rij.map(p=>[p.element,p]));
    const {p,w}=wissel(rij.map(p=>[p.element,p.multiplier,p.is_captain?1:0,p.is_vice_captain?1:0]),van);
    return {...t,picks:p.map(([id,x],i)=>({...los.get(id),multiplier:x,position:i+1})),automatic_subs:w.map(([uit,erin])=>({element_out:uit,element_in:erin}))};
  });
}

/* Bonus zoals die nu zou vallen: de drie hoogste BPS per wedstrijd, gelijken delen de plek. Zodra FPL de
   echte bonus heeft toegekend zit die al in de punten, en geeft dit niets meer. */
export function voorlopigeBonus(f){
  const van=k=>{ const s=(f.stats||[]).find(x=>x.identifier===k); return s?[...s.h,...s.a]:[]; };
  if(!f.started||f.finished||van("bonus").length)return {};
  const bps=van("bps").filter(x=>x.value>0), uit={};
  for(const x of bps){ const plek=1+bps.filter(y=>y.value>x.value).length; if(plek<=3)uit[x.element]=4-plek; }
  return uit;
}

/* Alles voor de teamsheets: selecties, wedstrijden en per speler waar de punten vandaan komen. */
export function ploegen(teams,live,fx,bs){
  const club=new Map(bs.teams.map(t=>[t.id,t.short_name])), kaart=new Map(bs.elements.map(p=>[p.id,p]));
  const stats=new Map(live.map(p=>[p.id,p])), bonus=fx.map(f=>[f.id,voorlopigeBonus(f)]), spelers={};
  const vul=(doel,id)=>{
    const k=kaart.get(id), l=stats.get(id);
    if(!k)throw Error("Onbekende speler");
    doel[id]={n:k.web_name,t:club.get(k.team),p:SOORT[k.element_type],pt:l?.stats.total_points??0,min:l?.stats.minutes??0,
      op:(l?.explain||[]).map(e=>[e.fixture,e.stats.filter(s=>s.points||s.identifier==="minutes"&&s.value).map(s=>[s.identifier,s.value,s.points])]).filter(e=>e[1].length),
      vb:bonus.filter(([,b])=>b[id]).map(([f,b])=>[f,b[id]])};
  };
  for(const {element:id} of teams.flatMap(t=>t.picks))if(!spelers[id])vul(spelers,id);
  /* Wie niemand in de league (meer) heeft: de punten van iedereen, en de opbouw van wie iets deed. */
  const los={}, DAAD=["goals_scored","assists","penalties_saved","penalties_missed","red_cards","own_goals"];
  for(const p of live)if(!spelers[p.id]&&kaart.has(p.id)&&DAAD.some(k=>p.stats[k]))vul(los,p.id);
  const pt=Object.fromEntries(live.filter(p=>p.stats.minutes||p.stats.total_points).map(p=>[p.id,p.stats.total_points]));
  return {pt,los,
    ploegen:teams.map(t=>({e:t.entry,chip:t.active_chip||null,straf:t.entry_history.event_transfers_cost,
      w:(t.automatic_subs||[]).map(s=>[s.element_out,s.element_in]),
      p:[...t.picks].sort((a,b)=>a.position-b.position).map(p=>[p.element,p.multiplier,p.is_captain?1:0,p.is_vice_captain?1:0])})),
    spelers,
    wedstrijden:fx.map(f=>({id:f.id,h:club.get(f.team_h),a:club.get(f.team_a),k:f.kickoff_time,sh:f.team_h_score,sa:f.team_a_score,min:f.minutes,
      st:f.finished||f.finished_provisional?2:f.started?1:0})),
  };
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
  const bsNu=()=>haal("bs",240000,()=>get("bootstrap-static/"));
  const selecties=(gw,ms)=>haal("teams"+gw,ms,async()=>{
    const league=await get("leagues-classic/81158/standings/");
    const ids=league.standings.results.map(r=>r.entry);
    if(!ids.length||ids.length>30||league.standings.has_next||!ids.every(Number.isInteger))throw Error("League onvolledig");
    const lijst=[];
    for(let i=0;i<ids.length;i+=5){
      lijst.push(...await Promise.all(ids.slice(i,i+5).map(async entry=>{
        const {picks,entry_history,active_chip,automatic_subs}=await get("entry/"+entry+"/event/"+gw+"/picks/");
        if(entry_history?.event!==gw||picks?.length!==15)throw Error("Selectie nog niet gepubliceerd");
        return {entry:String(entry),picks,entry_history,active_chip,automatic_subs};
      })));
    }
    return lijst;
  });
  const nu=()=>haal("stand",55000,async()=>{
    const bs=await bsNu();
    const event=bs.events.find(e=>e.is_current);
    if(!event)throw Error("Geen gameweek");
    const gw=event.id;
    const fx=await get("fixtures/?event="+gw);
    if(!fx.length)throw Error("Geen programma");
    const actief=fx.some(f=>f.started&&!f.finished&&!f.finished_provisional);
    const start=fx.filter(f=>!f.started&&f.kickoff_time).map(f=>f.kickoff_time).sort()[0];
    const begonnen=fx.some(f=>f.started);
    const telt=begonnen&&!event.finished;
    /* Vlak na de deadline staan de selecties er nog niet: dan alleen het programma. */
    const kaal=await selecties(gw,actief?600000:180000).catch(e=>{if(telt)throw e;return [];});
    const data=begonnen?await get("event/"+gw+"/live/"):{elements:[]};
    const teams=telt?metWissels(kaal,data.elements,fx,bs):kaal;
    const clubs=new Map(bs.elements.map(p=>[p.id,p.team]));
    const spelers=data.elements.map(p=>({id:p.id,stats:{...p.stats,team:clubs.get(p.id)}}));
    return {gw,tijd:new Date(klok()).toISOString(),actief,start,klaar:!!event.finished,
      rijen:telt?stand(teams,spelers,fx):[],...ploegen(teams,data.elements,fx,bs)};
  });
  /* Een eerdere gameweek staat vast: een uur bewaren is ruim genoeg. */
  const terug=gw=>haal("gw"+gw,3600000,async()=>{
    const bs=await bsNu();
    const [fx,teams,data]=await Promise.all([get("fixtures/?event="+gw),selecties(gw,3600000),get("event/"+gw+"/live/")]);
    return {gw,tijd:new Date(klok()).toISOString(),actief:false,klaar:true,rijen:[],...ploegen(teams,data.elements,fx,bs)};
  });
  return async gevraagd=>{
    if(gevraagd==null)return nu();
    const huidig=(await bsNu()).events.find(e=>e.is_current)?.id;
    if(!Number.isInteger(gevraagd)||gevraagd<1||!huidig||gevraagd>huidig)throw Object.assign(Error("Onbekende gameweek"),{status:400});
    return gevraagd===huidig?nu():terug(gevraagd);
  };
}
