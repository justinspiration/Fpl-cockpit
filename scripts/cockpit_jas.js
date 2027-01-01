/* ══ DE JAS: dezelfde cockpit, met de werking van de awards-app ════════════
   Vijf knoppen onderin. Research is verdeeld over Spelers en Data, omdat je
   die twee het vaakst opent; alles wat verder bestond staat onder Meer. */
IK.shirt5='<path d="M8 3 3.5 5.5 5 10l2-.7V21h10V9.300l2 .7 1.5-4.500L16 3a4 4 0 0 1-8 0Z"/>';
IK.data5='<path d="M4 20V11M10 20V4M16 20v-7M22 20H2"/>';
IK.speler5='<circle cx="12" cy="8" r="4"/><path d="M4.5 21a7.5 7.5 0 0 1 15 0"/>';
IK.meer5='<circle cx="5" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="19" cy="12" r="1.6" fill="currentColor"/>';
IK.stel5='<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.5"/><circle cx="8" cy="17" r="2.5"/>';
SUBTABS.research=[["speler","Zoeken",""],["vgl","Vergelijken",""],["db","Alle spelers",""],
  ["fixtures","Programma",""],["clubs","Clubs",""],["inzicht","Inzichten",""],["hud","Overzicht",""],["stand","Stand",""],["herkomst","Bronnen",""],["zoek","Notities",""]];
const RESGROEP={speler:"spelers",vgl:"spelers",db:"spelers"};
const resGroep=()=>RESGROEP[SUBKEUS.research]||"data";
const GROEPSUB={spelers:"speler",data:"fixtures"};
const KNOPPEN=[["team","Team","shirt5"],["transfers","Transfers","wissel"],["spelers","Spelers","speler5"],["data","Data","data5"],["meer","Meer","meer5"]];
const KOPNAAM={team:"Mijn team",transfers:"Transfers",spelers:"Spelers",data:"Data",assistent:"Assistent",overzicht:"Nieuws",leagues:"Leagues",mijnpagina:"Mijn pagina"};
const plek=()=>{ const v=actiefVlak(); return v==="research"?resGroep():v; };

document.body.insertAdjacentHTML("beforeend",`<nav id="apnav" aria-label="Pagina's">${KNOPPEN.map(([k,t,i])=>
  `<button type="button" data-ap="${k}">${ik(i,24)}<span>${t}</span></button>`).join("")}</nav>
  <dialog id="apmeer" aria-label="Meer"></dialog><button type="button" id="apnieuw" hidden>Nieuwe cijfers, tik om te tonen</button>`);
document.querySelector(".hdr").insertAdjacentHTML("afterbegin",`<h1 class="apkop"></h1><div class="apdl"></div>
  <button type="button" class="aprond" id="apzoek" aria-label="Zoeken">${ik("loep",22)}</button>
  <button type="button" class="aprond" id="apstel" aria-label="Gameweek en periode">${ik("stel5",22)}</button>`);

/* Nederlandse datum en een aftelling zonder verspringende seconden. */
const dlKort=()=>{ const t=new Date(D.deadline_utc), ms=t-Date.now();
  if(ms<=0) return `<b>Gameweek ${D.gw}</b><span>is begonnen</span>`;
  const u=Math.floor(ms/36e5), m=Math.floor(ms/6e4)%60;
  const wan=t.toLocaleString("nl-NL",{weekday:"short",hour:"2-digit",minute:"2-digit",timeZone:"Europe/Amsterdam"});
  return `<b>${u>=48?`nog ${Math.floor(u/24)} dagen`:u?`nog ${u}u ${m}m`:`nog ${m} min`}</b><span>GW${D.gw} sluit ${wan}</span>`; };
function apKop(){
  const p=plek();
  document.querySelector(".apkop").textContent=KOPNAAM[p]||"Cockpit";
  document.querySelector(".apdl").innerHTML=dlKort();
  document.body.dataset.plek=p;
  document.querySelectorAll("#apnav button").forEach(b=>{ const aan=b.dataset.ap===p||(b.dataset.ap==="meer"&&!KNOPPEN.some(k=>k[0]===p));
    aan?b.setAttribute("aria-current","page"):b.removeAttribute("aria-current"); });
  try{ sessionStorage.setItem("cockpit_plek",JSON.stringify([actiefVlak(),SUBKEUS[actiefVlak()]||""])); }catch(e){}
}
setInterval(()=>{ if(!document.hidden) document.querySelector(".apdl").innerHTML=dlKort(); },20000);

