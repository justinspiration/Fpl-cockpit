/* Teamsheets bij een duel: twee teams tegenover elkaar op één veld. Eerst de rekenkant (puur, getest in
   tests/test_next_teams.mjs), daarna hoe het eruitziet. Na de deadline komen de teams van arena-live, daarvoor
   uit het archief: iemands nieuwe transfers zijn dan nog geheim. */

const SOORT=["GKP","DEF","MID","FWD"];
export const CHIP={"3xc":"Triple Captain",bboost:"Bench Boost",freehit:"Free Hit",wildcard:"Wildcard"};
/* Wat FPL telt, in de volgorde waarin wij het tonen: [naam bij 1, naam bij meer]. */
const TEL={minutes:["minuut","minuten"],goals_scored:["doelpunt","doelpunten"],assists:["assist","assists"],clean_sheets:["nul gehouden","nul gehouden"],saves:["redding","reddingen"],penalties_saved:["penalty gestopt","penalty's gestopt"],
  defensive_contribution:["verdedigende actie","verdedigende acties"],bonus:["bonuspunt","bonuspunten"],goals_conceded:["tegengoal","tegengoals"],yellow_cards:["gele kaart","gele kaarten"],red_cards:["rode kaart","rode kaarten"],own_goals:["eigen doelpunt","eigen doelpunten"],penalties_missed:["penalty gemist","penalty's gemist"]};
export const telNaam=(k,n)=>{ const t=TEL[k]; return !t?"Overig":k==="clean_sheets"?"Nul gehouden":`${n} ${t[n===1?0:1]}`; };
/* Wat veranderde er net voor de basis van deze manager? was en nu zijn twee standen van dezelfde gameweek.
   {som, l:[{id, n, t, k, d}]}: d is het verschil in punten met de band erbij. Speelminuten zijn geen gebeurtenis. */
export function gebeurtenis(was,nu,e){
  const ploeg=nu.ploegen.find(p=>p.e===e); if(!ploeg||was.gw!==nu.gw) return null;
  const tel=(b,id)=>{ const m={}; for(const [,op] of b.spelers[id]?.op||[]) for(const [k,,p] of op) if(k!=="minutes") m[k]=(m[k]||0)+p; return m; };
  const l=ploeg.p.filter(q=>q[1]>0&&was.spelers[q[0]]&&nu.spelers[q[0]]).flatMap(([id,x])=>{ const a=tel(was,id), b=tel(nu,id), s=nu.spelers[id]; return [...new Set([...Object.keys(a),...Object.keys(b)])].map(k=>({id,n:s.n,t:s.t,k,d:((b[k]||0)-(a[k]||0))*x})).filter(q=>q.d); });
  return l.length?{som:l.reduce((n,q)=>n+q.d,0),l:l.sort((p,q)=>Math.abs(q.d)-Math.abs(p.d))}:null;
}
const NIEUWS={goals_scored:["scoort","Goal afgekeurd"],assists:["Assist van","Assist weg"],clean_sheets:["Clean sheet voor","Clean sheet weg"],bonus:["Bonus voor","Bonus weg"],saves:["Reddingen van","Redding eraf"],penalties_saved:["Penalty gestopt door",""]};
const PECH={goals_conceded:"Tegengoals voor",yellow_cards:"Geel voor",red_cards:"Rood voor",own_goals:"Eigen goal van",penalties_missed:"Penalty gemist door"};
export const nieuwsZin=({k,n,d})=>PECH[k]?`${PECH[k]} ${n}`:!NIEUWS[k]?n:d>0?k==="goals_scored"?`${n} scoort`:`${NIEUWS[k][0]} ${n}`:`${NIEUWS[k][1]}: ${n}`;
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

/* Eén taal voor punten in de hele app: "" = klaar (wit), nu = speelt (geel), st = moet nog (de aftraptijd), nee = speelde niet. */
export const staat=p=>p.st==="straks"?"st":p.st==="nu"?"nu":p.st==="na"&&p.min?"":"nee";
/* Een stuk scherm bijwerken zonder dat focus of scrollstand verspringt. */
export function zetIn(el,h){
  if(!el||el._h===h) return false; const a=el.contains(document.activeElement)&&document.activeElement.dataset?.nx, y=el.scrollTop; el.innerHTML=el._h=h; el.scrollTop=y;
  if(a) el.querySelector(`[data-nx="${CSS.escape(a)}"]`)?.focus({preventScroll:true}); return true;
}

