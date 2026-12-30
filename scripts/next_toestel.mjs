/* De awards als app op het beginscherm: herkennen waar je kijkt, installeren, verversen en offline openen. */
const wijzer=globalThis.navigator||{}, media=q=>!!globalThis.matchMedia?.(q).matches;
export const alsApp=()=>wijzer.standalone===true||media("(display-mode: standalone)");
/* Een iPad meldt zich als Mac, maar heeft wel een aanraakscherm. */
export const apple=()=>/iPhone|iPad|iPod/.test(wijzer.userAgent||"")||/Macintosh/.test(wijzer.userAgent||"")&&wijzer.maxTouchPoints>1;

let vraag=null; /* Android en Chrome vragen het zelf, zodra wij dat toestaan */
export const kanInstalleren=()=>!alsApp()&&(!!vraag||apple());
export const heeftVraag=()=>!!vraag;
export async function installeer(){ const v=vraag; vraag=null; await v?.prompt(); return (await v?.userChoice)?.outcome==="accepted"; }

/* Meldingen. Op een iPhone bestaan ze alleen in de app op het beginscherm. */
export const kanMelden=()=>!!wijzer.serviceWorker&&"PushManager" in globalThis&&"Notification" in globalThis;
export const geblokkeerd=()=>globalThis.Notification?.permission==="denied";
const plat=s=>s&&(j=>({adres:j.endpoint,p256dh:j.keys?.p256dh,auth:j.keys?.auth}))(s.toJSON());
const dienst=async()=>(await wijzer.serviceWorker.ready).pushManager;
export const abonnement=async()=>plat(await (await dienst()).getSubscription());
export function sleutelBytes(x,y){
  const uit=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));
  return new Uint8Array([4,...uit(x),...uit(y)]);
}
export async function abonneer(x,y){
  const p=await dienst(), sleutel=sleutelBytes(x,y), oud=await p.getSubscription(), had=oud&&new Uint8Array(oud.options?.applicationServerKey||[]);
  /* Een abonnement op een andere sleutel kan onze berichten niet ontvangen. */
  if(oud&&(had.length!==sleutel.length||had.some((b,i)=>b!==sleutel[i]))) await oud.unsubscribe();
  return plat(await p.subscribe({userVisibleOnly:true,applicationServerKey:sleutel}));
}

/* In de app is er geen verversknop en blijft de pagina dagen openstaan. Terug na een kwartier: opnieuw laden,
   behalve als je midden in een venster of een invoerveld zit. */
export const verouderd=(sinds,nu=Date.now())=>nu-sinds>15*60e3;
/* Staan er nieuwe awards online? Dan mag de pagina zichzelf één keer verversen, ook als hij gewoon openstaat. */
export const nieuweWeek=(gw,laatste,al)=>Number.isInteger(gw)&&Number.isInteger(laatste)&&gw>laatste&&String(gw)!==al;
const bezigMetIets=()=>!!document.querySelector("dialog[open]")||!!document.activeElement?.matches("input,select,textarea");
function volgAwards(laatste){
  let gekeken=Date.now();
  const kijk=async()=>{
    if(document.visibilityState!=="visible"||wijzer.onLine===false||Date.now()-gekeken<60e3||bezigMetIets()) return; gekeken=Date.now();
    try{ const {gw}=await (await fetch("data/meldingen.json",{cache:"no-cache"})).json();
      if(!nieuweWeek(gw,laatste(),sessionStorage.getItem("awVers"))||bezigMetIets()) return;
      sessionStorage.setItem("awVers",gw); location.reload(); }catch{}
  };
  document.addEventListener("visibilitychange",kijk); setInterval(kijk,5*60e3);
}
/* Een plek in de app: onderdeel, en eventueel wat daar open of in beeld hoort te staan. */
export const isPlek=naar=>/^[a-z]+(\/[a-z]+)?(&doel=[a-z]+(\|[\w:,-]+)+)?$/.test(naar||"");
export function start(teken,geluid,laatste,spring){
  if(laatste) volgAwards(laatste);
  addEventListener("pointerdown",()=>geluid?.maakKlaar());
  addEventListener("beforeinstallprompt",e=>{ e.preventDefault(); vraag=e; teken(); });
  addEventListener("appinstalled",()=>{ vraag=null; teken(); });
  if(alsApp()){ const geladen=Date.now();
    document.addEventListener("visibilitychange",()=>{ if(document.visibilityState!=="visible"||!verouderd(geladen)||wijzer.onLine===false) return;
      if(!bezigMetIets()) location.reload(); }); }
  /* Op een melding getikt terwijl de app nog openstond. Live onderdelen halen zichzelf bij, de rest laadt opnieuw. */
  wijzer.serviceWorker?.addEventListener?.("message",e=>{ /* Goals, assists en clean sheets hoor je al zodra de punten in de app binnenkomen. */
    if(e.data?.sein) return /^(goal|assist|nul)/.test(e.data.merk||"")?undefined:geluid?.speel();
    const naar=e.data?.naar; if(!isPlek(naar)||!bezigMetIets()&&spring?.(naar)) return;
    history.replaceState(null,"","#awblad="+naar); location.reload(); });
  /* Alleen de awards: het bereik is deze ene pagina, de cockpit merkt er niets van. */
  wijzer.serviceWorker?.register("./sw.js",{scope:"./awards.html"}).catch(()=>{});
}