/* Alleen de onderdelen van deze groep in de keuzebalk, en de gekozen altijd in beeld. */
const _tekenSub=tekenSub;
tekenSub=function(paneel){
  _tekenSub(paneel);
  const h=document.getElementById(({assistent:"as",research:"re",leagues:"lg",transfers:"tr",team:"team"})[paneel]+"keus"); if(!h) return;
  if(paneel==="research"){ const g=resGroep(); h.querySelectorAll("[data-sk]").forEach(b=>{ b.hidden=(RESGROEP[b.dataset.sk]||"data")!==g; }); }
  const aan=h.querySelector('[aria-pressed="true"]');
  if(aan) h.scrollTo({left:aan.offsetLeft-(h.clientWidth-aan.offsetWidth)/2,behavior:"instant"});
  if(actiefVlak()===paneel) apKop();
};
const _gaNaar=gaNaar, standen={};
gaNaar=function(t){
  const van=plek(); standen[van]=scrollY;
  ladeUit();
  _gaNaar(t);
  apKop();
  const p=document.querySelector(".tabpaneel.actief");
  scrollTo({top:0,behavior:"instant"});
  if(p&&van!==plek()&&!matchMedia("(prefers-reduced-motion:reduce)").matches) p.animate([{opacity:0,transform:"translateY(8px)"},{opacity:1,transform:"none"}],{duration:200,easing:"cubic-bezier(.2,.8,.2,1)"});
};
document.addEventListener("click",e=>{ if(e.target.closest(".subkeus [data-sk]")) requestAnimationFrame(()=>{ const h=document.querySelector(".hdr").offsetHeight; if(scrollY>h) scrollTo({top:0,behavior:"instant"}); }); });
function apGa(k){
  if(k==="meer") return apMeer();
  const nu=plek();
  if(k===nu){ scrollTo({top:0,behavior:"smooth"}); return; }
  if(k==="spelers"||k==="data"){ gaNaarSub("research",standen[k+"_sub"]||GROEPSUB[k]); }
  else gaNaar(k);
}
document.getElementById("apnav").addEventListener("click",e=>{ const b=e.target.closest("[data-ap]"); if(!b) return;
  if(actiefVlak()==="research") standen[resGroep()+"_sub"]=SUBKEUS.research;
  apGa(b.dataset.ap); });

/* Meer: een venster van onderaf met alles wat geen eigen knop heeft. */
const meerDlg=document.getElementById("apmeer");
function dichtMeer(){ if(!meerDlg.open) return; meerDlg.classList.remove("open"); setTimeout(()=>meerDlg.close(),matchMedia("(prefers-reduced-motion:reduce)").matches?0:220); }
function apMeer(){
  const rij=(k,i,t,o)=>`<button type="button" data-meer="${k}">${ik(i,22)}<span><b>${t}</b>${o?`<small>${o}</small>`:""}</span></button>`;
  const modus=huidigeModus()==="light"?"light":"dark";
  meerDlg.innerHTML=`<div class="apgreep"></div><h2>Meer</h2><div class="aplijst">
    ${rij("assistent/nu","vonk","Assistent","wat de cijfers deze week zeggen")}
    ${rij("assistent/chips","beker","Chips","wanneer je ze het best inzet")}
    ${rij("overzicht","krant","Nieuws","blessures en opstellingen")}
    ${rij("leagues","beker","Leagues","je league en je rivalen")}
    ${rij("mijnpagina","raster","Mijn pagina","je eigen blokken")}
    ${rij("chat","info","Vraag stellen","de assistent kent alle cijfers")}
    ${syncAan()?rij("inlog",SES?"vink":"oog",SES?"Ingelogd":"Inloggen",SES?"je plan staat op al je apparaten":"dan staat je plan ook op je computer"):""}
  </div><div class="apmodus" role="group" aria-label="Weergave"><button type="button" data-m="dark" aria-pressed="${modus==="dark"}">Donker</button><button type="button" data-m="light" aria-pressed="${modus==="light"}">Licht</button></div>
  <button type="button" class="apdicht">Sluiten</button>`;
  meerDlg.inert=true; meerDlg.showModal(); meerDlg.inert=false; requestAnimationFrame(()=>meerDlg.classList.add("open"));
}
meerDlg.addEventListener("cancel",e=>{ e.preventDefault(); dichtMeer(); });
meerDlg.addEventListener("click",e=>{
  if(e.target===meerDlg||e.target.closest(".apdicht")) return dichtMeer();
  const m=e.target.closest("[data-m]"); if(m){ zetModus(m.dataset.m); meerDlg.querySelectorAll("[data-m]").forEach(b=>b.setAttribute("aria-pressed",b===m)); themaKleur(); return; }
  const k=e.target.closest("[data-meer]")?.dataset.meer; if(!k) return;
  dichtMeer();
  if(k==="chat") setTimeout(()=>document.getElementById("chatknop").click(),240);
  else if(k==="inlog") setTimeout(()=>document.getElementById("accountknop").click(),240);
  else { const [v,s]=k.split("/"); s?gaNaarSub(v,s):gaNaar(v); }
});
const themaKleur=()=>document.querySelector('meta[name="theme-color"]').content=huidigeModus()==="light"?"#f5eef7":"#1b0620";
themaKleur();

