import {nieuweSleutel,stuur,bericht} from "./push.mjs";
/* Aangeroepen door de klok in de database, met een sein dat alleen die twee kennen. */
const url=Deno.env.get("SUPABASE_URL"), key=Object.values(JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")||"{}"))[0] as string;
const DATA="https://raw.githubusercontent.com/justinspiration/Fpl-cockpit/main/data/awards.json";
Deno.serve(async (req:Request)=>{
  const sein=req.headers.get("x-sein"); if(req.method!=="POST"||!sein) return new Response(null,{status:401});
  const dienst=async(actie:string,gegevens:unknown=null)=>{
    const r=await fetch(url+"/rest/v1/rpc/arena_melding_dienst",{method:"POST",headers:{apikey:key,"Content-Type":"application/json"},body:JSON.stringify({sein,actie,gegevens}),signal:AbortSignal.timeout(15000)});
    if(!r.ok) throw Object.assign(Error("dienst "+r.status),{status:r.status}); return r.json(); };
  try{
    let d=await dienst("klaar"), lijst=d.berichten;
    if(!d.vapid) d={...d,vapid:(await dienst("sleutel",await nieuweSleutel())).vapid};
    if(d.wacht){ const j=await fetch(DATA,{signal:AbortSignal.timeout(15000)}).then(r=>r.ok?r.json():null).catch(()=>null), w=j?.archief?.gameweeks?.[d.wacht];
      if(w&&!w.voorlopig&&j.awards?.gameweeks?.[d.wacht]) lijst=lijst.concat((await dienst("wrapped",d.wacht)).berichten); }
    const uit=await Promise.all(lijst.map((b:any)=>stuur(b,bericht(b),d.vapid)));
    const weg=lijst.filter((_:unknown,i:number)=>uit[i]==="weg").map((b:any)=>b.adres); if(weg.length) await dienst("weg",weg);
    if(uit.length) console.log("meldingen",JSON.stringify(uit));
    return Response.json({verstuurd:uit.filter(x=>x==="ok").length,mislukt:uit.filter(x=>x!=="ok").length});
  }catch(e){ console.error(String(e)); return new Response(null,{status:(e as any).status===400?401:503}); }
});
