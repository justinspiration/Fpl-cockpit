/* Offline openen van awards.html. Eerst het netwerk, zodat je altijd de nieuwste stand ziet; lukt dat niet
   of duurt het te lang, dan de laatst bewaarde versie. Cijfers uit de opslag krijgen een merkje mee. */
const NAAM="awards-1", WACHT=5000;
const schoon=u=>u.origin+u.pathname;

async function bewaar(verzoek,antwoord){
  if(!antwoord.ok) return;
  const c=await caches.open(NAAM), u=new URL(verzoek.url||verzoek,location.href);
  if(u.searchParams.has("v")) for(const k of await c.keys()) { const o=new URL(k.url); if(o.searchParams.has("v")&&schoon(o)===schoon(u)&&o.href!==u.href) await c.delete(k); }
  await c.put(u.pathname.endsWith("/awards.html")?schoon(u):u.href,antwoord);
}
async function uitOpslag(u){
  const r=await (await caches.open(NAAM)).match(u.pathname.endsWith("/awards.html")?schoon(u):u.href);
  if(!r||!u.pathname.endsWith("/data/awards.json")) return r;
  const h=new Headers(r.headers); h.set("x-opgeslagen","1"); return new Response(r.body,{status:200,headers:h});
}
async function netwerkEerst(e,u){
  const net=fetch(e.request).then(r=>{ e.waitUntil(bewaar(e.request,r.clone()).catch(()=>{})); return r; });
  net.catch(()=>{});
  const klok=new Promise(k=>setTimeout(k,WACHT));
  try{ const r=await Promise.race([net,klok]); if(r) return r; }catch{}
  return await uitOpslag(u)||net;
}
async function opslagEerst(e,u,ververs){
  const oud=await uitOpslag(u), net=()=>fetch(e.request).then(r=>{ e.waitUntil(bewaar(e.request,r.clone()).catch(()=>{})); return r; });
  if(oud){ if(ververs) e.waitUntil(net().catch(()=>{})); return oud; }
  return net();
}

self.addEventListener("install",e=>e.waitUntil((async()=>{
  const r=await fetch("./awards.html",{cache:"no-cache"}), html=await r.clone().text();
  await bewaar("./awards.html",r);
  /* Alles wat de pagina zelf noemt alvast bewaren. Ontbreekt er iets, dan komt het bij het volgende bezoek. */
  const lijst=new Set(["data/awards.json",...(html.match(/scripts\/[\w.]+\.(?:mjs|js|css)(?:\?v=\w+)?/g)||[]),...(html.match(/img\/app\/[\w.-]+\.png/g)||[]).filter(x=>!x.includes("start"))]);
  await Promise.all([...lijst].map(async p=>{ try{ await bewaar("./"+p,await fetch("./"+p)); }catch{} }));
  self.skipWaiting();
})()));
self.addEventListener("activate",e=>e.waitUntil((async()=>{
  for(const n of await caches.keys()) if(n.startsWith("awards-")&&n!==NAAM) await caches.delete(n);
  await self.clients.claim();
})()));
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=="GET") return;
  if(u.origin==="https://fonts.googleapis.com"||u.origin==="https://fonts.gstatic.com") return e.respondWith(opslagEerst(e,u,false));
  /* index.html alleen voor de inloginstellingen: die horen vers te zijn. */
  if(u.origin!==location.origin||u.pathname.endsWith("/index.html")) return;
  if(u.searchParams.has("v")) return e.respondWith(opslagEerst(e,u,false));
  if(/\.(?:webp|png)$/.test(u.pathname)) return e.respondWith(opslagEerst(e,u,true));
  e.respondWith(netwerkEerst(e,u));
});
