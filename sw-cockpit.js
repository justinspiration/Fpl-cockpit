/* Cockpit openen zonder of met traag internet. De pagina eerst van het net, letters en
   plaatjes uit de opslag. De cijfers bewaart de pagina zelf (cockpit_laden.js). */
const NAAM="cockpit-1", WACHT=4000;
self.addEventListener("install",e=>e.waitUntil((async()=>{
  const c=await caches.open(NAAM), r=await fetch("./cockpit.html",{cache:"no-cache"}), html=await r.clone().text();
  if(r.ok) await c.put("./cockpit.html",r);
  const lijst=new Set(["cockpit.webmanifest",...(html.match(/img\/(?:letters|app)\/[\w.-]+\.(?:woff2|png)/g)||[])]);
  await Promise.all([...lijst].map(p=>c.add("./"+p).catch(()=>{})));
  self.skipWaiting();
})()));
self.addEventListener("activate",e=>e.waitUntil((async()=>{
  for(const n of await caches.keys()) if(/^cockpit-\d+$/.test(n)&&n!==NAAM) await caches.delete(n);
  await self.clients.claim();
})()));
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=="GET"||u.origin!==location.origin) return;
  if(e.request.mode==="navigate") return e.respondWith((async()=>{
    const c=await caches.open(NAAM);
    const net=fetch(e.request).then(r=>{ if(r.ok) e.waitUntil(c.put("./cockpit.html",r.clone())); return r; });
    net.catch(()=>{});
    try{ const r=await Promise.race([net,new Promise(k=>setTimeout(k,WACHT))]); if(r) return r; }catch{}
    return await c.match("./cockpit.html")||net;
  })());
  if(/\.(?:woff2|png|webp|svg)$/.test(u.pathname)) e.respondWith((async()=>{
    const c=await caches.open(NAAM), oud=await c.match(e.request);
    if(oud) return oud;
    const r=await fetch(e.request); if(r.ok) e.waitUntil(c.put(e.request,r.clone())); return r;
  })());
});
