/* Alleen voor de losse awardspagina. Gebruik de bestaande publieke browserconfig
   zonder de cockpit uit te voeren. Geen sessie of accountgegevens naar GitHub. */
let configuratie;
export async function config(){
  if(!configuratie){
    const antwoord=await fetch("./index.html",{credentials:"omit",redirect:"error",signal:AbortSignal.timeout(12000)});
    if(!antwoord.ok) throw Error("De inloginstellingen ontbreken.");
    const m=(await antwoord.text()).match(/window\.FPL_SYNC=\{url:"(https:\/\/[a-z]+\.supabase\.co)",anon:"([^"]+)"\}/);
    if(!m) throw Error("De inloginstellingen zijn onleesbaar.");
    configuratie={url:m[1],sleutel:m[2]};
  }
  return configuratie;
}
import {alsApp,apple,kanMelden,geblokkeerd,abonneer,abonnement} from "./next_toestel.mjs";
const sleutel="fplcockpit_sessie_v1", vorige="fplcockpit_sessie_oud";
export function sessie(){
  try{return JSON.parse(localStorage.getItem(sleutel)||"null");}catch{return null;}
}
async function vraag(pad,data,token){
  const c=await config();
  const r=await fetch(c.url+pad,{method:"POST",cache:"no-store",redirect:"error",
    headers:{"Content-Type":"application/json",apikey:c.sleutel,...(token?{Authorization:"Bearer "+token}:{})},
    signal:AbortSignal.timeout(15000),body:JSON.stringify(data)});
  const d=await r.json();
  if(!r.ok){
    if(r.status===401) throw Object.assign(Error("Log opnieuw in om te stemmen."),{status:401});
    if(d?.code==="email_address_not_authorized") throw Error("Dit adres mag nog geen inlogmail ontvangen. Vraag Justin om de mailinstellingen te controleren.");
    if(r.status===429) throw Error("Te veel aanvragen. Probeer het later opnieuw.");
    if(["Geen stem op je eigen duel","Deadline verstreken","Team niet beschikbaar","Aanvraag gewijzigd","Onbekend duel","Stem eerst op dit duel","Dit toestel wordt niet ondersteund","Wacht even met een nieuwe test"].includes(d?.message)) throw Error(d.message);
    throw Object.assign(Error("De server kon dit niet bevestigen. Probeer opnieuw."),{status:r.status});
  }
  return d;
}
export async function mail(email){
  // Rechtstreeks naar de awards: werkt ook als de mail in een andere browser opent.
  const doel=new URL("./awards.html",location.href);
  await vraag("/auth/v1/otp?redirect_to="+encodeURIComponent(doel.href),{email,create_user:true});
}
/* Een app op het beginscherm van een iPhone deelt niets met Safari, en de link uit de mail opent in Safari.
   Daarom verhuist de sessie met een code die één keer werkt. Safari vergeet hem meteen: twee plekken met
   dezelfde code zou de server als diefstal zien en overal uitloggen. */