/* Zoeken: het veld komt over de kop te staan en het toetsenbord gaat meteen open. */
const zoekUit=()=>{ document.body.classList.remove("zoekt"); const i=document.getElementById("zoekin"); i.value=""; i.blur(); document.getElementById("zoekres").hidden=true; };
document.querySelector(".zoekbalk").insertAdjacentHTML("beforeend",`<button type="button" class="aprond" id="apzoekuit" aria-label="Zoeken sluiten">${ik("sluit",20)}</button>`);
document.getElementById("apzoek").onclick=()=>{ document.body.classList.add("zoekt"); document.getElementById("zoekin").focus({preventScroll:true}); };
document.getElementById("apzoekuit").onclick=zoekUit;
document.getElementById("zoekres").addEventListener("click",()=>setTimeout(zoekUit,60));
document.addEventListener("keydown",e=>{ if(e.key==="Escape"&&document.body.classList.contains("zoekt")) zoekUit(); });
document.getElementById("apstel").onclick=()=>document.getElementById("stuurknop").click();

/* Mijn team: gameweek, weergave en chips op één rij, met Opslaan alleen als er iets te bewaren is. */
{ const h=document.querySelector("#teamkaart>h2"), menu=document.getElementById("squadmenu");
  h.prepend(document.querySelector("#teamkaart .weekstap"));
  ["toonchips","resetBtn","saveBtn"].forEach(id=>menu.before(document.getElementById(id)));
  document.getElementById("toonchips").setAttribute("aria-label","Chips");
  document.querySelectorAll("#weergave button").forEach(b=>b.setAttribute("aria-label",b.textContent.trim())); }

