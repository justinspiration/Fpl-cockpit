/* Inloggen in de awards: een code uit je mail, of Face ID als je dat eerder hebt aangezet.
   In de app op je beginscherm begint alles hiermee. In een browser mag je ook eerst rondkijken. */
const WACHT="awInlog", KIJK="awKijken", FACE="awFaceid", UUR=36e5;
const lees=k=>{ try{ return JSON.parse(localStorage.getItem(k)||"null"); }catch{ return null; } };
const zet=(k,v)=>{ try{ v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v)); }catch{} };

export const naarBytes=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));
export const naarTekst=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
/* Van de server naar de browser: de velden met bytes komen als tekst binnen. */
export const vraagVan=o=>({...o,challenge:naarBytes(o.challenge),...(o.user?{user:{...o.user,id:naarBytes(o.user.id)}}:{}),
  ...Object.fromEntries(["allowCredentials","excludeCredentials"].filter(k=>o[k]).map(k=>[k,o[k].map(c=>({...c,id:naarBytes(c.id)}))]))});
/* En weer terug. */
export function antwoordVan(c){
  const r=c.response, velden=["clientDataJSON","attestationObject","authenticatorData","signature","userHandle"];
  return {id:c.id,rawId:naarTekst(c.rawId),type:c.type,clientExtensionResults:c.getClientExtensionResults?.()||{},...(c.authenticatorAttachment?{authenticatorAttachment:c.authenticatorAttachment}:{}),
    response:{...Object.fromEntries(velden.filter(k=>r[k]).map(k=>[k,naarTekst(r[k])])),...(r.getTransports?{transports:r.getTransports()}:{})}};
}
/* Alleen cijfers, ook als iemand spaties of de hele regel uit de mail plakt. */
export const cijfers=t=>(String(t).replace(/[\s-]/g,"").match(/\d{6,10}/)||[String(t).replace(/\D/g,"")])[0];
/* Wie op de code wacht, komt na zijn mail terug op hetzelfde scherm. Ook als de iPhone de app intussen afsloot. */
export const wachtend=(nu=Date.now())=>{ const w=lees(WACHT); return w?.email&&nu-w.t<UUR?w:null; };

