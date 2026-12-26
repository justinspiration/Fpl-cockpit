import {nieuweSleutel,stuur} from "./push.mjs";
import {momenten,kies,kort,bezigeRonde,wakker,proef,meet,wil} from "./momenten.mjs";
/* Aangeroepen door de klok in de database, met een sein dat alleen die twee kennen. */
const url=Deno.env.get("SUPABASE_URL"), key=Object.values(JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")||"{}"))[0] as string;
const WEEK="https://raw.githubusercontent.com/justinspiration/Fpl-cockpit/main/data/meldingen.json", FPL="https://fantasy.premierleague.com/api/";
const json=async(u:string)=>{ const r=await fetch(u,{signal:AbortSignal.timeout(12000)}); if(!r.ok) throw Error(r.status+" "+u.slice(0,80)); return r.json(); };

/* Vult het geheugen aan met selecties en namen, en haalt de actuele punten op. */
async function speelronde(gw:number,leden:string[],oud:any){
  const g=oud?.gw===gw?oud:{gw,picks:{},spelers:{},clubs:{},voor:{},nieuws:oud?.nieuws}, fixtures=await json(FPL+"fixtures/?event="+gw);
  if(!fixtures.length) throw Error("geen programma");
  const mist=leden.filter(e=>!g.picks[e]);
  await Promise.all(mist.map(async e=>{ const j=await json(`${FPL}entry/${e}/event/${gw}/picks/`).catch(()=>null); if(j?.entry_history?.event===gw&&j.picks?.length===15) g.picks[e]=kort(j); }));
  const ids=new Set(Object.values(g.picks).flatMap((t:any)=>t.p.map((p:any)=>p[0])));
  if([...ids].some((id:any)=>!g.spelers[id]?.p)){ const b=await json(FPL+"bootstrap-static/");
    for(const p of b.elements) if(ids.has(p.id)) g.spelers[p.id]={n:p.web_name,t:p.team,p:["","GKP","DEF","MID","FWD"][p.element_type]}; for(const t of b.teams) g.clubs[t.id]=t.name; }
  const live=fixtures.some((f:any)=>f.started)?await json(`${FPL}event/${gw}/live/`):{elements:[]};
  return {g,live:{fixtures,elementen:new Map(live.elements.map((p:any)=>[p.id,p.stats]))}};
}

Deno.serve(async (req:Request)=>{
  const sein=req.headers.get("x-sein"); if(req.method!=="POST"||!sein) return new Response(null,{status:401});
  const dienst=async(actie:string,gegevens:unknown=null)=>{
    const r=await fetch(url+"/rest/v1/rpc/arena_melding_dienst",{method:"POST",headers:{apikey:key,"Content-Type":"application/json"},body:JSON.stringify({sein,actie,gegevens}),signal:AbortSignal.timeout(15000)});
    if(!r.ok) throw Object.assign(Error("dienst "+r.status),{status:r.status}); return r.json(); };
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
    if(wakker(nu)){
      /* Blessures en prijzen veranderen niet elke 5 minuten: een keer per kwartier kijken is genoeg. */
      const kwartier=new Date(nu).getUTCMinutes()%15<5;
      const [week,spel,bron]=await Promise.all([json(WEEK).catch(e=>{ console.error(String(e)); return null; }),
        ronde&&!(d.geheugen?.gw===ronde.gw&&d.geheugen.af)?speelronde(ronde.gw,d.leden,d.geheugen).catch(e=>{ console.error(String(e)); return null; }):null,
        kwartier?json(FPL+"bootstrap-static/").catch(e=>{ console.error(String(e)); return null; }):null]);
      c.week=week; if(spel){ c.g=spel.g; c.live=spel.live; } else c.g=d.geheugen;
      if(bron) c.bron=new Map(bron.elements.map((p:any)=>[p.id,meet(p)]));
    }
    const alle=momenten(c);
    /* Alles gespeeld en nagekeken: tot de volgende ronde hoeft de FPL-site niet meer belast te worden. */
    if(c.g&&c.live?.fixtures.every((f:any)=>f.finished)) c.g.af=true;
    const nieuw=new Set(alle.length?await dienst("claim",alle.map((b:any)=>b.sleutel)):[]);
    if(c.g&&JSON.stringify(c.g)!==voor) await dienst("onthoud",c.g);
    return await zend(d.toestellen.flatMap((t:any)=>kies(alle.filter((b:any)=>b.e===t.entry&&wil(t.uit,b.soort)),nieuw).map((b:any)=>({t,b}))));
  }catch(e){ console.error(String(e)); return new Response(null,{status:(e as any).status===400?401:503}); }
});
