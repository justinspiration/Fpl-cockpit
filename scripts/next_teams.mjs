/* Teamsheets bij een duel: twee teams tegenover elkaar op één veld. Eerst de rekenkant (puur, getest in
   tests/test_next_teams.mjs), daarna hoe het eruitziet. Na de deadline komen de teams van arena-live, daarvoor
   uit het archief: iemands nieuwe transfers zijn dan nog geheim. */

const SOORT=["GKP","DEF","MID","FWD"];
export const CHIP={"3xc":"Triple Captain",bboost:"Bench Boost",freehit:"Free Hit",wildcard:"Wildcard"};
/* Wat FPL telt, in de volgorde waarin wij het tonen: [naam bij 1, naam bij meer]. */
const TEL={minutes:["minuut","minuten"],goals_scored:["doelpunt","doelpunten"],assists:["assist","assists"],clean_sheets:["nul gehouden","nul gehouden"],saves:["redding","reddingen"],penalties_saved:["penalty gestopt","penalty's gestopt"],
  defensive_contribution:["verdedigende actie","verdedigende acties"],bonus:["bonuspunt","bonuspunten"],goals_conceded:["tegengoal","tegengoals"],yellow_cards:["gele kaart","gele kaarten"],red_cards:["rode kaart","rode kaarten"],own_goals:["eigen doelpunt","eigen doelpunten"],penalties_missed:["penalty gemist","penalty's gemist"]};
export const telNaam=(k,n)=>{ const t=TEL[k]; return !t?"Overig":k==="clean_sheets"?"Nul gehouden":`${n} ${t[n===1?0:1]}`; };
export const opVolgorde=l=>{ const v=Object.keys(TEL), i=k=>{ const n=v.indexOf(k); return n<0?99:n; }; return [...l].sort((a,b)=>i(a[0])-i(b[0])); };

/* Eén manager uit het archief in dezelfde vorm als van de server: [speler, factor, aanvoerder, vice]. */
export function uitArchief(m,opnieuw=false){
  const l=[...m.picks].sort((a,b)=>(b.basis?1:0)-(a.basis?1:0)), x=!opnieuw&&m.chip==="3xc"?3:2;
  return {ploeg:{e:String(m.entry),chip:opnieuw?null:m.chip||null,straf:opnieuw?0:m.straf||0,
    p:l.map((p,i)=>[p.id,p.cap?x:(opnieuw?i<11:p.basis||m.chip==="bboost")?1:0,p.cap?1:0,p.id===m.vice?1:0])},
    spelers:Object.fromEntries(l.map(p=>[p.id,{n:p.n,t:p.t,p:p.p,pt:opnieuw?0:p.pt,min:opnieuw?0:p.min}]))};
}
/* Het team dat iemand meeneemt naar de volgende gameweek. Na een Free Hit is dat het team van daarvoor. */
export function meegenomen(archief,e,gw){
  const G=archief?.gameweeks||{}, g=Object.keys(G).map(Number).filter(x=>x<gw).sort((a,b)=>b-a);
  for(const x of g){ const m=G[x].managers.find(y=>String(y.entry)===String(e)); if(m&&m.chip!=="freehit") return {gw:x,m}; }
  return null;
}

/* Alles wat het veld nodig heeft voor één team. bron: {spelers, wedstrijden}, xp: {id: verwacht}|null.
   De server heeft automatische wissels al verwerkt: ploeg.w = [[eruit, erin], …]. Alleen voor de verwachting van
   vooraf draaien we die terug (x0), want toen stond het team er nog zonder. */
export function reken(ploeg,bron,xp){
  const van=t=>bron.wedstrijden.filter(f=>f.h===t||f.a===t), W=ploeg.w||[], hoogste=Math.max(...ploeg.p.map(q=>q[1])), over=hoogste>1&&ploeg.p.find(q=>q[3]&&q[1]===hoogste&&!q[2]);
  const lijst=ploeg.p.map(([id,x,cap,vice],i)=>{
    const s=bron.spelers[id]||{n:"Onbekend",t:"",p:"MID",pt:0,min:0}, fx=van(s.t), v=xp?xp[id]||0:null;
    const st=!fx.length?bron.klaar?"na":"geen":fx.every(f=>f.st===2)?"na":fx.some(f=>f.st===1)?"nu":fx.some(f=>f.st===2)?"nu":"straks";
    /* Wat er nog bij kan komen: het deel van de speeltijd dat nog over is. */
    const rest=fx.length?fx.reduce((t,f)=>t+(f.st===2?0:f.st===1?Math.max(0,90-(f.min||0))/90:1),0)/fx.length:0;
    const bonus=(s.vb||[]).reduce((t,b)=>t+b[1],0);
    const erin=W.some(w=>w[1]===id), eruit=W.some(w=>w[0]===id), x0=over&&cap?hoogste:over&&vice?1:erin?0:eruit?Math.max(1,x):x;
    return {id,x,x0,cap:!!cap,vice:!!vice,band:over?over[0]===id:!!cap,erin,eruit,bank:i>10,...s,st,fx,xp:v,bonus,eind:v==null?null:s.pt+bonus+v*rest};
  });
  const tel=(k,f="x")=>lijst.reduce((t,p)=>t+(p[k]||0)*p[f],0)-ploeg.straf;
  const mee=lijst.filter(p=>p.x>0);
  return {e:ploeg.e,chip:ploeg.chip,straf:ploeg.straf,lijst,xi:lijst.filter(p=>!p.bank),bank:lijst.filter(p=>p.bank),cap:lijst.find(p=>p.cap)||null,
    nu:tel("pt"),verwacht:xp?tel("xp","x0"):null,eind:xp?tel("eind"):null,speelt:mee.filter(p=>p.st==="nu").length,straks:mee.filter(p=>p.st==="straks").length};
}
export const formatie=xi=>SOORT.slice(1).map(k=>xi.filter(p=>p.p===k).length).join("-");
/* Spelers die voor allebei evenveel tellen, heffen elkaar op. */
export const gelijk=(a,b)=>new Set(a.lijst.filter(p=>p.x&&b.lijst.some(q=>q.id===p.id&&q.x===p.x)).map(p=>p.id));