const KLUB={ARS:"Arsenal",AVL:"Aston Villa",BOU:"Bournemouth",BRE:"Brentford",BHA:"Brighton",CHE:"Chelsea",COV:"Coventry",CRY:"Crystal Palace",EVE:"Everton",FUL:"Fulham",HUL:"Hull",IPS:"Ipswich",LEE:"Leeds",LIV:"Liverpool",MCI:"Man City",MUN:"Man United",NEW:"Newcastle",NFO:"Nottingham Forest",SUN:"Sunderland",TOT:"Spurs"};

/* ── Hoe het eruitziet ── */
export function maakTeams(o){
  const {D,esc,knop,N,isIk,shirtKleur,mini}=o, komma=v=>v.toFixed(1).replace(".",","), pt=n=>`${n} ${Math.abs(n)===1?"punt":"punten"}`;
  const LIVE=new Map(), FOUT=new Set(), VORIG=new Map(); let bezig=null, klok=0, teller=0;
  /* Ververs je de pagina, dan staat de laatste stand er meteen weer. Ouder dan tien minuten telt niet meer. */
  try{ const x=JSON.parse(localStorage.awTeams||"null"); if(x&&Date.now()-x.op<6e5&&x.op<=Date.now()&&heel(x)) LIVE.set(x.gw,x); }catch{}
  const dag=(k,lang)=>{ if(!k) return ""; const d=new Date(k), z={timeZone:"Europe/Amsterdam"}, u=d.toLocaleTimeString("nl-NL",{...z,hour:"2-digit",minute:"2-digit"}), v=x=>new Date(x).toLocaleDateString("nl-NL",z);
    return v(d)===v(Date.now())?lang?`vandaag ${u}`:u:`${d.toLocaleDateString("nl-NL",{...z,weekday:lang?"long":"short"}).replace(".","")} ${u}`; };
  /* Eén familie tekens: 20 bij 20, zelfde lijndikte. De bal en de kaarten zijn gevuld, zodat ze ook klein te lezen zijn. */
  const lijn=d=>`<path d="${d}" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"/>`, kaart=c=>`<rect x="5" y="2.500" width="10" height="15" rx="2" fill="${c}"/>`;
  const TEKEN={
    minutes:'<circle cx="10" cy="10" r="7.500" fill="none" stroke="currentColor" stroke-width="1.800"/>'+lijn("M10 5.800V10l2.800 1.800"),
    goals_scored:'<circle cx="10" cy="10" r="8.500" fill="#fff"/><path d="M10 6.300l3.500 2.600-1.300 4.100H7.800L6.500 8.900zM10 1.500l2.500 1.300L10 4.400 7.500 2.800zM18.300 8.300l-.4 3.200-2.200-1.900.7-2.700zM1.700 8.300l.4 3.200 2.200-1.900-.7-2.700zM15.300 16.700l-2.800 1.400.4-2.900 2.600-.8zM4.700 16.700l2.800 1.400-.4-2.900-2.600-.8z" fill="#1b0620"/>',
    assists:'<circle cx="10" cy="10" r="8.500" fill="#1b0620"/>'+`<circle cx="10" cy="10" r="8.200" fill="none" stroke="#fff" stroke-width="1.500"/><path d="M6.700 14L10 5.700 13.300 14M7.900 11.300h4.200" fill="none" stroke="#fff" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round"/>`,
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
  const voorbij=gw=>{ const w=D.archief?.gameweeks?.[gw]; return !!w&&!w.voorlopig&&gw<D.gw; };
  /* Na de deadline tonen we nooit alvast een oud team. Tot het echte er is, staat er een leeg veld. */
  const wacht=(gw,uitslag)=>!uitslag&&naDeadline(gw)&&!LIVE.has(gw)&&!FOUT.has(gw);
  function lees(a,b,gw,uitslag=voorbij(gw)){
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

  const min=n=>String(n).replace("-","−"), wie=e=>isIk(e)?"jij":N(e), Wie=e=>isIk(e)?"Jij":N(e), hem=e=>isIk(e)?"jou":N(e);
  const tegen=(p,f)=>f.h===p.t?`${f.a} thuis`:`${f.h} uit`;
  const aftrap=p=>{ const f=p.fx.find(x=>x.st===0); return f?dag(f.k):""; };
  /* Het puntenvakje. v = de verwachting van vooraf in plaats van de punten. x = hoe vaak hij telt. */
  const punt=(p,{v=false,x=p.x||1}={})=>{ if(v) return `<i class="pv n-xp">${p.xp==null?"-":komma(p.xp*(p.x0||1))}</i>`; const s=staat(p); return `<i class="pv${s?" n-"+s:""}">${s==="st"?aftrap(p)||"Straks":p.st==="geen"?"Vrij":min(p.pt*x)}</i>`; };
  /* Goals, assists en kaarten. Meer dan één? Dan staat het aantal erachter. */
  const merken=p=>{ const d=daden(p); return [d.goal&&["goals_scored",d.goal],d.assist&&["assists",d.assist],d.rood?["red_cards",1]:d.geel&&["yellow_cards",1]].filter(Boolean).map(([k,n])=>`<i class="pm">${teken1(k,"")}${n>1?`<s>${n}</s>`:""}</i>`).join(""); };
  const band=(p,v)=>(v?p.cap:p.band)?`<i class="pc">${(v?p.x0:p.x)===3?"3x":"C"}</i>`:"";
  const wissel=p=>p.erin||p.eruit?`<i class="pw ${p.erin?"n-in":"n-uit"}">${pijl(p.erin)}</i>`:"";
  const zeg=(p,v,x=p.x||1)=>{ const d=daden(p), s=staat(p); return `${p.n}${(v?p.cap:p.band)?", aanvoerder":""}${p.erin?", ingevallen":p.eruit?", eruit gewisseld":""}${!v&&d.goal?`, ${telNaam("goals_scored",d.goal)}`:""}${!v&&d.assist?`, ${telNaam("assists",d.assist)}`:""}${!v&&d.rood?", rode kaart":!v&&d.geel?", gele kaart":""}, ${v?p.xp==null?"verwachting onbekend":`verwacht ${komma(p.xp*(p.x0||1))}`:s==="st"?`moet nog spelen${aftrap(p)?`, ${aftrap(p)}`:""}`:p.st==="geen"?"speelt deze week niet":`${pt(p.pt*x)}, ${s==="nu"?"speelt nu":s?"speelde niet":"klaar"}`}`; };
  /* Eén speler op het veld: shirt, naam en punten. Verandert het getal terwijl je kijkt, dan licht het even op. */
  const speler=(p,{gw,duo="",v=false,vaag=false,nieuw=false})=>{
    const sl=`${duo}:${gw}:${p.id}:${p.x}`, was=VORIG.get(sl), nu=v||staat(p)==="st"?null:p.pt*(p.x||1); if(nu!=null) VORIG.set(sl,nu); const s=v?"":staat(p);
    return knop(`speler:${p.id}|${gw}${duo?"|"+duo:""}`,`<span class="vt-h">${hemd(p.t,"")}${v?"":`<span class="vt-m">${merken(p)}</span>`}${band(p,v)||wissel(p)}</span><span class="vt-k"><b>${esc(p.n)}</b>${punt(p,{v})}</span>${nieuw?'<em class="vt-n">Nieuw</em>':""}`,`vt${s?" n-"+s:""}${p.eruit?" n-weg":""}${vaag?" n-vaag":""}${nu!=null&&was!=null&&was!==nu?" n-net":""}`,`aria-haspopup="dialog" aria-label="${esc(zeg(p,v))}${nieuw?", nieuw":""}"`); };
  const club=(c,r)=>{ const k=shirtKleur(c); return `<span class="vt-c${r?" n-r":""}"><i style="--a:${k.hoofd};--b:${k.acc}"></i>${c}</span>`; };
  const opRij=(xi,f)=>SOORT.map(k=>xi.filter(p=>p.p===k)).map(f);
  /* Eén team op een eigen veld, met de bank eronder. nieuw = wie er deze week bij kwam. */
  const elftal=(w,t,{zelfde,nieuw})=>{ const f=p=>speler(p,{gw:w.gw,vaag:zelfde.has(p.id),nieuw:nieuw.has(p.id)});
    return `<div class="vt-v n-een"><p class="vt-w"><span>${formatie(t.xi)}</span>${t.chip?`<em>${CHIP[t.chip]||esc(t.chip)}</em>`:""}</p>${opRij(t.xi,l=>`<div class="vt-r">${l.map(f).join("")}</div>`).join("")}<div class="vt-r n-res"><span>Bank</span>${t.bank.map(f).join("")}</div></div>`; };

  function kop(S){
    const {a,b,fase}=S, heeft=a.eind!=null&&b.eind!=null, d=heeft?a.eind-b.eind:0, w=d>=0?a:b, dicht=Math.abs(d)<2, nog=a.speelt+a.straks+b.speelt+b.straks;
    const r=v=>Math.round(v);
    if(fase==="klaar"){ const v=a.nu-b.nu; return [v?`${Wie((v>0?a:b).e)} pakte er ${Math.abs(v)} meer`:"Precies gelijk",heeft&&a.verwacht!=null?`Vooraf verwacht: ${r(a.verwacht)} tegen ${r(b.verwacht)}.`:""]; }
    if(!heeft) return [fase==="vooraf"?"De teams":"De teams van deze week",""];
    if(fase==="bezig") return [!nog?"Alles is gespeeld":dicht?"Het kan nog alle kanten op":`${Wie(w.e)} ligt op koers`,nog?`Verwachte eindstand: ${r(a.eind)} tegen ${r(b.eind)}. Samen hebben jullie nog ${nog} ${nog===1?"speler":"spelers"} te gaan.`.replace("jullie",isIk(a.e)||isIk(b.e)?"jullie":"ze"):"Alleen de bonuspunten kunnen nog iets veranderen."];
    return [S.dicht&&fase==="vooraf"?`De teams van GW${S.van}`:dicht?"Nek aan nek":`${Wie(w.e)} ${isIk(w.e)?"bent":"is"} favoriet`,fase==="vooraf"?S.dicht?`${FOUT.has(S.gw)?"De teams van deze week zijn nu niet op te halen.":"FPL heeft de teams van deze week nog niet vrijgegeven."} Dit zijn de teams van GW${S.van}.`:`Dit is het team van GW${S.van}. Nieuwe transfers en aanvoerders zie je pas na de deadline.`:`De teams staan vast. De eerste wedstrijd is ${dag(S.bron.wedstrijden.map(f=>f.k).filter(Boolean).sort()[0],1)}.`];
  }
  function profielen(S,stijl){
    const L=[S.a,S.b].map((t,i)=>({t,q:profiel(D.archief,t.e,S.gw,S.fase==="vooraf"?null:S.rauw[i])})), rij=(k,f)=>{ const [x,y]=L.map(f); return x||y?`<div><small>${k}</small><p>${x||"-"}</p><p>${y||"-"}</p></div>`:""; };
    const cap=({t,q})=>{ if(!t.cap) return ""; const n=q.caps[t.cap.id]||0; return `<b>${esc(t.cap.n)}</b>${n?`Al ${n} van de ${q.weken} weken`:"Voor het eerst"}`; };
    const leeg=S.fase!=="vooraf"&&L.every(({t,q})=>!q.erin?.length&&!t.straf);
    return `<section class="blk"><h3>De keuzes van ${isIk(S.a.e)?`jou en ${N(S.b.e)}`:isIk(S.b.e)?`${N(S.a.e)} en jou`:`${N(S.a.e)} en ${N(S.b.e)}`}</h3><div class="ts-kz"><div class="ts-kk">${L.map(({t})=>`<b style="--c:${stijl[t.e]||"#fff"}">${N(t.e)}</b>`).join("")}</div>${rij(S.fase==="vooraf"?"Vorige aanvoerder":"Aanvoerder",cap)}
      ${S.fase==="vooraf"||leeg?"":rij("Nieuw in het team",({t,q})=>q.erin?.length?`<b>${q.erin.length>4?`${q.erin.length} spelers`:q.erin.map(id=>esc(S.bron.spelers[id]?.n||"")).join(", ")}</b>${q.eruit.length&&q.eruit.length<5?`Voor ${q.eruit.map(esc).join(", ")}`:""}${t.straf?` (kostte ${pt(t.straf)})`:""}`:"<b>Niemand</b>")}
      ${S.fase==="klaar"?"":rij("Chips over",({q})=>q.over.length?q.over.map(c=>CHIP[c]).join(", "):"Geen")}</div></section>`;
  }
    /* Zodra de echte teams er zijn: wie levert er iets op dat de ander niet heeft? */
  function verschilBlok(S,stijl,oud=""){
    if(!S||S.fase==="vooraf") return oud;
    const v=verschillen(S.a,S.b), n=v.a.length+v.b.length; if(!n) return `<section class="blk"><h3>Precies hetzelfde team</h3><p>Jullie basis en aanvoerder zijn gelijk.</p></section>`.replace("Jullie",isIk(S.a.e)||isIk(S.b.e)?"Jullie":"Hun");
    const tegen=p=>{ const f=p.fx.find(q=>q.st===0); return f?`${f.h} - ${f.a}`:""; };
    const wat=p=>p.deels?p.x===3?"Triple Captain":p.band?"Als aanvoerder":"Telt zwaarder":p.st==="nu"?"Speelt nu":p.st==="straks"?tegen(p)||"Moet nog":p.st==="geen"?"Vrij":!p.min?"Speelde niet":S.fase==="klaar"?`${p.min} minuten`:"Klaar";
    const kol=(t,l)=>`<ul style="--c:${stijl[t.e]||"#fff"}"><li>${N(t.e)}</li>${l.slice(0,7).map(p=>`<li><button type="button" data-nx="speler:${p.id}|${S.gw}|${S.a.e},${S.b.e}"><span>${esc(p.n)}<small>${wat(p)}</small></span>${punt(p,{x:p.netto})}</button></li>`).join("")}${l.length>7?`<li class="r0">en nog ${l.length-7}</li>`:""}</ul>`;
    const aan=e=>isIk(e)?"jou":N(e), begon=S.fase!=="aftrap";
    return `<section class="blk ts-vs"><h3>${n===1?"1 speler maakt":`${n} spelers maken`} het verschil</h3><p>${begon?`De rest telt voor ${isIk(S.a.e)||isIk(S.b.e)?"jullie allebei":"allebei"} even zwaar. ${S.fase==="klaar"?"Deze spelers leverden":"Tot nu toe leverden deze spelers"} ${aan(S.a.e)} ${pt(v.pa)} op en ${aan(S.b.e)} ${v.pb}.${S.a.straf||S.b.straf?" Strafpunten voor transfers zitten hier niet in.":""}`:`De rest telt voor ${isIk(S.a.e)||isIk(S.b.e)?"jullie allebei":"allebei"} even zwaar.`}</p><div class="xi">${kol(S.a,v.a)}${kol(S.b,v.b)}</div></section>`;
  }
  /* De stand voor op de poster. Leeg zolang er niets gespeeld is of de punten er nog niet zijn. */
  function stand(a,b,gw,uitslag){
    const S=lees(a,b,gw,uitslag); if(!S||!["bezig","klaar"].includes(S.fase)||!S.opbouw) return "";
    const x=S.a.nu, y=S.b.nu, g=n=>String(n).replace("-","−");
    return `<span class="sr">Stand: ${N(a)} ${g(x)}, ${N(b)} ${g(y)}</span><b class="${x<y?"ver":""}" aria-hidden="true">${g(x)}</b><i></i><b class="${y<x?"ver":""}" aria-hidden="true">${g(y)}</b>`;
  }
  /* Eén gameweek met alle teams. Rekent alleen opnieuw als er nieuwe cijfers zijn. */
  const WEEK=new Map();
  function week(gw){
    const live=LIVE.get(gw), oud=WEEK.get(gw); if(oud&&oud.live===live) return oud.w;
    const w=weekUit(live,D.archief,gw); if(w) w.teams=w.rauw.map(p=>reken(p,w.bron,null)); WEEK.set(gw,{live,w}); return w;
  }
  /* Wat een speler in die gameweek heeft, ook als niemand hem heeft. null = nog niet bekend. */
  const punten=(gw,id)=>{ const w=week(gw); return w?w.pt[id]??w.bron.spelers[id]?.pt??(w.opbouw?0:null):null; };

  /* Het blad van één speler. Met duo ("a,b") erbij zie je eerst wat hij in dat duel doet. */
  function kaartje(id,gw,duo){
    gw=+gw; const [ea,eb]=(duo||"").split(","), S=eb?lees(ea,eb,gw):null, W=week(gw), bron=S?.bron||W?.bron; if(!bron) return "";
    const vooraf=S?.fase==="vooraf", in2=S?[S.a,S.b].map(t=>({t,q:t.lijst.find(x=>x.id===+id)})):[], heel=vooraf||!W?[]:W.teams.map(t=>({t,q:t.lijst.find(x=>x.id===+id)})), raw=bron.spelers[id];
    const p=in2.find(x=>x.q)?.q||heel.find(x=>x.q)?.q||raw&&reken({e:"",straf:0,p:[[+id,1,0,0]]},bron,null).lijst[0]; if(!p) return "";
    const s=vooraf?"":staat(p), begon=!vooraf&&s!=="st"&&p.st!=="geen", nu=p.fx.find(f=>f.st===1), opbouw=S?S.opbouw:W.opbouw, k=shirtKleur(p.t), foto=o.spelerFoto?.(+id);
    const prijs=D.db?.find(q=>q.id===+id)?.c, kans=o.speelkans?.(+id);
    const status=vooraf?"Nog niet begonnen":s==="nu"?nu?`Speelt nu, ${nu.min||0}e minuut`:"Tussen twee wedstrijden":s==="st"?`Speelt ${dag(p.fx[0]?.k,1)||"later"}`:p.st==="geen"?"Vrij deze week":s?"Speelde niet":"Klaar";
    const rol=q=>!q?"Heeft hem niet":q.erin?"Ingevallen":q.eruit?"Eruit gewisseld":q.bank&&!q.x?"Op de bank":q.band&&!q.cap?"Neemt de band over":q.cap&&!q.band?"Aanvoerder, speelde niet":q.cap?q.x===3?"Triple Captain":"Aanvoerder":"In de basis";
    /* 1. Wat doet hij in dit duel? */
    const net=in2.length?((in2[0].q?.x||0)-(in2[1].q?.x||0))*p.pt:0, voor=net>0?in2[0]:in2[1], samen=in2.length&&in2.every(x=>x.q?.x)&&in2[0].q.x===in2[1].q.x;
    const duel=in2.length?`<section class="bl-d">${in2.map(({t,q})=>`<div>${mini(t.e)}<p><b>${Wie(t.e)}</b><small>${rol(q)}</small></p>${q&&begon?`<strong class="${q.x?"":"n-uit"}">${min(p.pt*q.x)}</strong>`:""}</div>`).join("")}${begon&&(net||samen)?`<p class="bl-n">${samen?`Telt voor ${in2.some(x=>isIk(x.t.e))?"jullie allebei":"allebei"} even zwaar.`:`${Wie(voor.t.e)} pakt hier ${pt(Math.abs(net))} voordeel.`}</p>`:""}</section>`:"";
    /* 2. Waar kwamen de punten vandaan? */
    const x=in2.find(z=>isIk(z.t.e))?.q?.x||0, vm=f=>f.st===2?"Afgelopen":f.st===1?`${f.min||0}'`:dag(f.k,1);
    const blok=f=>{ const op=(p.op||[]).find(q=>q[0]===f.id), vb=(p.vb||[]).find(q=>q[0]===f.id);
      return `<section class="bl-w"><header>${club(f.h)}<strong>${f.st?`${f.sh??0}-${f.sa??0}`:"-"}</strong>${club(f.a,1)}<small class="${f.st===1?"n-nu":""}">${vm(f)}</small></header>${op?`<ul>${opVolgorde(op[1]).map(([k,n,q])=>`<li>${teken1(k,"")}<span>${telNaam(k,n)}</span><b class="${q<0?"n-min":""}">${q>0?"+":""}${min(q)}</b></li>`).join("")}${vb?`<li class="n-vb">${teken1("bonus","")}<span>Nu op weg naar ${vb[1]===1?"1 bonuspunt":`${vb[1]} bonuspunten`}<small>Telt pas als FPL de bonus toekent.</small></span></li>`:""}</ul>`:f.st?`<p>${f.st===1?"Nog niet in actie gekomen.":"Kwam niet in actie."}</p>`:""}</section>`; };
    const wed=S?.fase==="klaar"&&!opbouw||!S&&!opbouw?`<p class="bl-u">${FOUT.has(gw)?"De opbouw van de punten is nu niet op te halen.":"De opbouw van de punten wordt opgehaald."}</p>`:p.fx.length?p.fx.map(blok).join(""):`<p class="bl-u">${vooraf?"De wedstrijd van deze week is nog niet bekend.":"Speelt deze gameweek niet."}</p>`;
    /* 3. Hoe doet hij het de laatste weken? */
    const wk=[...laatsteWeken(D.archief,p.id,gw,begon?5:6),...(begon?[{g:gw,pt:p.pt,nu:1}]:[])], top=Math.max(6,...wk.map(w=>w.pt));
    const vorm=wk.length>1&&wk.some(w=>w.pt>0)?`<section class="bl-v"><h3>Laatste weken</h3><ol>${wk.map(w=>`<li class="${w.nu?s==="nu"?"n-nu":"n-hier":""}"><i style="height:${Math.max(4,Math.round(Math.max(0,w.pt)/top*100))}%"><b>${min(w.pt)}</b></i><small>GW${w.g}</small></li>`).join("")}</ol></section>`:"";
    /* 4. Wie in de league heeft hem? */
    const van=heel.filter(z=>z.q), G=[["Aanvoerder",van.filter(z=>z.q.x>1)],["Basis",van.filter(z=>z.q.x===1)],["Bank",van.filter(z=>!z.q.x)]].filter(g=>g[1].length);
    const bezit=heel.length?`<section class="bl-b"><h3>${!van.length?"Niemand in de league heeft hem":van.length===heel.length?"Iedereen heeft hem":van.length===1?"1 manager heeft hem":`${van.length} van de ${heel.length} hebben hem`}</h3>${G.map(([t,l])=>`<div><small>${t}</small><p>${l.sort((q,r)=>isIk(r.t.e)-isIk(q.t.e)).map(({t:m})=>knop("man:"+m.e,`${mini(m.e)}${N(m.e)}`,isIk(m.e)?"n-ik":"",`aria-haspopup="dialog" aria-label="Bekijk het team van ${N(m.e)}"`)).join("")}</p></div>`).join("")}</section>`:"";
    return `<div class="vel bl" style="--k:${k.hoofd}"><header><div class="bl-s">${hemd(p.t,"")}${foto?`<img src="${foto}" alt="" draggable="false" onload="this.parentNode.classList.add('n-f')" onerror="this.remove()">`:""}</div><div class="bl-t"><h2>${esc(p.n)}</h2><p>${{GKP:"Keeper",DEF:"Verdediger",MID:"Middenvelder",FWD:"Aanvaller"}[p.p]||""}, ${KLUB[p.t]||p.t}${prijs?`, £${komma(prijs)}m`:""}</p></div><div class="bl-p">${begon?`<strong>${min(p.pt)}</strong><small>${Math.abs(p.pt)===1?"punt":"punten"}</small>`:p.xp!=null?`<strong>${komma(p.xp)}</strong><small>verwacht</small>`:""}</div><div class="bl-a"><i class="pv${s?" n-"+s:""}"></i><span>${status}</span>${begon&&p.xp!=null?`<em>${komma(p.xp)} verwacht</em>`:""}</div>${knop("vel-dicht",o.kruis,"x",'aria-label="Sluiten"')}</header>
      <div class="knoppen">${kans?`<p class="bl-k">${kans}</p>`:""}${duel}${wed}${vorm}${bezit}</div></div>`;
  }

  /* De stand van een duel buiten de duelpagina, zoals op Week. kort = alleen "41-38", voor tussen de namen. */
  const tussen=(a,b,gw,kort)=>{ const S=lees(a,b,gw), n=x=>String(x).replace("-","−"); return !kort?stand(a,b,gw,false):S&&["bezig","klaar"].includes(S.fase)&&S.opbouw?`${n(S.a.nu)}-${n(S.b.nu)}`:"-"; };
  /* Alleen de cijfers, voor wie ermee wil rekenen. */
  const cijfers=(a,b,gw)=>{ const S=lees(a,b,gw); return S&&["bezig","klaar"].includes(S.fase)&&S.opbouw?[S.a.nu,S.b.nu]:null; };
  const live=(a,b,gw,kort=false)=>`<span${kort?' class="nx-tussen"':' class="mp-score nx-score"'} data-nxlive="${a},${b},${gw}"${kort?" data-kort":""}>${tussen(a,b,gw,kort)}</span>`;
  const vul=()=>document.querySelectorAll("[data-nxlive]").forEach(el=>{ const [a,b,gw]=el.dataset.nxlive.split(","), h=tussen(a,b,+gw,"kort" in el.dataset); if(el.innerHTML!==h){ el.classList.toggle("n-komt",!el.innerHTML); el.innerHTML=h; } });

  /* Verversen: alleen zolang er iets van in beeld is, elke minuut als er gespeeld wordt. Elk onderdeel zegt met
     data-nxgw welke gameweek het nodig heeft. Een gespeelde week halen we één keer op. */
  const PAUZE=new Map();
  function doelen(){
    const m=new Map(), erbij=(gw,terug)=>{ if(gw&&naDeadline(gw)&&!m.has(gw)) m.set(gw,terug); };
    document.querySelectorAll("[data-nxlive]").forEach(el=>erbij(+el.dataset.nxlive.split(",")[2],false));
    document.querySelectorAll("[data-nxgw]").forEach(el=>{ const gw=+el.dataset.nxgw; erbij(gw,voorbij(gw)); });
    return [...m].filter(([gw])=>!LIVE.get(gw)?.klaar).map(([gw,terug])=>({gw,terug,over:Math.max(0,(LIVE.has(gw)?LIVE.get(gw).op+50000:PAUZE.get(gw)||0)-Date.now())})).sort((a,b)=>a.over-b.over);
  }
  async function ververs(){
    clearTimeout(klok); if(bezig||document.hidden) return; const d=doelen()[0]; if(!d) return;
    if(d.over){ klok=setTimeout(ververs,d.over); return; }
    const {gw,terug}=d; let wacht=60000; bezig=haal(terug?gw:0,o.config);
    try{ const x=await bezig; x.op=Date.now(); const was=LIVE.get(x.gw); LIVE.set(x.gw,x); if(!terug) try{ localStorage.awTeams=JSON.stringify(x); }catch{} if(was?.vers&&x.op-was.op<3e5) o.gebeurd?.(was,x); x.vers=true; if(x.gw===gw) FOUT.delete(gw); else FOUT.add(gw); if(!x.actief) wacht=300000; if(x.gw===gw&&x.start) wacht=Math.min(wacht,Math.max(60000,Date.parse(x.start)-Date.now())); }
    catch{ FOUT.add(gw); wacht=120000; }
    if(!LIVE.has(gw)) PAUZE.set(gw,Date.now()+20000);
    bezig=null; vul(); o.nieuw?.(); const na=doelen(); if(na.some(x=>x.gw!==gw&&!x.over)) return ververs(); if(na.length) klok=setTimeout(ververs,wacht);
  }
  document.addEventListener("visibilitychange",()=>{ if(!document.hidden) ververs(); });
  const actief=gw=>!!week(gw)?.bron.wedstrijden.some(f=>f.st===1);
  return {hemd,teken1,telNaam,punt,merken,band,wissel,zeg,speler,club,opRij,elftal,lees,kop,dag,profielen,verschilBlok,actief,live,cijfers,week,punten,begonnen:naDeadline,verloop:w=>w.klaar||w.bron.wedstrijden.some(f=>f.st),onbekend:gw=>LIVE.has(gw)||FOUT.has(gw),mislukt:gw=>FOUT.has(gw)&&!LIVE.has(gw),wacht:gw=>wacht(gw,voorbij(gw)),kaartje,ververs};
}
