/* Alleen voor de losse awardspagina. Gebruik de bestaande publieke browserconfig
   zonder de cockpit uit te voeren. Geen sessie of accountgegevens naar GitHub. */
let configuratie;
async function config(){
  if(!configuratie){
    const antwoord=await fetch("./index.html",{credentials:"omit",redirect:"error",signal:AbortSignal.timeout(12000)});
    if(!antwoord.ok) throw Error("De inloginstellingen ontbreken.");
    const m=(await antwoord.text()).match(/window\.FPL_SYNC=\{url:"(https:\/\/[a-z]+\.supabase\.co)",anon:"([^"]+)"\}/);
    if(!m) throw Error("De inloginstellingen zijn onleesbaar.");
    configuratie={url:m[1],sleutel:m[2]};
  }
  return configuratie;
}
const sleutel="fplcockpit_sessie_v1";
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
    if(r.status===401) throw Error("Log opnieuw in om te stemmen.");
    if(r.status===429) throw Error("Te veel aanvragen. Probeer het later opnieuw.");
    if(["Deadline verstreken","Team niet beschikbaar","Aanvraag gewijzigd","Onbekend duel"].includes(d?.message)) throw Error(d.message);
    throw Error("De server kon dit niet bevestigen. Probeer opnieuw.");
  }
  return d;
}
export async function mail(email){
  const doel=new URL("./",location.href);
  await vraag("/auth/v1/otp?redirect_to="+encodeURIComponent(doel.href),{email,create_user:true});
}
export async function stemmen(data){
  let s=sessie();
  if(!s?.access_token) throw Error("Log eerst in.");
  if(s.verloopt&&s.verloopt<Date.now()+60000){
    const vers=await vraag("/auth/v1/token?grant_type=refresh_token",{refresh_token:s.refresh_token});
    if(sessie()?.refresh_token!==s.refresh_token) throw Error("De sessie is veranderd. Vernieuw de pagina.");
    if(!vers.access_token||!vers.refresh_token) throw Error("Log opnieuw in.");
    s={...s,access_token:vers.access_token,refresh_token:vers.refresh_token,verloopt:Date.now()+vers.expires_in*1000};
    localStorage.setItem(sleutel,JSON.stringify(s));
  }
  const antwoord=await vraag("/rest/v1/rpc/arena_stemmen",data,s.access_token);
  if(sessie()?.access_token!==s.access_token) throw Error("Je sessie is gewijzigd. Vernieuw de pagina.");
  return antwoord;
}