export async function pakCode(klembord=navigator.clipboard){
  const s=sessie(); if(!s?.refresh_token) throw Error("Log eerst in.");
  await klembord.writeText(s.refresh_token);
  const oud=localStorage.getItem(vorige);
  if(oud) localStorage.setItem(sleutel,oud); else localStorage.removeItem(sleutel);
  localStorage.removeItem(vorige);
  return !!oud;
}
export async function logInMetCode(code){
  code=String(code||"").trim();
  if(!/^[\w.-]{8,200}$/.test(code)) throw Error("Dit is geen inlogcode. Open de link uit je mail en tik daar op Kopieer inlogcode.");
  const d=await vraag("/auth/v1/token?grant_type=refresh_token",{refresh_token:code}).catch(e=>{
    throw e.status===400||e.status===401?Error("Deze inlogcode is verlopen of al gebruikt. Vraag een nieuwe inloglink aan."):e; });
  if(!d.access_token||!d.refresh_token) throw Error("Inloggen lukte niet. Vraag een nieuwe inloglink aan.");
  localStorage.setItem(sleutel,JSON.stringify({access_token:d.access_token,refresh_token:d.refresh_token,email:null,verloopt:Date.now()+(d.expires_in||3600)*1000}));
}
export const stemmen=data=>rpc("arena_stemmen",data);
async function rpc(naam,data){
  let s=sessie();
  if(!s?.access_token) throw Error("Log eerst in.");
  if(s.verloopt&&s.verloopt<Date.now()+60000){
    const vers=await vraag("/auth/v1/token?grant_type=refresh_token",{refresh_token:s.refresh_token}).catch(e=>{
      if(e.status!==400&&e.status!==401) throw e;
      if(sessie()?.refresh_token!==s.refresh_token) return {};
      localStorage.removeItem(sleutel);
      throw Error("Log opnieuw in om te stemmen.");
    });
    // Een andere tab was eerder: ga verder met de sessie die daar bewaard is.
    const ander=sessie();
    if(ander?.refresh_token!==s.refresh_token){
      if(!ander?.access_token) throw Error("Log opnieuw in om te stemmen.");
      s=ander;
    }else{
    if(!vers.access_token||!vers.refresh_token) throw Error("Log opnieuw in.");
    s={...s,access_token:vers.access_token,refresh_token:vers.refresh_token,verloopt:Date.now()+vers.expires_in*1000};
    localStorage.setItem(sleutel,JSON.stringify(s));
    }
  }
  const antwoord=await vraag("/rest/v1/rpc/"+naam,data,s.access_token);
  if(sessie()?.access_token!==s.access_token) throw Error("Je sessie is gewijzigd. Vernieuw de pagina.");
  return antwoord;
}

// Elke bevestigde manager telt eenmaal mee per duel. Een lege poll heeft geen percentages.
export function peiling(ronde,paar){
  const opties=ronde?.duels?.[paar];
  if(ronde?.dicht!==true||!Array.isArray(opties))return null;
  if(opties.length!==3||opties[2]!=="g"||new Set(opties).size!==3)return null;
  const keuzes=new Map();
  for(const s of ronde.stemmen||[]){
    if(s.entry!=null&&String(s.entry).trim()&&s.paar===paar&&!opties.slice(0,2).includes(String(s.entry))&&opties.includes(s.keuze))keuzes.set(String(s.entry),s.keuze);
  }
  const totaal=keuzes.size;
  const [a,b]=opties;
  const groepen=totaal?[a,"g",b].map(keuze=>{
    const ids=[...keuzes].filter(([,v])=>v===keuze).map(([e])=>e);
    return {keuze,ids,percentage:100*ids.length/totaal};
  }):[];
  return {totaal,groepen};
}

// De server bewaart de stemmen. Herbereken bij gecorrigeerde FPL-uitslagen.
export function voorspellers(rondes,duels,vsPaar){
  return pollStand(rondes,duels,vsPaar).bord;
}

/* Op welk duel elke manager de joker zette. Voor de deadline geeft de server alleen je eigen joker. */
export function jokers(ronde){
  return (ronde?.stemmen||[]).filter(s=>s.joker===true&&ronde.duels?.[s.paar]?.includes(s.keuze)&&!ronde.duels[s.paar].slice(0,2).includes(String(s.entry)));
}

export function pollStand(rondes,duels,vsPaar){
  const per=new Map(), verrast=new Map(), gezien=new Set();
  for(const r of rondes.filter(r=>r.dicht===true).sort((a,b)=>a.gw-b.gw)){
    const inzet=new Set(jokers(r).map(s=>s.entry+":"+s.paar));
    for(const [k,[a,b]] of Object.entries(r.duels)){
      const d=duels?.[r.gw]?.find(x=>x.b&&vsPaar(x.a,x.b)===k);
      const poll=peiling(r,k), sleutel=r.gw+":"+k;
      if(!poll?.totaal||gezien.has(sleutel)||vsPaar(a,b)!==k)continue;
      gezien.add(sleutel);
      const uit=d?.gespeeld&&d.voorlopig===false?(d.winnaar||"g"):null;
      const meerderheid=poll.groepen.find(g=>g.percentage>50)?.keuze;
      const tegen=meerderheid!=null&&uit!=null&&meerderheid!==uit;
      if(tegen&&uit!=="g"&&poll.totaal>=3)verrast.set(uit,(verrast.get(uit)||0)+1);
      for(const {ids,keuze} of poll.groepen)for(const e of ids){
        if(!per.has(e))per.set(e,{e,punten:0,goed:0,klaar:0,reeks:0,langste:0,tegendraads:0,weken:new Map()});
        const m=per.get(e);
        if(!m.weken.has(r.gw))m.weken.set(r.gw,[]);
        const raak=uit==null?null:keuze===uit, joker=inzet.has(e+":"+k);
        m.weken.get(r.gw).push({a,b,keuze,raak,joker});
        if(raak!=null){ m.klaar++; m.punten+=raak?(joker?2:1):(joker?-2:0); }
        if(raak){
          m.goed++;
          m.langste=Math.max(m.langste,++m.reeks);
          if(tegen)m.tegendraads++;
        }else if(raak===false)m.reeks=0;
      }
    }
  }
  return {bord:[...per.values()].sort((a,b)=>b.punten-a.punten||b.goed-a.goed),verrast};
}

