/* De awards als app op het beginscherm: herkennen waar je kijkt, installeren, verversen en offline openen. */
const wijzer=globalThis.navigator||{}, media=q=>!!globalThis.matchMedia?.(q).matches;
export const alsApp=()=>wijzer.standalone===true||media("(display-mode: standalone)");
/* Een iPad meldt zich als Mac, maar heeft wel een aanraakscherm. */
export const apple=()=>/iPhone|iPad|iPod/.test(wijzer.userAgent||"")||/Macintosh/.test(wijzer.userAgent||"")&&wijzer.maxTouchPoints>1;

let vraag=null; /* Android en Chrome vragen het zelf, zodra wij dat toestaan */
export const kanInstalleren=()=>!alsApp()&&(!!vraag||apple());
export const heeftVraag=()=>!!vraag;
export async function installeer(){ const v=vraag; vraag=null; await v?.prompt(); return (await v?.userChoice)?.outcome==="accepted"; }

/* In de app is er geen verversknop en blijft de pagina dagen openstaan. Terug na een kwartier: opnieuw laden,
   behalve als je midden in een venster of een invoerveld zit. */
export const verouderd=(sinds,nu=Date.now())=>nu-sinds>15*60e3;
export function start(teken){
  addEventListener("beforeinstallprompt",e=>{ e.preventDefault(); vraag=e; teken(); });
  addEventListener("appinstalled",()=>{ vraag=null; teken(); });
  if(alsApp()){ const geladen=Date.now();
    document.addEventListener("visibilitychange",()=>{ if(document.visibilityState!=="visible"||!verouderd(geladen)||wijzer.onLine===false) return;
      if(!document.querySelector("dialog[open]")&&!document.activeElement?.matches("input,select,textarea")) location.reload(); }); }
  /* Alleen de awards: het bereik is deze ene pagina, de cockpit merkt er niets van. */
  wijzer.serviceWorker?.register("./sw.js",{scope:"./awards.html"}).catch(()=>{});
}