export function maakInlog(o){
  const {esc,knop,svg,foto,toestel}=o, app=toestel.alsApp(), kan=!!globalThis.PublicKeyCredential, gezicht=toestel.apple()?"Face ID":"je vingerafdruk of gezicht";
  let dlg=null, st={stap:"mail"}, face=false, start=null, druk=false;
  const stem=()=>o.stem().catch(()=>{ throw Object.assign(Error(),{net:1}); });
  const ingelogd=()=>!!lees("fplcockpit_sessie_v1")?.access_token;

  /* De server zegt zelf of Face ID aanstaat. De vraag staat al klaar voor je tikt: een iPhone wil
     het venster direct na de tik openen. Een vraag is vijf minuten geldig. */
  const kanFace=async()=>{ if(!kan||face) return face; try{ face=!!(await (await stem()).instellingen()).passkeys_enabled; }catch{} return face; };
  const vraagKlaar=(soort)=>{ if(start?.soort===soort&&Date.now()-start.t<4*60e3) return start.p;
    const p=stem().then(m=>soort==="in"?m.vraag("/auth/v1/passkeys/authentication/options",{}):m.alsIk("/auth/v1/passkeys/registration/options",{})); p.catch(()=>{}); start={soort,t:Date.now(),p}; return p; };
  const venster=async f=>{ try{ return await f(); }catch(e){ if(["NotAllowedError","AbortError"].includes(e.name)) throw Object.assign(Error(""),{af:1}); throw e; } };

  async function faceIn(){
    const v=await vraagKlaar("in"); start=null;
    const c=await venster(()=>navigator.credentials.get({publicKey:vraagVan(v.options)})), m=await stem();
    const d=await m.vraag("/auth/v1/passkeys/authentication/verify",{challenge_id:v.challenge_id,credential:antwoordVan(c)}).catch(e=>{
      throw e.code==="webauthn_credential_not_found"?Error("Deze Face ID hoort niet bij een account. Log in met je mail."):e; });
    m.bewaarSessie(d); zet(FACE,1);
  }
  async function faceMaak(){
    const v=await vraagKlaar("maak"); start=null;
    let c; try{ c=await venster(()=>navigator.credentials.create({publicKey:vraagVan(v.options)})); }
    catch(e){ if(e.name==="InvalidStateError"){ zet(FACE,1); return; } throw e; }
    await (await stem()).alsIk("/auth/v1/passkeys/registration/verify",{challenge_id:v.challenge_id,credential:antwoordVan(c)}); zet(FACE,1);
  }
  const klaar=async()=>{ zet(WACHT,null); zet(KIJK,null); const {entry,fout}=await o.binnen(); if(!entry&&fout) throw Error(fout); st={stap:"welkom",entry};
    if(await kanFace()&&!lees(FACE)) vraagKlaar("maak"); };

  const kop=(t,u)=>`<h1>${t}</h1>${u?`<p>${u}</p>`:""}`, fout=()=>`<p class="fout" role="alert">${esc(st.fout||"")}</p>`, dicht=()=>druk?"disabled":"";
  function html(){
    const juich=`<div class="juich" aria-hidden="true">${st.stap==="welkom"&&st.entry?foto("juich",st.entry,"solo"):o.koppen.map((e,i)=>foto("juich",e,"",`left:${i*25}%`)).join("")}</div>`;
    if(st.stap==="welkom") return juich+`<div class="veld-in">${st.entry
      ?kop(`Welkom, ${o.naam(st.entry)}`,face&&!lees(FACE)?`Zet ${gezicht} aan, dan log je de volgende keer in zonder mail.`:"Je bent ingelogd. De app kent je team nu.")
      :kop("Je bent binnen","Dit mailadres hoort nog niet bij een team. Kies je team, dan keurt Justin het eenmalig goed.")}${fout()}
      ${st.entry&&face&&!lees(FACE)?`<button type="button" class="n-wit" data-in="maak" ${dicht()}>Zet ${gezicht} aan</button><button type="button" class="n-stil" data-in="dicht">Later</button>`
      :`<button type="button" class="n-wit" data-in="${st.entry?"dicht":"team"}">${st.entry?"Naar de app":"Kies je team"}</button>`}</div>`;
    if(st.stap==="code") return juich+`<form class="veld-in" data-in="code">${kop("Check je mail",`We stuurden een code naar <b>${esc(st.email)}</b>.`)}
      <label class="sr" for="incode">Code uit je mail</label><input id="incode" class="code" inputmode="numeric" autocomplete="one-time-code" placeholder="Code" maxlength="60" required>${fout()}
      <button class="n-wit" ${dicht()}>${druk?"Even geduld…":"Log in"}</button><div class="twee"><button type="button" class="n-stil" data-in="weer" ${dicht()}>Stuur opnieuw</button><button type="button" class="n-stil" data-in="ander">Ander mailadres</button></div></form>`;
    return juich+`<form class="veld-in" data-in="mail">${kop("Log in","Dan zie je de week vanuit jouw kant. Je blijft ingelogd.")}
      <label class="sr" for="inmail">Je mailadres</label><input id="inmail" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" placeholder="Je mailadres" value="${esc(st.email||"")}" required>${fout()}
      <button class="n-wit" ${dicht()}>${druk?"Even geduld…":"Stuur me een code"}</button>
      ${face?`<button type="button" class="n-rand" data-in="face" ${dicht()}>Log in met ${gezicht}</button>`:""}${!app||st.vast?`<button type="button" class="n-stil" data-in="kijk">${app?"Ga verder zonder inloggen":"Eerst rondkijken"}</button>`:""}</form>`;
  }
  function teken(focus){ if(!dlg?.open) return; const oud=dlg.querySelector("input")?.value, zelfde=dlg.dataset.stap===st.stap; dlg.dataset.stap=st.stap; dlg.innerHTML=`<div class="in">${html()}</div>`;
    const i=dlg.querySelector("input"); if(i&&zelfde&&oud) i.value=oud; if(focus) (i||dlg.querySelector("button"))?.focus({preventScroll:true}); }
  /* Eén ding tegelijk; een afgebroken Face ID is geen fout. Ligt het aan het net of de server, dan mag je zonder inloggen verder. */
  async function doe(f){ if(druk) return; druk=true; st.fout=""; teken();
    try{ await f(); }catch(e){ const net=!!e.net||["TypeError","TimeoutError"].includes(e.name); st.vast=net||e.status===429||e.status>=500; st.fout=e.af?"":net?"Geen verbinding. Probeer het zo nog een keer.":e.message||"Dat lukte niet. Probeer het opnieuw."; if(!e.af) vraagWeer(); }
    druk=false; teken(true); }
  const vraagWeer=()=>{ start=null; if(face&&st.stap==="mail") vraagKlaar("in"); };
  const stuurCode=email=>doe(async()=>{ await (await stem()).mail(email); zet(WACHT,{email,t:Date.now()}); st={stap:"code",email}; });
  function sluit(){ if(!dlg?.open) return; dlg.close(); document.documentElement.classList.remove("nx-vast"); o.dicht(); }

  function maak(){
    dlg=document.createElement("dialog"); dlg.className="nx nx-inlog"; dlg.setAttribute("aria-label","Inloggen"); document.body.append(dlg);
    /* In de app is dit de voordeur: Escape of de terugknop sluit hem niet. */
    dlg.addEventListener("cancel",e=>{ e.preventDefault(); if(st.stap==="welkom") sluit(); else if(!app) kijk(); });
    dlg.addEventListener("submit",e=>{ e.preventDefault(); const v=dlg.querySelector("input").value.trim(); if(st.stap==="mail") return stuurCode(v);
      const c=cijfers(v); if(c.length<6){ st.fout="De code bestaat uit minstens 6 cijfers."; return teken(true); }
      doe(async()=>{ const m=await stem(); m.bewaarSessie(await m.vraag("/auth/v1/verify",{type:"email",email:st.email,token:c}).catch(e=>{
        throw e.code==="otp_expired"?Error("Deze code klopt niet of is verlopen. Kijk in de nieuwste mail."):e; })); await klaar(); }); });
    dlg.addEventListener("click",e=>{ const k=e.target.closest("button[data-in]")?.dataset.in; if(!k) return;
      if(k==="kijk") kijk(); if(k==="dicht") sluit(); if(k==="team"){ sluit(); o.kiesTeam(); }
      if(k==="ander"){ zet(WACHT,null); st={stap:"mail",email:st.email}; teken(true); }
      if(k==="weer") stuurCode(st.email); if(k==="face") doe(async()=>{ await faceIn(); await klaar(); });
      if(k==="maak") doe(async()=>{ await faceMaak(); o.geluid?.(); }); });
  }
  const kijk=()=>{ zet(KIJK,1); sluit(); };
  function open(){
    if(!dlg) maak(); if(dlg.open) return; const w=wachtend(); st=w?{stap:"code",email:w.email}:{stap:"mail"};
    document.documentElement.classList.add("nx-vast"); dlg.showModal(); teken();
    kanFace().then(j=>{ if(!j||!dlg.open||st.stap!=="mail") return; vraagKlaar("in"); if(!druk) teken(); });
  }
  /* Na elke keer tekenen: hoort de voordeur open te staan? Zonder verbinding laten we je gewoon binnen. */
  const poort=()=>{ if(ingelogd()||dlg?.open||navigator.onLine===false||document.querySelector("dialog[open]")) return; if(app?!st.vast:!lees(KIJK)&&!o.gekozen()) open(); };
  return {open,poort,ingelogd,kanFace,heeftFace:()=>!!lees(FACE),
    faceAan:async()=>{ await faceMaak(); }, faceKlaar:()=>vraagKlaar("maak"), gezicht,
    uit:async()=>{ const m=await stem(); await m.logUit(); zet(WACHT,null); st={stap:"mail"}; }};
}
