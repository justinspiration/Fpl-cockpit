import {nieuweSleutel,stuur} from "./push.mjs";
import {momenten,kies,kort,bezigeRonde,wakker,proef,meet,wil,N} from "./momenten.mjs";
import {tijdlijn,reacties,geruild} from "./tijdlijn.mjs";
import {gespeeld} from "./spel.mjs";
import {vragen,gokMeldingen} from "./gok.mjs";
/* Aangeroepen door de klok in de database, met een sein dat alleen die twee kennen. */
const url=Deno.env.get("SUPABASE_URL"), key=Object.values(JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")||"{}"))[0] as string;
const WEEK="https://raw.githubusercontent.com/justinspiration/Fpl-cockpit/main/data/meldingen.json", FPL="https://fantasy.premierleague.com/api/";
const json=async(u:string)=>{ const r=await fetch(u,{signal:AbortSignal.timeout(12000)}); if(!r.ok) throw Error(r.status+" "+u.slice(0,80)); return r.json(); };

/* Wie iemand in de laatste drie gameweeks verkocht en nu niet meer heeft. Een Free Hit is geen verkoop. */
const verkocht=(lijst:any[],gw:number,team:any)=>{ const heeft=new Set(team.p.map((p:any)=>p[0])), uit=new Map();
  for(const x of lijst) if(x.event>gw-3&&x.event<=gw&&!(x.event===gw&&team.chip==="freehit")&&!heeft.has(x.element_out)) uit.set(x.element_out,Math.max(x.event,uit.get(x.element_out)||0)); return [...uit]; };
/* Vult het geheugen aan met selecties en namen, en haalt de actuele punten op. */
async function speelronde(gw:number,leden:string[],oud:any){
  const g=oud?.gw===gw?oud:{gw,picks:{},spelers:{},clubs:{},voor:{},nieuws:oud?.nieuws}, fixtures=(await json(FPL+"fixtures/?event="+gw)).map(gespeeld); g.verkocht||={}; g.ruil||={};
  if(!fixtures.length) throw Error("geen programma");
  await Promise.all(leden.filter(e=>g.picks[e]?.chip===undefined).map(async e=>{ const j=await json(`${FPL}entry/${e}/event/${gw}/picks/`).catch(()=>null); if(j?.entry_history?.event===gw&&j.picks?.length===15) g.picks[e]=kort(j); }));
  await Promise.all(leden.filter(e=>g.picks[e]&&(!g.verkocht[e]||!g.ruil[e])).map(async e=>{ const l=await json(`${FPL}entry/${e}/transfers/`).catch(()=>null); if(Array.isArray(l)){ g.verkocht[e]=verkocht(l,gw,g.picks[e]); g.ruil[e]=geruild(l,gw); } }));
  const makers=fixtures.flatMap((f:any)=>(f.stats||[]).filter((s:any)=>["goals_scored","assists"].includes(s.identifier)).flatMap((s:any)=>[...s.h,...s.a].map((x:any)=>x.element)));
  const ids=new Set([...Object.values(g.picks).flatMap((t:any)=>t.p.map((p:any)=>p[0])),...Object.values(g.verkocht).flatMap((l:any)=>l.map((v:any)=>v[0])),...Object.values(g.ruil).flat(2) as number[],...makers]);
  if(!g.kort||[...ids].some((id:any)=>!g.spelers[id]?.p)){ const b=await json(FPL+"bootstrap-static/");
    for(const p of b.elements) if(ids.has(p.id)) g.spelers[p.id]={n:p.web_name,t:p.team,p:["","GKP","DEF","MID","FWD"][p.element_type]}; g.kort={}; for(const t of b.teams){ g.clubs[t.id]=t.name; g.kort[t.id]=t.short_name; } }
  const live=fixtures.some((f:any)=>f.started)?await json(`${FPL}event/${gw}/live/`):{elements:[]};
  return {g,live:{fixtures,elementen:new Map(live.elements.map((p:any)=>[p.id,p.stats])),uitleg:new Map(live.elements.map((p:any)=>[p.id,p.explain||[]]))}};
}

Deno.serve(async (req:Request)=>{
  const sein=req.headers.get("x-sein"); if(req.method!=="POST"||!sein) return new Response(null,{status:401});
  const dienst=async(actie:string,gegevens:unknown=null)=>{
    const r=await fetch(url+"/rest/v1/rpc/arena_melding_dienst",{method:"POST",headers:{apikey:key,"Content-Type":"application/json"},body:JSON.stringify({sein,actie,gegevens}),signal:AbortSignal.timeout(15000)});
    if(!r.ok) throw Object.assign(Error("dienst "+r.status),{status:r.status}); return r.json(); };
  const lijn=async(ronde:number,momenten:unknown[]=[])=>{
    const r=await fetch(url+"/rest/v1/rpc/arena_tijdlijn_dienst",{method:"POST",headers:{apikey:key,"Content-Type":"application/json"},body:JSON.stringify({sein,ronde,momenten}),signal:AbortSignal.timeout(15000)});
    if(!r.ok) throw Error("tijdlijn "+r.status); return r.json(); };
  const gok=async(vragen:unknown[]=[])=>{
    const r=await fetch(url+"/rest/v1/rpc/arena_gok_dienst",{method:"POST",headers:{apikey:key,"Content-Type":"application/json"},body:JSON.stringify({sein,vragen}),signal:AbortSignal.timeout(15000)});
    if(!r.ok) throw Error("gok "+r.status); return r.json(); };
  try{
    const {test}=await req.json().catch(()=>({}));
    const d=await dienst("lees"); if(!d.vapid) d.vapid=(await dienst("sleutel",await nieuweSleutel())).vapid;
    const zend=async(lijst:any[])=>{
      const uit=await Promise.all(lijst.map(({t,b}:any)=>stuur(t,{titel:b.titel,tekst:b.tekst,naar:b.naar,merk:b.soort==="duel"?"duel":b.sleutel||"proef"},d.vapid,b.soort==="kapitein"||b.soort==="goal"?1800:b.soort==="prijzen"||b.soort==="uitslag"||b.soort==="nieuws"||b.soort==="prijs"?86400:10800).catch(e=>"fout "+e)));
      const weg=lijst.filter((_:unknown,i:number)=>uit[i]==="weg").map((x:any)=>x.t.adres); if(weg.length) await dienst("weg",weg);
      if(uit.length) console.log("meldingen",JSON.stringify(uit.map((u,i)=>[lijst[i].b.sleutel||"proef",u])));
      return Response.json({verstuurd:uit.filter(x=>x==="ok").length,mislukt:uit.filter(x=>x!=="ok").length}); };
    if(test) return await zend(d.toestellen.filter((t:any)=>t.adres===test).map((t:any)=>({t,b:proef()})));

    const nu=Date.parse(d.nu), ronde=bezigeRonde(d.rondes,nu), c:any={nu,leden:d.leden,rondes:d.rondes,ronde,week:null,live:null,g:null,bron:null}, voor=JSON.stringify(d.geheugen);
    const overdag=wakker(nu);
    if(overdag||d.geheugen?.live||ronde&&d.geheugen&&!d.geheugen.doel){
      /* Blessures en prijzen veranderen niet elke 5 minuten: een keer per kwartier kijken is genoeg. */
      const kwartier=overdag&&new Date(nu).getUTCMinutes()%15===0;
      const [week,spel,bron]=await Promise.all([overdag?json(WEEK).catch(e=>{ console.error(String(e)); return null; }):null,
        ronde&&!(d.geheugen?.gw===ronde.gw&&d.geheugen.af&&d.geheugen.doel)?speelronde(ronde.gw,d.leden,d.geheugen).catch(e=>{ console.error(String(e)); return null; }):null,
        kwartier?json(FPL+"bootstrap-static/").catch(e=>{ console.error(String(e)); return null; }):null]);
      c.week=week; if(spel){ c.g=spel.g; c.live=spel.live; } else c.g=d.geheugen;
      if(bron) c.bron=new Map(bron.elements.map((p:any)=>[p.id,meet(p)]));
    }
    const alle=momenten(c);
    /* De tijdlijn staat los van de meldingen: gaat hij mis, dan gaan die gewoon door. */
    let bewaard=true;
    if(ronde) try{
      let t=await lijn(ronde.gw); const nieuwe=c.live?tijdlijn(c,c.h,t.momenten):[]; if(nieuwe.length) t=await lijn(ronde.gw,nieuwe);
      if(overdag) alle.push(...reacties(t.momenten,t.reacties,nu,N));
    }catch(e){ bewaard=false; console.error(String(e)); }
    /* Ook de snelle gok staat op zichzelf. */
    if(ronde) try{
      let q=await gok(); const anders=vragen(c,c.h,q); if(anders.length) q=await gok(anders);
      if(overdag) alle.push(...gokMeldingen(c,q));
    }catch(e){ bewaard=false; console.error(String(e)); }
    if(c.live){ const fx=c.live.fixtures;
      /* Alles gespeeld en nagekeken: tot de volgende ronde hoeft de FPL-site niet meer belast te worden. */
      if(bewaard&&fx.every((f:any)=>f.dicht)) c.g.af=true;
      /* Rond een wedstrijd kijkt de klok elke minuut, tot de bonus vaststaat. */
      c.g.live=!c.g.af&&fx.some((f:any)=>{ const t=nu-Date.parse(f.kickoff_time); return !f.finished&&t>-6*60e3&&t<5*3600e3; }); }
    else if(c.g?.live&&(c.g.gw!==ronde?.gw||c.g.af)) c.g.live=false;
    const nieuw=new Set(alle.length?await dienst("claim",alle.map((b:any)=>b.sleutel)):[]);
    if(c.g&&JSON.stringify(c.g)!==voor) await dienst("onthoud",c.g);
    return await zend(d.toestellen.flatMap((t:any)=>kies(alle.filter((b:any)=>b.e===t.entry&&wil(t.uit,b.soort)),nieuw).map((b:any)=>({t,b}))));
  }catch(e){ console.error(String(e)); return new Response(null,{status:(e as any).status===400?401:503}); }
});