/* Wat levert elk team op met spelers die de ander niet heeft, of minder zwaar laat tellen? */
export function verschillen(a,b){
  const x=t=>new Map(t.lijst.map(p=>[p.id,p.x])), xa=x(a), xb=x(b), een=(t,ander)=>t.lijst.map(p=>({...p,netto:p.x-(ander.get(p.id)||0),deels:!!ander.get(p.id)})).filter(p=>p.netto>0)
    .sort((p,q)=>q.pt*q.netto-p.pt*p.netto||(p.st==="straks")-(q.st==="straks")||(q.xp||0)*q.netto-(p.xp||0)*p.netto);
  const uit=[een(a,xb),een(b,xa)]; return {a:uit[0],b:uit[1],pa:uit[0].reduce((t,p)=>t+p.pt*p.netto,0),pb:uit[1].reduce((t,p)=>t+p.pt*p.netto,0)};
}
/* Doelpunten, assists en kaarten van een speler, voor de tekentjes bij het shirt. */
export const daden=p=>{ const t=k=>(p.op||[]).reduce((n,[,l])=>n+l.filter(x=>x[0]===k).reduce((s,x)=>s+x[1],0),0); return {goal:t("goals_scored"),assist:t("assists"),rood:t("red_cards"),geel:t("yellow_cards")}; };

/* Wat we van een manager weten: vaste aanvoerder, laatste transfers en welke chips er deze helft nog zijn. */
export function profiel(archief,e,gw,ploeg){
  const G=archief?.gameweeks||{}, wk=Object.keys(G).map(Number).filter(g=>g<gw).sort((a,b)=>a-b).map(g=>({g,m:G[g].managers.find(y=>String(y.entry)===String(e))})).filter(x=>x.m);
  const caps={}; wk.forEach(({m})=>{ const c=m.picks.find(p=>p.cap); if(c) caps[c.id]=(caps[c.id]||0)+1; });
  const oud=meegenomen(archief,e,gw)?.m, was=new Set(oud?.picks.map(p=>p.id)), nu=ploeg&&new Set(ploeg.p.map(p=>p[0]));
  const helft=g=>g<20?1:2, op=wk.filter(x=>helft(x.g)===helft(gw)).map(x=>x.m.chip).concat(ploeg?.chip||[]);
  return {weken:wk.length,caps,over:Object.keys(CHIP).filter(c=>!op.includes(c)),
    erin:nu&&oud?[...nu].filter(id=>!was.has(id)):null,eruit:nu&&oud?oud.picks.filter(p=>!nu.has(p.id)).map(p=>p.n):null};
}
/* De laatste weken van een speler, voor zover iemand uit de league die week voor hem koos. */
export function laatsteWeken(archief,id,gw,n=5){
  const G=archief?.gameweeks||{}; return Object.keys(G).map(Number).filter(g=>g<gw).sort((a,b)=>b-a).slice(0,n).map(g=>{ const p=G[g].managers.flatMap(m=>m.picks).find(q=>q.id===id); return p&&{g,pt:p.pt,min:p.min}; }).filter(Boolean).reverse();
}

export const heel=x=>Number.isInteger(x?.gw)&&Array.isArray(x.ploegen)&&Array.isArray(x.wedstrijden)&&!!x.spelers&&x.ploegen.every(t=>t.p?.length===15&&t.p.every(p=>x.spelers[p[0]]));
/* Eén gameweek met alle teams, uit het antwoord van de server of anders uit het archief. */
export function weekUit(live,archief,gw){
  if(live?.ploegen.length) return {gw,opbouw:true,klaar:!!live.klaar,tijd:live.tijd,actief:live.actief,bron:{spelers:{...live.los,...live.spelers},wedstrijden:live.wedstrijden},pt:live.pt||{},rauw:live.ploegen};
  const M=archief?.gameweeks?.[gw]?.managers; if(!M?.length) return null;
  const s=M.map(m=>uitArchief(m)); return {gw,opbouw:false,klaar:true,bron:{spelers:Object.assign({},...s.map(x=>x.spelers)),wedstrijden:[],klaar:true},pt:{},rauw:s.map(x=>x.ploeg)};
}
export async function haal(gw,config){
  const {url,sleutel}=await config();
  const r=await fetch(`${url}/functions/v1/arena-live${gw?"?gw="+gw:""}`,{headers:{apikey:sleutel},credentials:"omit",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(12000)});
  if(!r.ok) throw Error("Geen live gegevens");
  const x=await r.json();
  if(!heel(x)) throw Error("Onvolledige gegevens");
  return x;
}