/* Transfers: het advies als blikvanger. Heb je het overgenomen, dan staat hier wat er klaarstaat. */
adviesRegel=function(G){
  if(G===D.gw&&Date.now()>=new Date(D.deadline_utc)) return `<section class="aheld"><h2>Gameweek ${G} is begonnen</h2><p class="ah-rust">Wisselen voor deze week kan niet meer. Zodra FPL de teams vrijgeeft, staat hier je advies voor GW${G+1}. Meestal duurt dat ongeveer een uur.</p></section>`;
  const a=vastAdvies(G), gepland=geplandeTransfers(G), van=id=>D.db.find(p=>p.id===id);
  const zetten=a?(a.besluit==="wissel"?a.zetten.map(z=>[z.uit.id,z.in.id,z.uit.xp,z.in.xp]):[]):gepland.map(t=>[t.uit,t.in]);
  if(!a&&!zetten.length) return "";
  if(!zetten.length) return `<section class="aheld"><h2>Bewaar je transfer</h2><p class="ah-rust">Geen enkele wissel levert in GW${G} genoeg op. Wachten is nu de beste keuze.</p></section>`;
  const sp=(id,kl,xp)=>{ const p=van(id); if(!p) return ""; const f=spelerFoto(p,"500x500");
    return `<button type="button" class="ah-sp ${kl}" data-ahsp="${id}" aria-label="${esc(p.n)}, ${kl==="uit"?"eruit":"erin"}">${p.code?`<img alt="" draggable="false" src="${f}" data-alt="${fotoAlt(p,f)}" onerror="fotoFout(this)">`:""}<b>${esc(p.n)}</b><span>${
      xp!=null?xp.toFixed(1)+" punten":"£"+p.c.toFixed(1)+"m"}</span></button>`; };
  const tot=a?G+a.horizon-1:0;
  return `<section class="aheld"><h2>${a?`Advies voor GW${G}`:`Gepland voor GW${G}`}</h2>
    <div class="ah-paren">${zetten.map(z=>`<div class="ah-paar">${sp(z[0],"uit",z[2])}<span class="ah-pijl">${ik("pijlr",22)}</span>${sp(z[1],"in",z[3])}</div>`).join("")}</div>
    <div class="ah-voet">${a?`<strong>+${a.verschil_vs_wachten.toFixed(1)}</strong><span>punten meer dan wachten, tot en met GW${tot}</span>`
      :`<span style="grid-column:1/-1">Zo staat het in je planning. In de FPL-app moet je de transfer zelf nog doen.</span>`}
      <div class="ah-doe">${a?`<button type="button" data-ahdoe="plan">Zet in mijn team</button>`:`<button type="button" class="stil" data-ahdoe="terug">Terugdraaien</button><button type="button" data-ahdoe="team">Bekijk mijn team</button>`}</div></div></section>`;
};
IK.pijlr='<path d="M4 12h15M13 6l6 6-6 6"/>';
document.addEventListener("click",e=>{
  const s=e.target.closest("[data-ahsp]"); if(s) return openProfiel(+s.dataset.ahsp);
  const k=e.target.closest("[data-ahdoe]")?.dataset.ahdoe; if(!k) return;
  if(k==="team") return gaNaar("team");
  const G=PLANGW, a=vastAdvies(G);
  if(k==="plan"&&a) a.zetten.forEach(z=>planTransfer(G,z.uit.id,z.in.id,true));
  if(k==="terug") geplandeTransfers(G).slice().forEach(t=>haalTransferWeg(G,t.uit));
});
if(document.getElementById("vastadvies").innerHTML) document.getElementById("vastadvies").innerHTML=adviesRegel(PLANGW);

/* Clubvlakken effen in de clubkleur, met letters die je kunt lezen. */
clubTegel=function(t,kl){ const k=shirtKleur(t); return `<i class="ctegel${kl?" "+kl:""}" style="background:${k.hoofd};color:${k.tekst}">${esc(t)}</i>`; };

/* Zelf verversen: bij terugkomst na een kwartier, en elk kwartier als hij open blijft.
   Ben je net bezig, dan verspringt er niets maar zie je dat er nieuwe cijfers zijn. */
let laatstGekeken=Date.now(), laatstGetikt=0, haalt=false;
addEventListener("pointerdown",()=>{ laatstGetikt=Date.now(); },{passive:true});
async function kijkNieuw(stil){
  if(haalt) return; haalt=true; laatstGekeken=Date.now();
  const d=await window.__haalCijfers().catch(()=>null); haalt=false;
  if(!d||new Date(d.gegenereerd)<=new Date(D.gegenereerd)) return;
  if(stil&&Date.now()-laatstGetikt>4000&&scrollY<40&&!LADE) location.reload();
  else document.getElementById("apnieuw").hidden=false;
}
document.getElementById("apnieuw").onclick=()=>location.reload();
if(window.__DATABRON==="opslag") kijkNieuw(true);
document.addEventListener("visibilitychange",()=>{ if(!document.hidden){ document.querySelector(".apdl").innerHTML=dlKort(); if(Date.now()-laatstGekeken>9e5) kijkNieuw(true); } });
setInterval(()=>{ if(!document.hidden&&Date.now()-laatstGekeken>9e5) kijkNieuw(false); },60000);

/* Na verversen kom je terug waar je was. */
try{ const [v,s]=JSON.parse(sessionStorage.getItem("cockpit_plek")||"[]"); if(v&&VLAKNAAM[v]&&v!=="team") s?gaNaarSub(v,s):gaNaar(v); }catch(e){}
apKop();
if("serviceWorker" in navigator) navigator.serviceWorker.register("sw-cockpit.js",{scope:"./cockpit.html"}).catch(()=>{});

/* Uitleg onder een kop: één tik open, één tik dicht. */
document.addEventListener("click",e=>{ const h=e.target.closest(".pfblok>h4,.ins>h4"); if(h&&!e.target.closest("button,a")&&h.nextElementSibling?.matches("p")) h.parentElement.classList.toggle("toonuit"); });