export function maakStemmen({D,AWMAN,esc,vsPaar,vsLees,awardsPaneel,inArena}){
/* Bevestigde stemmen zijn accountgebonden. Lokale voorspellingen blijven privé. */
let STEMDATA=null, STEMFOUT="", STEMBEZIG=false, STEMKLOK, STEMSTART=false;
function stemRonde(g){ return STEMDATA?.rondes?.find(r=>r.gw===+g); }
function stemNaam(e){ return AWMAN[e]?.[0]||D.arena?.namen?.[e]||"Onbekend"; }
function stemKeuzes(){
  const v=vsLees();
  for(const r of STEMDATA?.rondes||[]){
    v[r.gw]=Object.fromEntries(r.stemmen.filter(s=>s.entry===STEMDATA.entry).map(s=>[s.paar,s.keuze]));
  }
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
      STEMFOUT="Open de link uit je mail op dit apparaat. Keer daarna terug naar de Arena.";
    }else if(api.sessie()?.access_token){
      STEMDATA=await api.stemmen({ronde:D.gw,...opt});
      clearTimeout(STEMKLOK);
      const r=STEMDATA.rondes?.find(x=>!x.dicht);
      if(r){
        const wacht=Date.parse(r.deadline)-Date.parse(STEMDATA.nu);
        STEMKLOK=setTimeout(()=>stemVraag(),Math.min(2147483000,Math.max(150,wacht+50)));
      }
    }else STEMDATA=null;
  }catch(err){
    STEMFOUT="Niet bevestigd. "+(err.message||"Controleer je verbinding.");
    if(!opt.actie&&!opt.email&&STEMDATA?.entry){
      clearTimeout(STEMKLOK);
      STEMKLOK=setTimeout(()=>stemVraag(),30000);
    }
  }finally{
    STEMBEZIG=false;
    if(inArena()) awardsPaneel();
  }
}
function stemPaneel(){
  const s=STEMDATA;
  const knop=(actie,label,attr="")=>`<button data-stem="${actie}" ${attr}>${label}</button>`;
  const naam=e=>esc(stemNaam(e));
  const refresh=knop("lees","Verversen");
  let h="";
  if(!s){
    h=`<p>Log in met je eigen e-mailadres voor een bevestigde stem. Alleen gekoppelde managers zien de namen na de deadline.</p>
      <form id="stemmail"><input type="email" placeholder="Jouw e-mailadres" aria-label="E-mailadres" autocomplete="email" required><button>Stuur inloglink</button></form>${refresh}`;
  }else if(!s.entry){
    h=s.aangevraagd?`<p>Je aanvraag voor ${naam(s.aangevraagd)} wacht op goedkeuring.</p>`:
      `<p>Kies je eigen team. Justin controleert de koppeling eenmalig.</p><select id="stemteam" aria-label="Eigen team">
      <option value="">Kies je team</option>${Object.keys(D.arena.namen).map(e=>`<option value="${e}">${naam(e)}</option>`).join("")}</select>${knop("aanvragen","Koppeling aanvragen")}`;
    h+=refresh;
  }else{
    h=`<p>Je stemt als <b>${naam(s.entry)}</b>. Tot de deadline zie alleen jij je keuzes. Daarna ziet de league je naam bij elk duel.</p>${refresh}`;
    if(s.beheer&&s.aanvragen?.length){
      h+=`<h4>Teamkoppelingen</h4>${s.aanvragen.map(a=>`<div class="stemaanvraag">${esc(a.mail)} vraagt ${naam(a.team)} aan.
        ${["toestaan","weigeren"].map(k=>knop(k,k==="toestaan"?"Goedkeuren":"Weigeren",`data-id="${a.id}" data-team="${a.team}"`)).join("")}</div>`).join("")}`;
    }
    if(!stemRonde(D.gw)) h+="<p>Deze ronde is nog niet beschikbaar op de server. Je keuzes blijven lokaal.</p>";
    const dicht=(s.rondes||[]).filter(r=>r.dicht);
    if(!dicht.length) h+="<p>De eerste stemmen verschijnen hier bij de deadline.</p>";
    h+=dicht.map((r,i)=>`<details ${i===0?"open":""}><summary>Stemmen GW${r.gw}</summary>
      ${Object.entries(r.duels).map(([k,[a,b]])=>{
        const duel=D.arena.duels?.[r.gw]?.find(d=>d.b&&vsPaar(d.a,d.b)===k);
        const uitslag=duel?.gespeeld&&!duel.voorlopig?(duel.winnaar||"g"):null;
        const lijst=r.stemmen.filter(v=>v.paar===k);
        return `<article><h4>${naam(a)} tegen ${naam(b)}</h4>${[a,"g",b].map(w=>{
          const groep=lijst.filter(v=>v.keuze===w).map(v=>naam(v.entry));
          return `<div class="stemgroep"><b>${uitslag===w?"✓ ":""}${w==="g"?"Gelijk":naam(w)} (${groep.length})</b><span>${groep.join(", ")||"—"}</span></div>`;
        }).join("")}</article>`;
      }).join("")}</details>`).join("");
  }
  return `<section class="ar-kaart stemvak" id="stemvak"><h3>Leaguevoorspellingen</h3>
    <div role="status">${esc(STEMFOUT)}</div>${h}</section>`;
}
function stemBind(k){
  if(!k.querySelector("#stemvak")) return;
  if(STEMBEZIG) k.querySelectorAll("#arvoorsp button,#stemvak button").forEach(b=>b.disabled=true);
  if(STEMSTART&&!STEMBEZIG&&sessie()?.access_token&&!STEMDATA&&!STEMFOUT) stemVraag();
  if(!STEMSTART){
    STEMSTART=true;
    const herlaad=()=>{ if(inArena()&&document.visibilityState==="visible") stemVraag(); };
    document.addEventListener("visibilitychange",herlaad);
    window.addEventListener("storage",e=>{
      if(e.key==="fplcockpit_sessie_v1"||!e.key){ STEMDATA=null; if(inArena()) awardsPaneel(); herlaad(); }
    });
    try{ if(localStorage.getItem("fplcockpit_sessie_v1")) stemVraag(); }catch{}
  }
  const formulier=k.querySelector("#stemmail");
  if(formulier) formulier.onsubmit=e=>{e.preventDefault();stemVraag({email:formulier.querySelector("input").value.trim()});};
  k.querySelectorAll("[data-stem]").forEach(b=>b.onclick=()=>{
    const actie=b.dataset.stem, team=b.dataset.team||k.querySelector("#stemteam")?.value;
    if(actie==="aanvragen"&&!team) return;
    stemVraag({actie,team:team||null,aanvraag:b.dataset.id||null});
  });
}

  return {stemRonde,stemKeuzes,stemBind,stemPaneel,stemVraag,
    naam:()=>stemNaam(STEMDATA?.entry),bezig:()=>STEMBEZIG};
}