/* ── Hoe het eruitziet ── */
export function maakTeams(o){
  const {D,esc,knop,N,isIk,shirtKleur,mini}=o, komma=v=>v.toFixed(1).replace(".",","), pt=n=>`${n} ${Math.abs(n)===1?"punt":"punten"}`;
  const LIVE=new Map(), FOUT=new Set(), ST={toon:null,verschil:false}; let bezig=null, klok=0, beeld=null;
  /* Ververs je de pagina, dan staat de laatste stand er meteen weer. Ouder dan tien minuten telt niet meer. */
  try{ const x=JSON.parse(localStorage.awTeams||"null"); if(x&&Date.now()-x.op<6e5&&x.op<=Date.now()&&heel(x)) LIVE.set(x.gw,x); }catch{}
  const dag=(k,lang)=>{ if(!k) return ""; const d=new Date(k), z={timeZone:"Europe/Amsterdam"}, u=d.toLocaleTimeString("nl-NL",{...z,hour:"2-digit",minute:"2-digit"}), v=x=>new Date(x).toLocaleDateString("nl-NL",z);
    return v(d)===v(Date.now())?lang?`vandaag ${u}`:u:`${d.toLocaleDateString("nl-NL",{...z,weekday:lang?"long":"short"}).replace(".","")} ${u}`; };
  let teller=0; const VORIG=new Map();
  /* Eén familie tekens: 20 bij 20, zelfde lijndikte. De bal en de kaarten zijn gevuld, zodat ze ook klein te lezen zijn. */
  const lijn=d=>`<path d="${d}" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"/>`, kaart=c=>`<rect x="5" y="2.500" width="10" height="15" rx="2" fill="${c}"/>`;
  const TEKEN={
    minutes:'<circle cx="10" cy="10" r="7.500" fill="none" stroke="currentColor" stroke-width="1.800"/>'+lijn("M10 5.800V10l2.800 1.800"),
    goals_scored:'<circle cx="10" cy="10" r="8.500" fill="#fff"/><path d="M10 6.300l3.500 2.600-1.300 4.100H7.800L6.500 8.900zM10 1.500l2.500 1.300L10 4.400 7.500 2.800zM18.300 8.300l-.4 3.200-2.200-1.900.7-2.700zM1.700 8.300l.4 3.200 2.200-1.900-.7-2.700zM15.300 16.700l-2.800 1.400.4-2.900 2.600-.8zM4.700 16.700l2.800 1.400-.4-2.900-2.600-.8z" fill="#1b0620"/>',
    assists:'<path d="M2.200 5.200c0-.6.7-.9 1.200-.5 1.200 1 2.700 1 3.900.1.4-.3.900-.2 1.200.2l3.300 4.300c.4.5 1 .9 1.600 1l2.400.5c1.500.3 2.500 1.300 2.500 2.500v.5H4.400c-1.200 0-2.200-1-2.200-2.200z" fill="currentColor"/><path d="M4.500 14.800v1.900M8.200 14.800v1.900M12.800 14.800v1.900M16.200 14.800v1.900" stroke="currentColor" stroke-width="1.800" stroke-linecap="round"/>',
    clean_sheets:lijn("M10 2.300c1.900 1.500 4 2.300 6.500 2.600v4.600c0 3.900-2.600 6.700-6.500 8.200-3.900-1.500-6.500-4.300-6.500-8.200V4.900C6 4.600 8.100 3.800 10 2.300zM7.200 9.900l2 2 3.700-3.900"),
    saves:lijn("M6 17.500v-3L3.600 10.800c-.5-.8.6-1.800 1.400-1.100L6.500 11V4.700c0-1.500 2-1.500 2 0V9 3.500c0-1.500 2-1.500 2 0V9 4.300c0-1.500 2-1.500 2 0V9.500 6c0-1.400 2-1.400 2 0v6c0 1.300-.4 2.300-1 3.200v2.300z"),
    defensive_contribution:lijn("M10 2.300c1.900 1.500 4 2.300 6.500 2.600v4.600c0 3.900-2.600 6.700-6.500 8.200-3.900-1.500-6.500-4.300-6.500-8.200V4.900C6 4.600 8.100 3.800 10 2.300zM10 7v6M7 10h6"),
    bonus:'<path d="M10 1.900l2.500 5.100 5.600.8-4 4 .9 5.600-5-2.700-5 2.700.9-5.600-4-4 5.600-.8z" fill="var(--band)"/>',
    goals_conceded:lijn("M2.500 16V5.500c0-.8.7-1.500 1.500-1.500h12c.8 0 1.500.7 1.500 1.500V16M7.500 4v9M12.500 4v9M2.500 8.500h15M2.500 13h15"),
    yellow_cards:kaart("var(--band)"),red_cards:kaart("#ff4d5e"),
    penalties_saved:lijn("M3 10.500l4.500 4.500L17 5.500"),penalties_missed:lijn("M5 5l10 10M15 5L5 15"),own_goals:lijn("M8 4L3.500 8.500 8 13M4 8.500h8a4.500 4.500 0 0 1 0 9h-2")};
  const teken1=(k,cls="ts-t")=>`<svg class="${cls}" viewBox="0 0 20 20" aria-hidden="true">${TEKEN[k]||'<circle cx="10" cy="10" r="3" fill="currentColor"/>'}</svg>`;
  const pijl=erin=>`<svg viewBox="0 0 20 20" aria-hidden="true"><path d="${erin?"M10 16V4M5 9l5-5 5 5":"M10 4v12M5 11l5 5 5-5"}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const hemd=(club,tekst)=>{ const {hoofd,acc,tekst:tk}=shirtKleur(club), s=club==="NEW", id="nts"+(++teller), t=String(tekst);
    return `<svg viewBox="0 0 200 190" aria-hidden="true"><defs><clipPath id="${id}"><path d="M62 8Q100 30 138 8L176 24 198 78 164 94 158 80V186H42V80L36 94 2 78 24 24Z"/></clipPath></defs><g clip-path="url(#${id})"><rect width="200" height="190" fill="${s?"#241f20":hoofd}"/>${s?'<path d="M20 0h18v190H20zM162 0h18v190h-18zM58 0h14v190H58zM128 0h14v190h-14z" fill="#f4f1ee"/>':""}<path d="M62 8Q100 30 138 8" fill="none" stroke="${s?"#fff":acc}" stroke-width="9"/></g>${t?`<text x="100" y="${t.length>2?128:134}" text-anchor="middle" fill="${s?"#fff":tk}" font-family="Barlow Condensed" font-weight="700" font-size="${t.length>3?66:t.length>2?76:96}">${t}</text>`:""}</svg>`; };

  /* Vooraf, tijdens of na: welke gegevens horen bij dit duel? */
  const naDeadline=gw=>gw<D.gw||!!D.deadline_utc&&Date.now()>=Date.parse(D.deadline_utc);
  /* Na de deadline tonen we nooit alvast een oud team. Tot het echte er is, staat er een leeg veld. */
  const wacht=(gw,uitslag)=>!uitslag&&naDeadline(gw)&&!LIVE.has(gw)&&!FOUT.has(gw);
  function lees(a,b,gw,uitslag){
    if(wacht(gw,uitslag)) return null;
    const live=LIVE.get(gw), V=D.verwacht?.[gw]||null, prog=V?.prog||{}, dicht=uitslag||naDeadline(gw);
    const klaar=(x,bron,fase,extra)=>({gw,fase,bron,xp:V?.xp||null,a:reken(x[0],bron,V?.xp||null),b:reken(x[1],bron,V?.xp||null),rauw:x,...extra});
    if(dicht&&live){ const x=[a,b].map(e=>live.ploegen.find(t=>t.e===e)); if(x.every(Boolean)) return klaar(x,live,live.klaar||live.wedstrijden.every(f=>f.st===2)?"klaar":live.wedstrijden.some(f=>f.st)?"bezig":"aftrap",{opbouw:true,tijd:live.tijd,actief:live.actief}); }
    const uit=G=>{ const s=[a,b].map(e=>G(e)); return s.every(Boolean)?s:null; };
    if(uitslag){ const s=uit(e=>{ const m=D.archief?.gameweeks?.[gw]?.managers.find(y=>String(y.entry)===e); return m&&uitArchief(m); });
      return s&&klaar(s.map(x=>x.ploeg),{spelers:Object.assign({},...s.map(x=>x.spelers)),wedstrijden:[],klaar:true},"klaar",{opbouw:false}); }
    const s=uit(e=>{ const m=meegenomen(D.archief,e,gw); return m&&{...uitArchief(m.m,true),van:m.gw}; }); if(!s) return null;
    const gezien=new Set(), fx=[]; for(const [t,l] of Object.entries(prog)) for(const [t2,thuis,k] of l){ const h=thuis?t:t2, u=thuis?t2:t; if(gezien.has(h+u)) continue; gezien.add(h+u); fx.push({id:h+u,h,a:u,k,st:0}); }
    return klaar(s.map(x=>x.ploeg),{spelers:Object.assign({},...s.map(x=>x.spelers)),wedstrijden:fx},"vooraf",{dicht,van:Math.min(...s.map(x=>x.van))});
  }

  const tegen=(p,f)=>f.h===p.t?`${f.a} (t)`:`${f.h} (u)`;
  const speler=(S,p,zelfde,los)=>{ const v=!los&&ST.toon==="verwacht", f=p.fx, live=f.find(x=>x.st===1), eerst=f.find(x=>x.st===0), nul=p.st==="na"&&!p.min;
    const getal=v?p.xp==null?"":komma(p.xp*(p.x0||1)):p.st==="straks"||p.st==="geen"?"":p.pt*(p.x||1);
    const onder=v?f.length?f.map(x=>tegen(p,x)).join(", "):S.fase==="klaar"?"":"Vrij":live?`${live.min}'`:p.st==="straks"&&eerst?dag(eerst.k):p.st==="geen"?"Vrij":nul?"Speelde niet":"";
    const d=v?{}:daden(p), bij=[...(d.goal?[["goals_scored",d.goal]]:[]),...(d.assist?[["assists",d.assist]]:[]),...(d.rood?[["red_cards",1]]:d.geel?[["yellow_cards",1]]:[])];
    const band=v?p.cap:p.band, merk=p.erin||p.eruit?`<i class="ts-c ${p.erin?"n-in":"n-uit"}">${pijl(p.erin)}</i>`:band?`<i class="ts-c">${(v?p.x0:p.x)===3?"3x":"C"}</i>`:"";
    /* Verandert een getal terwijl je kijkt, dan licht dat shirt even op. */
    const sl=`${los?"los":ST.toon}:${S.gw}:${p.id}:${p.x}`, nieuw=VORIG.has(sl)&&VORIG.get(sl)!==getal; VORIG.set(sl,getal);
    const zeg=`${p.n}${los?.has(p.id)?", nieuw":""}${band?", aanvoerder":""}${p.erin?", ingevallen":p.eruit?", eruit gewisseld":""}${d.goal?`, ${telNaam("goals_scored",d.goal)}`:""}${d.assist?`, ${telNaam("assists",d.assist)}`:""}${d.rood?", rode kaart":d.geel?", gele kaart":""}, ${v?`verwacht ${getal||"onbekend"}`:getal===""?"moet nog spelen":pt(getal)}`;
    return knop(`speler:${p.id}${los?`|${S.gw}`:""}`,`<span class="ts-h">${hemd(p.t,getal)}${bij.length?`<span class="ts-d">${bij.map(([k,n])=>`<i>${teken1(k)}${n>1?n:""}</i>`).join("")}</span>`:""}${merk}${los?.has(p.id)?'<em class="ts-nw">Nieuw</em>':""}</span><b>${esc(p.n)}</b><small>${live&&!v?"<u></u>":""}${onder}</small>`,`ts-p${p.st==="nu"&&!v?" n-nu":""}${!v&&getal===""?" n-nog":""}${nul&&!v?" n-nul":""}${(los||ST.verschil)&&zelfde.has(p.id)?" n-zelf":""}${nieuw?" n-nieuw":""}`,`aria-label="${esc(zeg)}"`); };
  const helft=(S,t,zelfde,onder)=>{ const rij=SOORT.map((k,i)=>`<div class="ts-rij${i%2?" n-l":""}">${t.xi.filter(p=>p.p===k).map(p=>speler(S,p,zelfde)).join("")}</div>`); if(onder) rij.reverse();
    return `<div class="ts-helft${onder?" n-onder":""}"><p class="ts-wie" style="--c:${beeld.stijl?.[t.e]||"#fff"}"><b>${N(t.e)}</b><span>${formatie(t.xi)}</span></p>${t.chip?`<p class="ts-chip">${CHIP[t.chip]||esc(t.chip)}</p>`:""}${rij.join("")}</div>`; };
  const bank=(S,t,zelfde)=>`<div class="ts-bank" aria-label="Bank van ${N(t.e)}"><span>Bank</span>${t.bank.map(p=>speler(S,p,zelfde)).join("")}</div>`;
  /* Eén team op een eigen veld, met de bank eronder. nieuw = wie er deze week bij kwam. */
  const elftal=(w,t,{zelfde,nieuw})=>`<div class="ts-veld ts-los"><div class="ts-gras"><div class="ts-helft"><p class="ts-wie"><b>${formatie(t.xi)}</b></p>${t.chip?`<p class="ts-chip">${CHIP[t.chip]||esc(t.chip)}</p>`:""}${SOORT.map((k,i)=>`<div class="ts-rij${i%2?" n-l":""}">${t.xi.filter(p=>p.p===k).map(p=>speler(w,p,zelfde,nieuw)).join("")}</div>`).join("")}</div></div><div class="ts-bank" aria-label="Bank"><span>Bank</span>${t.bank.map(p=>speler(w,p,zelfde,nieuw)).join("")}</div></div>`;
  const wie=e=>isIk(e)?"jij":N(e), Wie=e=>isIk(e)?"Jij":N(e);

  function kop(S){
    const {a,b,fase}=S, heeft=a.eind!=null&&b.eind!=null, d=heeft?a.eind-b.eind:0, w=d>=0?a:b, dicht=Math.abs(d)<2, nog=a.speelt+a.straks+b.speelt+b.straks;
    const r=v=>Math.round(v);
    if(fase==="klaar"){ const v=a.nu-b.nu; return [v?`${Wie((v>0?a:b).e)} pakte er ${Math.abs(v)} meer`:"Precies gelijk",heeft&&a.verwacht!=null?`Vooraf verwacht: ${r(a.verwacht)} tegen ${r(b.verwacht)}.`:""]; }
    if(!heeft) return [fase==="vooraf"?"De teams":"De teams van deze week",""];
    if(fase==="bezig") return [!nog?"Alles is gespeeld":dicht?"Het kan nog alle kanten op":`${Wie(w.e)} ligt op koers`,nog?`Verwachte eindstand: ${r(a.eind)} tegen ${r(b.eind)}. Samen hebben jullie nog ${nog} ${nog===1?"speler":"spelers"} te gaan.`.replace("jullie",isIk(a.e)||isIk(b.e)?"jullie":"ze"):"Alleen de bonuspunten kunnen nog iets veranderen."];
    return [S.dicht&&fase==="vooraf"?`De teams van GW${S.van}`:dicht?"Nek aan nek":`${Wie(w.e)} ${isIk(w.e)?"bent":"is"} favoriet`,fase==="vooraf"?S.dicht?`${FOUT.has(S.gw)?"De teams van deze week zijn nu niet op te halen.":"FPL heeft de teams van deze week nog niet vrijgegeven."} Dit zijn de teams van GW${S.van}.`:`Dit is het team van GW${S.van}. Nieuwe transfers en aanvoerders zie je pas na de deadline.`:`De teams staan vast. De eerste wedstrijd is ${dag(S.bron.wedstrijden.map(f=>f.k).filter(Boolean).sort()[0],1)}.`];
  }
  function profielen(S){
    const L=[S.a,S.b].map((t,i)=>({t,q:profiel(D.archief,t.e,S.gw,S.fase==="vooraf"?null:S.rauw[i])})), rij=(k,f)=>{ const [x,y]=L.map(f); return x||y?`<div><small>${k}</small><p>${x||"-"}</p><p>${y||"-"}</p></div>`:""; };
    const cap=({t,q})=>{ if(!t.cap) return ""; const n=q.caps[t.cap.id]||0; return `<b>${esc(t.cap.n)}</b>${n?`Al ${n} van de ${q.weken} weken`:"Voor het eerst"}`; };
    const leeg=S.fase!=="vooraf"&&L.every(({t,q})=>!q.erin?.length&&!t.straf);
    return `<section class="blk"><h3>De keuzes van ${isIk(S.a.e)?`jou en ${N(S.b.e)}`:isIk(S.b.e)?`${N(S.a.e)} en jou`:`${N(S.a.e)} en ${N(S.b.e)}`}</h3><div class="ts-kz"><div class="ts-kk">${L.map(({t})=>`<b style="--c:${beeld?.stijl?.[t.e]||"#fff"}">${N(t.e)}</b>`).join("")}</div>${rij(S.fase==="vooraf"?"Vorige aanvoerder":"Aanvoerder",cap)}
      ${S.fase==="vooraf"||leeg?"":rij("Nieuw in het team",({t,q})=>q.erin?.length?`<b>${q.erin.length>4?`${q.erin.length} spelers`:q.erin.map(id=>esc(S.bron.spelers[id]?.n||"")).join(", ")}</b>${q.eruit.length&&q.eruit.length<5?`Voor ${q.eruit.map(esc).join(", ")}`:""}${t.straf?` (kostte ${pt(t.straf)})`:""}`:"<b>Niemand</b>")}
      ${S.fase==="klaar"?"":rij("Chips over",({q})=>q.over.length?q.over.map(c=>CHIP[c]).join(", "):"Geen")}</div></section>`;
  }
  const keuzes=(a,b,gw,uitslag)=>{ const S=lees(a,b,gw,uitslag); return `<div id="nxkeuzes">${S?profielen(S):wacht(gw,uitslag)?leegBlok(`De keuzes van ${duo(a,b)}`,3):""}</div>`; };
  const duo=(a,b)=>isIk(a)?`jou en ${N(b)}`:isIk(b)?`${N(a)} en jou`:`${N(a)} en ${N(b)}`;
  const leegBlok=(t,n)=>`<section class="blk ts-laad" aria-hidden="true"><h3>${t}</h3>${"<i></i>".repeat(n)}</section>`;
  /* Zelfde maten als het echte veld, zodat er niets verspringt als de teams binnenkomen. */
  function laadveld(a,b,gw){
    const shirt=`<span class="ts-p"><span class="ts-h"><svg viewBox="0 0 200 190"><path d="M62 8Q100 30 138 8L176 24 198 78 164 94 158 80V186H42V80L36 94 2 78 24 24Z"/></svg></span></span>`;
    const kant=e=>`<div style="--c:${beeld.stijl[e]||"#fff"}"><p>${mini?.(e)||""}${N(e)}</p><b>-</b></div>`, bank=`<div class="ts-bank"><span>Bank</span>${shirt.repeat(4)}</div>`;
    const helft=(e,onder)=>{ const r=[1,4,4,2].map((n,i)=>`<div class="ts-rij${i%2?" n-l":""}">${shirt.repeat(n)}</div>`); if(onder) r.reverse(); return `<div class="ts-helft${onder?" n-onder":""}"><p class="ts-wie" style="--c:${beeld.stijl[e]||"#fff"}"><b>${N(e)}</b></p>${r.join("")}</div>`; };
    return `<div id="nxteams"><section class="blk ts ts-laad" aria-busy="true"><h3>De teams van GW${gw}</h3><p role="status">De opstellingen en punten komen eraan.</p><div class="ts-stand">${kant(a)}<span></span>${kant(b)}</div><div class="ts-nog"><span>&nbsp;</span></div><div class="ts-knop"><u></u></div>
      <div class="ts-veld" aria-hidden="true">${bank}<div class="ts-gras"><i></i>${helft(a,false)}${helft(b,true)}</div>${bank}</div><p class="ts-uit">&nbsp;</p></section></div><div id="nxverschil">${leegBlok("Wie maakt het verschil?",3)}</div>`;
  }
  /* Zodra de echte teams er zijn: wie levert er iets op dat de ander niet heeft? */
  function verschilBlok(S){
    if(!S||S.fase==="vooraf") return beeld.oud||"";
    const v=verschillen(S.a,S.b), n=v.a.length+v.b.length; if(!n) return `<section class="blk"><h3>Precies hetzelfde team</h3><p>Jullie basis en aanvoerder zijn gelijk.</p></section>`.replace("Jullie",isIk(S.a.e)||isIk(S.b.e)?"Jullie":"Hun");
    const wat=p=>p.deels?p.x===3?"Triple Captain":p.band?"Als aanvoerder":"Telt zwaarder":p.st==="nu"?"Speelt nu":p.st==="straks"?dag(p.fx.find(f=>f.st===0)?.k)||"Moet nog":p.st==="geen"?"Vrij":!p.min?"Speelde niet":S.fase==="klaar"?`${p.min} minuten`:"Klaar";
    const kol=(t,l)=>`<ul style="--c:${beeld.stijl?.[t.e]||"#fff"}"><li>${N(t.e)}</li>${l.slice(0,7).map(p=>`<li><button type="button" data-nx="speler:${p.id}"><span>${esc(p.n)}<small class="${p.st==="nu"?"n-nu":""}">${wat(p)}</small></span><b>${p.st==="straks"||p.st==="geen"?"-":p.pt*p.netto}</b></button></li>`).join("")}${l.length>7?`<li class="r0">en nog ${l.length-7}</li>`:""}</ul>`;
    const aan=e=>isIk(e)?"jou":N(e), begon=S.fase!=="aftrap";
    return `<section class="blk ts-vs"><h3>${n===1?"1 speler maakt":`${n} spelers maken`} het verschil</h3><p>${begon?`De rest telt voor ${isIk(S.a.e)||isIk(S.b.e)?"jullie allebei":"allebei"} even zwaar. ${S.fase==="klaar"?"Deze spelers leverden":"Tot nu toe leverden deze spelers"} ${aan(S.a.e)} ${pt(v.pa)} op en ${aan(S.b.e)} ${v.pb}.${S.a.straf||S.b.straf?" Strafpunten voor transfers zitten hier niet in.":""}`:`De rest telt voor ${isIk(S.a.e)||isIk(S.b.e)?"jullie allebei":"allebei"} even zwaar.`}</p><div class="xi">${kol(S.a,v.a)}${kol(S.b,v.b)}</div></section>`;
  }
  const gewisseld=S=>{ const l=[S.a,S.b].flatMap(t=>t.lijst), w=l.some(p=>p.erin), c=l.some(p=>p.band&&!p.cap); if(!w&&!c) return "";
    return S.fase==="klaar"?"":` ${w&&c?"Wissels en de band van de vice-aanvoerder zijn":w?"Automatische wissels zijn":"De band van de vice-aanvoerder is"} al meegeteld.`; };
  /* De stand voor op de poster. Leeg zolang er niets gespeeld is of de punten er nog niet zijn. */
  function stand(a,b,gw,uitslag){
    const S=lees(a,b,gw,uitslag); if(!S||!["bezig","klaar"].includes(S.fase)||!S.opbouw) return "";
    const x=S.a.nu, y=S.b.nu, g=n=>String(n).replace("-","−");
    return `<span class="sr">Stand: ${N(a)} ${g(x)}, ${N(b)} ${g(y)}</span><b class="${x<y?"ver":""}" aria-hidden="true">${g(x)}</b><i></i><b class="${y<x?"ver":""}" aria-hidden="true">${g(y)}</b>`;
  }
  function veld(a,b,gw,uitslag,extra){
    const S=lees(a,b,gw,uitslag); beeld={a,b,gw,uitslag,S,stijl:{[a]:extra?.ca,[b]:extra?.cb},oud:extra?.oud,extra};
    if(wacht(gw,uitslag)) return laadveld(a,b,gw);
    if(!S) return `<div id="nxteams"></div><div id="nxverschil">${extra?.oud||""}</div>`;
    if(ST.voor!==gw+S.fase){ ST.voor=gw+S.fase; ST.toon=["vooraf","aftrap"].includes(S.fase)?"verwacht":"punten"; }
    if(!S.xp&&ST.toon==="verwacht") ST.toon="punten";
    const z=gelijk(S.a,S.b), [t,u]=kop(S), v=ST.toon==="verwacht", som=x=>v?x.verwacht==null?"-":komma(x.verwacht):x.nu, laag=(x,y)=>(v?x.verwacht<y.verwacht:x.nu<y.nu)?"n-min":"";
    const kant=(x,y)=>`<div style="--c:${beeld.stijl[x.e]||"#fff"}"><p>${mini?.(x.e)||""}${N(x.e)}</p><b class="${laag(x,y)}">${som(x)}</b></div>`;
    const stand=S.fase==="vooraf"&&!v?"":`<div class="ts-stand" role="status">${kant(S.a,S.b)}<span>${v?"Verwacht":S.fase==="bezig"?S.actief?"<u></u>Live":"Tussenstand":S.fase==="klaar"?"Eindstand":"Stand"}${S.fase==="bezig"&&!v?`<small>${new Date(S.tijd).toLocaleTimeString("nl-NL",{hour:"2-digit",minute:"2-digit",timeZone:"Europe/Amsterdam"})}</small>`:""}</span>${kant(S.b,S.a)}</div>`;
    const nog=x=>[x.speelt&&`${x.speelt} in actie`,x.straks&&`${x.straks} te gaan`].filter(Boolean).join(", ")||"Klaar";
    return `<div id="nxteams"><section class="blk ts"><h3>${t}</h3>${u?`<p>${u}</p>`:""}${stand}${S.fase==="bezig"?`<div class="ts-nog"><span>${nog(S.a)}</span><span>${nog(S.b)}</span></div>`:""}
      <div class="ts-knop">${S.xp&&S.fase!=="vooraf"?`<div class="n-sub klein" role="group" aria-label="Wat staat er op het shirt">${[["punten","Punten"],["verwacht","Verwacht"]].map(([k,n])=>knop("tsxp:"+k,n,"",`aria-pressed="${ST.toon===k}"`)).join("")}</div>`:""}${z.size?knop("tsver","Verschillen","ts-v",`aria-pressed="${ST.verschil}"`):""}</div>
      <div class="ts-veld">${bank(S,S.a,z)}<div class="ts-gras"><i></i>${helft(S,S.a,z,false)}${helft(S,S.b,z,true)}</div>${bank(S,S.b,z)}</div>
      <p class="ts-uit">${ST.verschil?`${z.size===1?"1 speler telt":`${z.size} spelers tellen`} voor allebei even zwaar. Die zijn nu vaag.`:`Tik op een speler voor zijn punten.${gewisseld(S)}`}${FOUT.has(gw)&&!["vooraf","klaar"].includes(S.fase)?" Verversen lukte net niet.":""}</p></section></div><div id="nxverschil">${verschilBlok(S)}</div>`;
  }

  /* Eén gameweek met alle teams. Rekent alleen opnieuw als er nieuwe cijfers zijn. */
  const WEEK=new Map();
  function week(gw){
    const live=LIVE.get(gw), oud=WEEK.get(gw); if(oud&&oud.live===live) return oud.w;
    const w=weekUit(live,D.archief,gw); if(w) w.teams=w.rauw.map(p=>reken(p,w.bron,null)); WEEK.set(gw,{live,w}); return w;
  }
  /* Wat een speler in die gameweek heeft, ook als niemand hem heeft. null = nog niet bekend. */
  const punten=(gw,id)=>{ const w=week(gw); return w?w.pt[id]??w.bron.spelers[id]?.pt??(w.opbouw?0:null):null; };

  /* Het kaartje van één speler. Met gw erbij: voor de hele league, anders voor het duel in beeld. */
  function kaartje(id,gw){
    const W=gw&&week(+gw), raw=W&&W.bron.spelers[id], S=gw?W&&{gw:+gw,bron:W.bron,opbouw:W.opbouw,fase:W.klaar?"klaar":"bezig"}:beeld?.S; if(!S||gw&&!raw) return "";
    const uit=gw?W.teams:[S.a,S.b], p=uit.flatMap(t=>t.lijst).find(x=>x.id===+id)||raw&&reken({e:"",straf:0,p:[[+id,1,0,0]]},W.bron,null).lijst[0]; if(!p) return "";
    const van=uit.map(t=>({t,q:t.lijst.find(x=>x.id===p.id)})).filter(x=>x.q), naam={GKP:"Keeper",DEF:"Verdediger",MID:"Middenvelder",FWD:"Aanvaller"}[p.p]||"";
    const rol=q=>q.erin?"ingevallen":q.eruit?"eruit gewisseld":q.bank&&!q.x?"op de bank":q.band&&!q.cap?"heeft de band overgenomen":q.cap&&!q.band?"aanvoerder, speelde niet":q.cap?q.x===3?"Triple Captain":"aanvoerder":q.vice?"vice-aanvoerder":"in de basis";
    const uitslag=f=>f.st?`<b>${f.sh??0}-${f.sa??0}</b>`:"<b>-</b>", wanneer=f=>f.st===2?"Afgelopen":f.st===1?`${f.min||0}e minuut`:dag(f.k,1);
    const blok=f=>{ const op=(p.op||[]).find(x=>x[0]===f.id), vb=(p.vb||[]).find(x=>x[0]===f.id);
      return `<div class="ts-w"><span>${f.h}</span>${uitslag(f)}<span>${f.a}</span><small>${wanneer(f)}</small></div>${op?`<ul>${opVolgorde(op[1]).map(([k,n,x])=>`<li>${teken1(k)}<span>${telNaam(k,n)}</span><b class="${x<0?"n-min":""}">${x>0?"+":""}${x}</b></li>`).join("")}</ul>`:f.st?`<p class="ts-leeg">${f.st===1?"Nog niet in actie gekomen.":"Kwam niet in actie."}</p>`:""}${vb?`<p class="ts-leeg">Staat nu op ${vb[1]===1?"1 bonuspunt":`${vb[1]} bonuspunten`}. Die ${vb[1]===1?"telt":"tellen"} pas mee als FPL ze toekent.</p>`:""}`; };
    const nuBij=gw&&p.st!=="straks"&&p.st!=="geen", wk=[...laatsteWeken(D.archief,p.id,S.gw),...(nuBij?[{g:S.gw,pt:p.pt,nu:1}]:[])], top=Math.max(1,...wk.map(w=>w.pt)), begonnen=S.fase!=="vooraf"&&p.st!=="straks"&&p.st!=="geen";
    return `<div class="vel spelervel"><header><div class="ts-g">${hemd(p.t,"")}</div><h2>${esc(p.n)}</h2>${knop("vel-dicht",o.kruis,"x",'aria-label="Sluiten"')}<p>${naam}${gw?"":(van.length>1&&rol(van[0].q)===rol(van[1].q)?[[rol(van[0].q),van.map(x=>x.t)]]:van.map(x=>[rol(x.q),[x.t]])).map(([r,l])=>`<br>${r[0].toUpperCase()+r.slice(1)} bij ${l.map(t=>isIk(t.e)?"jou":N(t.e)).join(" en ")}`).join("")}</p></header>
      <div class="knoppen">${begonnen||p.xp!=null?`<div class="ts-tot">${begonnen?`<div><b>${p.pt}</b><small>${p.pt===1?"punt":"punten"}</small></div>`:""}${p.xp!=null?`<div><b>${komma(p.xp)}</b><small>${begonnen?"vooraf verwacht":"punten verwacht"}</small></div>`:""}${!gw&&begonnen&&van.some(({q})=>q.x>1)?`<div><b>${p.pt*Math.max(...van.map(x=>x.q.x))}</b><small>met de band</small></div>`:""}</div>`:""}
      ${S.fase==="klaar"&&!S.opbouw?`<p class="ts-leeg">${FOUT.has(S.gw)?"De opbouw is nu niet op te halen. Probeer het later nog eens.":"De opbouw wordt opgehaald."}</p>`:p.fx.length?p.fx.map(blok).join(""):'<p class="ts-leeg">Speelt deze gameweek niet.</p>'}
      ${wk.length>1?`<h3>Laatste weken</h3><div class="ts-wk">${wk.map(w=>`<div${w.nu?' class="n-nu"':""}><b>${w.pt}</b><i style="height:${Math.max(3,Math.round(Math.max(0,w.pt)/top*54))}px"></i><small>GW${w.g}</small></div>`).join("")}</div>`:""}${gw?bezitters(van,uit.length,rol):""}</div></div>`;
  }
  const bezitters=(van,n,rol)=>`<h3>${!van.length?"Niemand heeft deze speler":van.length===n?"Iedereen heeft deze speler":`${van.length} van de ${n} ${van.length===1?"heeft":"hebben"} deze speler`}</h3>${van.length?`<ul class="ts-van">${[...van].sort((a,b)=>isIk(b.t.e)-isIk(a.t.e)||b.q.x-a.q.x).map(({t,q})=>{ const r=rol(q); return `<li>${knop("man:"+t.e,`${mini(t.e)}<b>${N(t.e)}</b><span>${r[0].toUpperCase()+r.slice(1)}</span>`)}</li>`; }).join("")}</ul>`:""}`;

  /* De stand van een duel buiten de duelpagina, zoals op Week. kort = alleen "41-38", voor tussen de namen. */
  const tussen=(a,b,gw,kort)=>{ const S=lees(a,b,gw,false), n=x=>String(x).replace("-","−"); return !kort?stand(a,b,gw,false):S&&["bezig","klaar"].includes(S.fase)&&S.opbouw?`${n(S.a.nu)}-${n(S.b.nu)}`:"-"; };
  /* Alleen de cijfers, voor wie ermee wil rekenen. */
  const cijfers=(a,b,gw)=>{ const S=lees(a,b,gw,false); return S&&["bezig","klaar"].includes(S.fase)&&S.opbouw?[S.a.nu,S.b.nu]:null; };
  const live=(a,b,gw,kort=false)=>`<span${kort?' class="nx-tussen"':' class="mp-score nx-score"'} data-nxlive="${a},${b},${gw}"${kort?" data-kort":""}>${tussen(a,b,gw,kort)}</span>`;
  const vul=()=>document.querySelectorAll("[data-nxlive]").forEach(el=>{ const [a,b,gw]=el.dataset.nxlive.split(","), h=tussen(a,b,+gw,"kort" in el.dataset); if(el.innerHTML!==h){ el.classList.toggle("n-komt",!el.innerHTML); el.innerHTML=h; } });

  /* Verversen: alleen zolang er iets van in beeld is, elke minuut als er gespeeld wordt. Elk onderdeel zegt met
     data-nxgw welke gameweek het nodig heeft. Een gespeelde week halen we één keer op. */
  const PAUZE=new Map(), voorbij=gw=>{ const w=D.archief?.gameweeks?.[gw]; return !!w&&!w.voorlopig&&gw<D.gw; };
  function doelen(){
    const m=new Map(), erbij=(gw,terug)=>{ if(gw&&naDeadline(gw)&&!m.has(gw)) m.set(gw,terug); };
    if(document.getElementById("nxteams")&&beeld&&(beeld.uitslag||naDeadline(beeld.gw))) m.set(beeld.gw,!!beeld.uitslag);
    document.querySelectorAll("[data-nxlive]").forEach(el=>erbij(+el.dataset.nxlive.split(",")[2],false));
    document.querySelectorAll("[data-nxgw]").forEach(el=>{ const gw=+el.dataset.nxgw; erbij(gw,voorbij(gw)); });
    return [...m].filter(([gw])=>!LIVE.get(gw)?.klaar).map(([gw,terug])=>({gw,terug,over:Math.max(0,(LIVE.has(gw)?LIVE.get(gw).op+50000:PAUZE.get(gw)||0)-Date.now())})).sort((a,b)=>a.over-b.over);
  }
  async function ververs(){
    clearTimeout(klok); if(bezig||document.hidden) return; const d=doelen()[0]; if(!d) return;
    if(d.over){ klok=setTimeout(ververs,d.over); return; }
    const {gw,terug}=d; let wacht=60000; bezig=haal(terug?gw:0,o.config);
    try{ const x=await bezig; x.op=Date.now(); LIVE.set(x.gw,x); if(!terug) try{ localStorage.awTeams=JSON.stringify(x); }catch{} if(x.gw===gw) FOUT.delete(gw); else FOUT.add(gw); if(!x.actief) wacht=300000; if(x.gw===gw&&x.start) wacht=Math.min(wacht,Math.max(60000,Date.parse(x.start)-Date.now())); }
    catch{ FOUT.add(gw); wacht=120000; }
    if(!LIVE.has(gw)) PAUZE.set(gw,Date.now()+20000);
    bezig=null; teken(); vul(); o.nieuw?.(); const na=doelen(); if(na.some(x=>x.gw!==gw&&!x.over)) return ververs(); if(na.length) klok=setTimeout(ververs,wacht);
  }
  function teken(){
    const el=document.getElementById("nxteams"); if(!el||!beeld) return;
    const f=el.contains(document.activeElement)?document.activeElement.dataset.nx:null, y=scrollY;
    const {a,b,gw,uitslag,extra}=beeld; document.getElementById("nxverschil")?.remove(); el.outerHTML=veld(a,b,gw,uitslag,extra);
    const ps=document.getElementById("nxstand"), st=ps&&stand(a,b,gw,uitslag); if(st&&ps.innerHTML!==st){ ps.classList.toggle("n-komt",!ps.innerHTML); ps.innerHTML=st; }
    const kz=document.getElementById("nxkeuzes"); if(kz) kz.outerHTML=keuzes(a,b,gw,uitslag); if(scrollY!==y) scrollTo({top:y,behavior:"instant"});
    if(f) document.querySelector(`#nxteams [data-nx="${CSS.escape(f)}"]`)?.focus({preventScroll:true}); o.bij();
  }
  document.addEventListener("visibilitychange",()=>{ if(!document.hidden) ververs(); });
  return {hemd,teken1,telNaam,veld,stand,live,cijfers,week,punten,elftal,begonnen:naDeadline,verloop:w=>w.klaar||w.bron.wedstrijden.some(f=>f.st),onbekend:gw=>LIVE.has(gw)||FOUT.has(gw),mislukt:gw=>FOUT.has(gw)&&!LIVE.has(gw),wacht:gw=>wacht(gw,false),keuzes,kaartje,ververs,toon:k=>{ ST.toon=k; teken(); },verschil:()=>{ ST.verschil=!ST.verschil; teken(); }};
}
