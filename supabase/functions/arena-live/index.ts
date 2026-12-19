import {maakFeed} from "./feed.mjs";
const feed=maakFeed();
const keys=Object.values(JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")||"{}"));
const headers={"Access-Control-Allow-Origin":"https://justinspiration.github.io",
  "Access-Control-Allow-Methods":"GET, OPTIONS","Access-Control-Allow-Headers":"apikey",
  "Cache-Control":"no-store"};
Deno.serve(async (req:Request)=>{
  if(req.method==="OPTIONS")return new Response(null,{headers,status:204});
  if(req.method!=="GET")return new Response(null,{headers,status:405});
  const key=req.headers.get("apikey");
  if(!key||!keys.includes(key))return new Response(null,{headers,status:401});
  try{return Response.json(await feed(),{headers});}
  catch{return Response.json({fout:"FPL niet beschikbaar"},{headers,status:503});}
});