export function maakStemmen({D,AWMAN,esc,vsPaar,vsLees,awardsPaneel,stemEigen=()=>false,awAvatar=()=>"",koppel=()=>{},inArena,melding=""}){
/* Bevestigde stemmen zijn accountgebonden. Lokale voorspellingen blijven privé. */
let STEMDATA=null, STEMFOUT=melding, STEMBEZIG=false, STEMKLOK, STEMSTART=false, MELD=null, MELDLAAD=false;
function stemRonde(g){ return STEMDATA?.rondes?.find(r=>r.gw===+g); }
function stemNaam(e){ return AWMAN[e]?.[0]||D.arena?.namen?.[e]||"Onbekend"; }
function stemKeuzes(){
  const v=sessie()?.access_token?{}:vsLees();
  for(const r of STEMDATA?.rondes||[]){
    v[r.gw]=Object.fromEntries(r.stemmen.filter(s=>s.entry===STEMDATA.entry).map(s=>[s.paar,s.keuze]));
  }
  for(const r of Object.values(v))if(r&&typeof r==="object")for(const k of Object.keys(r))if(stemEigen(k))delete r[k];
  return v;
}
async function stemVraag(opt={}){
  if(STEMBEZIG) return;
  STEMBEZIG=true; STEMFOUT="";
  const knoppen=document.querySelectorAll("#arvoorsp button,#stemvak button");
  knoppen.forEach(b=>b.disabled=true);
  try{
    const api={sessie,mail,stemmen};
    if(opt.email){
      await api.mail(opt.email);
      STEMFOUT=inApp()?"Check je mail en open de link. Tik daar op Kopieer inlogcode en kom terug naar de app.":"Check je mail en open de link. Je komt dan ingelogd terug in de Arena.";
    }else if(api.sessie()?.access_token){
      STEMDATA=await api.stemmen({ronde:D.gw,...opt});
      if(STEMDATA.entry)koppel(String(STEMDATA.entry));
      clearTimeout(STEMKLOK);
      const r=STEMDATA.rondes?.find(x=>!x.dicht);
      if(r&&STEMDATA.metjoker) await jokerMee(r,api);
      if(STEMDATA.entry) meldLees();
      if(r){
        const wacht=Date.parse(r.deadline)-Date.parse(STEMDATA.nu);
        STEMKLOK=setTimeout(()=>stemVraag(),Math.min(2147483000,Math.max(150,wacht+50)));
      }
    }else STEMDATA=null;
  }catch(err){
    STEMFOUT="Niet bevestigd. "+(err.message||"Controleer je verbinding.");
    if(!opt.email&&!sessie()?.access_token){ clearTimeout(STEMKLOK); STEMDATA=null; }
    else if(!opt.email&&STEMDATA?.entry){
      clearTimeout(STEMKLOK);
      STEMKLOK=setTimeout(()=>stemVraag(),opt.actie?500:30000);
    }
  }finally{
    STEMBEZIG=false;
    if(inArena()||STEMDATA?.entry) awardsPaneel();
  }
}
/* Een joker die je eerder alleen op dit apparaat zette, verhuist één keer mee naar de server. */
async function jokerMee(r,api){
  let l={}; try{ l=JSON.parse(localStorage.getItem("awJoker")||"{}")||{}; }catch{}
  const k=l[r.gw]; if(!k) return;
  const eigen=r.stemmen.filter(s=>String(s.entry)===String(STEMDATA.entry));
  if(!eigen.some(s=>s.joker)&&eigen.some(s=>s.paar===k)) STEMDATA=await api.stemmen({actie:"joker",ronde:r.gw,duel:k});
  delete l[r.gw]; localStorage.setItem("awJoker",JSON.stringify(l));
}
/* null: hier heeft de server geen joker voor. Anders het duel, of een lege tekst. */
function stemJoker(g){
  const r=stemRonde(g); if(!STEMDATA?.metjoker||!r) return null;
  return r.stemmen.find(s=>s.joker&&String(s.entry)===String(STEMDATA.entry))?.paar||"";
}

/* Meldingen: MELD blijft leeg zolang dit toestel of de server ze niet kent. Het scherm staat in next_app.mjs. */
async function meldLees(weer){
  if(MELD&&!weer||MELDLAAD||!kanMelden()) return;
  MELDLAAD=true;
  try{
    const oud=await abonnement(), d=await rpc("arena_melding",{actie:"lees",toestel:oud&&{adres:oud.adres}});
    if(d?.x&&d?.y){ MELD={fout:MELD?.fout,x:d.x,y:d.y,uit:d.uit||null,aan:!!d.aan&&!geblokkeerd()}; awardsPaneel(); }
  }catch{}finally{ MELDLAAD=false; }
}
async function meldZet(aan){
  if(!MELD||MELD.bezig) return;
  /* De toestemming moet in dezelfde tik gevraagd worden, anders weigert een iPhone hem. */
  const mag=aan?Notification.requestPermission():null;
  MELD.bezig=true; MELD.fout="";
  try{
    if(aan&&await mag!=="granted") MELD.fout=geblokkeerd()?"":"Je hebt nog geen toestemming gegeven.";
    else{
      const t=aan?await abonneer(MELD.x,MELD.y):await abonnement();
      if(t) meldNeem(await rpc("arena_melding",{actie:aan?"aan":"uit",toestel:t})); else MELD.aan=false;
    }
  }catch(err){ MELD.fout=err.message||"Dat lukte niet. Probeer het opnieuw."; }
  MELD.bezig=false; awardsPaneel();
}
const meldNeem=d=>{ MELD.aan=!!d.aan&&!geblokkeerd(); if(d.uit) MELD.uit=d.uit; };
/* Eén onderdeel aan of uit. De schakelaar reageert meteen; tikken kort na elkaar gaan samen naar de server. */
let MELDWACHT;
function meldSoort(k){
  if(!MELD?.aan||!MELD.uit) return Promise.resolve();
  MELD.uit=MELD.uit.includes(k)?MELD.uit.filter(x=>x!==k):[...MELD.uit,k]; MELD.fout=""; clearTimeout(MELDWACHT);
  return new Promise(klaar=>{ MELDWACHT=setTimeout(async()=>{
    const wil=MELD.uit;
    try{ const t=await abonnement(); if(!t) throw Error("Zet meldingen opnieuw aan op dit toestel.");
      const d=await rpc("arena_melding",{actie:"aan",toestel:{...t,uit:wil}}); if(MELD.uit===wil) meldNeem(d); }
    catch(err){ MELD.fout=err.message||"Je keuze is nog niet bewaard. Probeer het opnieuw."; MELDLAAD=false; await meldLees(true); }
    klaar();
  },350); });
}
async function meldTest(){
  if(!MELD?.aan) return; MELD.fout="";
  try{ await rpc("arena_melding",{actie:"test",toestel:await abonnement()}); MELD.fout="Onderweg. Het kan een paar tellen duren."; }catch(err){ MELD.fout=err.message; }
}
const inApp=()=>alsApp()&&apple();
async function stemCode(taak){
  if(STEMBEZIG) return;
  STEMBEZIG=true; STEMFOUT=""; let gelukt="";
  try{ gelukt=await taak()||""; }catch(err){ STEMFOUT=err.message||"Dat lukte niet. Probeer opnieuw."; }
  STEMBEZIG=false; if(gelukt){ clearTimeout(STEMKLOK); STEMDATA=null; }
  STEMFOUT=STEMFOUT||(gelukt===true?"":gelukt);
  if(gelukt===true) return stemVraag();
  awardsPaneel();
}
/* Wie zette de joker op wie: na de deadline voor de hele league zichtbaar. */
function jokerLijst(r){
  const l=jokers(r); if(!l.length) return "";
  const naam=e=>esc(stemNaam(e));
  return `<div class="jokers"><h4>Jokers GW${r.gw}</h4><ul>${l.map(s=>{
    const [a,b]=r.duels[s.paar], tegen=String(s.keuze)===String(a)?b:a, d=D.arena.duels?.[r.gw]?.find(x=>x.b&&vsPaar(x.a,x.b)===s.paar);
    const raak=d?.gespeeld&&d.voorlopig===false?s.keuze===(d.winnaar?String(d.winnaar):"g"):null;
    return `<li>${awAvatar(s.entry)}<div><b>${naam(s.entry)}</b><small>${s.keuze==="g"?`Gelijk bij ${naam(a)} tegen ${naam(b)}`:`${naam(s.keuze)} wint van ${naam(tegen)}`}</small></div>${s.keuze==="g"?'<span class="gelijk" aria-hidden="true">=</span>':awAvatar(s.keuze)}<em class="${raak===null?"":raak?"goed":"fout"}">${raak===null?"x2":raak?"+2":"−2"}</em></li>`; }).join("")}</ul></div>`;
}
function stemPaneel(){
  const s=STEMDATA;
  const knop=(actie,label,attr="")=>`<button data-stem="${actie}" ${attr}>${label}</button>`;
  const naam=e=>esc(stemNaam(e));
  const refresh=knop("lees",`<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 5v6h-6M4 19v-6h6M5 8a8 8 0 0 1 15 3M19 16a8 8 0 0 1-15-3"/></svg>`,'aria-label="Stemmen verversen" title="Verversen"');
  const team=e=>naam(e)+(D.arena.namen?.[e]&&D.arena.namen[e]!=="Change Name"?" · "+esc(D.arena.namen[e]):"");
  let h="";
  if(!s&&sessie()?.access_token&&!STEMFOUT){
    h="<p>Je team en stemmen ophalen…</p>";
  }else if(!s){
    h=`<p>Log in om mee te stemmen. Na de deadline ziet je league wie op wie stemde.</p>
      <form id="stemmail"><input type="email" placeholder="Jouw e-mailadres" aria-label="E-mailadres" autocomplete="email" required><button>Stuur inloglink</button></form>${inApp()?`<form id="stemcode"><input placeholder="Inlogcode uit Safari" aria-label="Inlogcode" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"><button>Plak en log in</button></form>`:""}`;
  }else if(!s.entry){
    h=s.aangevraagd?`<p>Je aanvraag voor ${team(s.aangevraagd)} wacht op goedkeuring.</p>`:
      `<p>Kies je eigen team. Justin controleert de koppeling eenmalig.</p><select id="stemteam" aria-label="Eigen team">
      <option value="">Kies je team</option>${Object.keys(D.arena.namen).map(e=>`<option value="${e}">${team(e)}</option>`).join("")}</select>${knop("aanvragen","Koppeling aanvragen")}`;

  }else{
    h=`<div class="stemmer">${awAvatar(s.entry)}<span>Je stemt als <b>${naam(s.entry)}</b></span></div>`;
    if(s.beheer&&s.aanvragen?.length){
      h+=`<h4>Teamkoppelingen</h4>${s.aanvragen.map(a=>`<div class="stemaanvraag">${esc(a.mail)} vraagt ${team(a.team)} aan.
        ${["toestaan","weigeren"].map(k=>knop(k,k==="toestaan"?"Goedkeuren":"Weigeren",`data-id="${a.id}" data-team="${a.team}"`)).join("")}</div>`).join("")}`;
    }
    if(!stemRonde(D.gw)) h+="<p>De volgende stemronde is nog niet beschikbaar.</p>";
    const dicht=(s.rondes||[]).filter(r=>r.dicht===true);
    if(s.rondes?.some(r=>!r.dicht)) h+="<p>Na de deadline ziet de league wie op wie stemde"+(s.metjoker?" en waar je joker staat":"")+".</p>";
    if(dicht[0]) h+=jokerLijst(dicht[0]);
    const {bord,verrast}=pollStand(dicht,D.arena.duels,vsPaar);
    const koplopers=paren=>{
      const max=Math.max(0,...paren.map(([,v])=>v));
      return max?paren.filter(([,v])=>v===max).map(([e])=>naam(e)).join(", ")+" ("+max+")":"";
    };
    const opvallend=[
      ["Langste reeks",koplopers(bord.map(m=>[m.e,m.langste])),"Aaneengesloten goede keuzes in de volgorde van de duels per week."],
      ["Tegen de meerderheid",koplopers(bord.map(m=>[m.e,m.tegendraads])),"Goed gekozen terwijl meer dan de helft op één andere uitslag stemde."],
      ["Meest onderschat",koplopers([...verrast]),"Meeste duels gewonnen terwijl de meerderheid een andere uitslag koos. Minimaal drie stemmen per duel."]
    ].filter(([,wie])=>wie).map(([t,wie,tip])=>`<div class="stemfeit" data-tip="${tip}" tabindex="0" aria-label="${t}. ${wie}. ${tip}"><span>${t}</span><b>${wie}</b></div>`).join("");
    const klaar=D.arena.duels?.[38]?.length&&D.arena.duels[38].every(d=>!d.b||d.gespeeld&&!d.voorlopig);
    const top=bord.filter(m=>m.punten===bord[0].punten&&m.punten>0);
    const kop=(e,label,joker)=>`<span class="stemhoofd${joker?" metjoker":""}" data-tip="${label}" title="${label}" aria-label="${label}" role="img">${e==="g"?"=":awAvatar(e)}<span class="sr">${label}</span></span>`;
    if(bord.length)h+=`<details class="orakel"><summary>De voorspeller van het seizoen</summary>
      <p>${top.length?(klaar?"Trofee gewonnen door ":"Aan kop · ")+top.map(m=>naam(m.e)).join(" & ")+". ":""}Goed voorspeld is 1 punt. Met de joker is het 2 punten erbij of 2 punten eraf. Alleen definitieve uitslagen tellen.</p>
      ${opvallend}
      ${bord.map(m=>`<details><summary>${awAvatar(m.e)}${naam(m.e)}<b>${m.klaar?m.punten+(m.punten===1?" punt · ":" punten · ")+m.goed+" van "+m.klaar:"Nog open"}</b></summary>
        ${m.klaar?`<p>Langste reeks ${m.langste} · Tegen de meerderheid goed ${m.tegendraads}</p>`:""}
        ${[...m.weken].map(([g,v])=>`<div class="stempad"><b>GW${g}</b>${v.map(x=>{
          const status=x.raak===null?"open":x.raak?"goed":"fout";
          const label=naam(x.a)+" tegen "+naam(x.b)+" · "+(x.keuze==="g"?"Gelijk":naam(x.keuze))+(x.joker?" · joker":"")+" · "+status;
          return `<button type="button" class="${status}" data-tip="${label}" aria-label="${label}">${kop(x.keuze,label,x.joker)}<i>${x.raak===null?"…":x.raak?"✓":"×"}</i></button>`;
        }).join("")}</div>`).join("")}</details>`).join("")}</details>`;
    h+=dicht.map((r,i)=>`<details ${i===0&&!s.rondes.some(x=>!x.dicht)?"open":""}><summary>Stemmen GW${r.gw}</summary>${i?jokerLijst(r):""}
      ${Object.entries(r.duels).map(([k,[a,b]])=>{
        const duel=D.arena.duels?.[r.gw]?.find(d=>d.b&&vsPaar(d.a,d.b)===k);
        const uitslag=duel?.gespeeld&&duel.voorlopig===false?(duel.winnaar||"g"):null;
        const poll=peiling(r,k); if(!poll)return ""; const {totaal,groepen}=poll, inzet=new Set(jokers(r).filter(s=>s.paar===k).map(s=>String(s.entry)));
        return `<article class="pollpaar"><h4>${awAvatar(a)}${naam(a)}<span>${totaal} ${totaal===1?"stem":"stemmen"}</span>${naam(b)}${awAvatar(b)}</h4>
        ${totaal?`<div class="keuzekolommen">${groepen.map(({keuze:w,ids,percentage})=>`<div class="stemgroep">
          <b>${uitslag===w?"✓ ":""}${w==="g"?"Gelijk":naam(w)} (${ids.length})</b>
          <strong>${percentage.toLocaleString("nl-NL",{maximumFractionDigits:1})}%</strong>
          <div>${ids.map(e=>kop(e,naam(e)+(inzet.has(e)?", met joker":""),inzet.has(e))).join("")}</div></div>`).join("")}</div>`:""}</article>`;
      }).join("")}</details>`).join("");
  }
  return `<section class="ar-kaart stemvak" id="stemvak"><div class="stemkop"><h3>Leaguepoll</h3>${sessie()?.access_token?refresh:""}</div>
    <div role="status">${esc(STEMFOUT)}</div>${sessie()?.access_token&&apple()&&!alsApp()?`<div class="stemapp"><p>Gebruik je de app op je beginscherm? Neem je inlog dan mee. Meldingen zet je ook daar aan.</p><button type="button" id="stempak">Kopieer inlogcode</button></div>`:""}${h}</section>`;
}
function stemBind(k){
  const vak=k.querySelector("#stemvak");
  if(!vak&&STEMSTART)return;
  if(STEMBEZIG) k.querySelectorAll("#arvoorsp button,#stemvak button").forEach(b=>b.disabled=true);
  if(STEMSTART&&!STEMBEZIG&&sessie()?.access_token&&!STEMDATA&&!STEMFOUT) stemVraag();
  if(!STEMSTART){
    STEMSTART=true;
    const herlaad=()=>{ if(inArena()&&document.visibilityState==="visible"&&sessie()?.access_token) stemVraag(); };
    document.addEventListener("visibilitychange",herlaad);
    window.addEventListener("storage",e=>{
      if(e.key==="fplcockpit_sessie_v1"||!e.key){ clearTimeout(STEMKLOK); STEMDATA=null; STEMFOUT=""; awardsPaneel(); herlaad(); }
    });
    if(sessie()?.access_token)stemVraag();
  }
  const formulier=k.querySelector("#stemmail");
  if(formulier) formulier.onsubmit=e=>{e.preventDefault();stemVraag({email:formulier.querySelector("input").value.trim()});};
  /* Zonder ingevulde code lezen we het klembord. Mag dat niet, dan vul je hem zelf in. */
  const code=k.querySelector("#stemcode");
  if(code) code.onsubmit=e=>{ e.preventDefault(); const vast=code.querySelector("input").value; stemCode(async()=>{
    await logInMetCode(vast||await navigator.clipboard.readText().catch(()=>{ throw Error("Plak de inlogcode in het veld en tik nog een keer."); })); return true; }); };
  const pak=k.querySelector("#stempak");
  if(pak) pak.onclick=()=>stemCode(async()=>{ const nogIn=await pakCode().catch(()=>{ throw Error("Kopiëren lukte niet. Probeer het nog een keer."); });
    return "Gekopieerd. Open Awards op je beginscherm en tik bij de Leaguepoll op Plak en log in."+(nogIn?"":" In Safari ben je nu uitgelogd."); });
  k.querySelectorAll("[data-stem]").forEach(b=>b.onclick=()=>{
    const actie=b.dataset.stem, team=b.dataset.team||k.querySelector("#stemteam")?.value;
    if(actie==="aanvragen"&&!team) return;
    stemVraag({actie,team:team||null,aanvraag:b.dataset.id||null});
  });
}

  return {stemJoker,meld:()=>MELD&&{aan:MELD.aan,uit:MELD.uit,kan:!geblokkeerd(),bezig:!!MELD.bezig,fout:MELD.fout||""},meldZet,meldSoort,meldTest,entry:()=>STEMDATA?.entry,stemRonde,stemKeuzes,stemBind,stemPaneel,stemVraag,
    wacht:g=>!!sessie()?.access_token&&!stemRonde(g),naam:()=>stemNaam(STEMDATA?.entry),bezig:()=>STEMBEZIG};
}
