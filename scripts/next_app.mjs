/* De awards-app (alleen awards.html): Week, Prijzen, Live, Analyse, Arena en Seizoen, plus de Gameweek Wrapped.
   Cijfers komen uit next_regels.mjs (als o.regels); hier staat alleen hoe ze eruitzien en wat een tik doet.
   Bestaande onderdelen (Arena-stand, Leaguepoll, race, vorm, trofeeën) komen als `delen` binnen. */

export const SUBS={live:[["nu","Nu"],["lijn","Tijdlijn"],["stand","Stand"]],analyse:[["teams","Teams"],["vergelijk","Vergelijk"],["transfers","Transfers"]],arena:[["ronde","Ronde"],["stand","Stand"],["beker","Beker"]],
  seizoen:[["stand","Stand"],["race","Race"],["vorm","Vorm"],["records","Records"],["kast","Trofeeën"]]};
const BLADEN=[["week","Week",'<rect class="v" x="3.5" y="5" width="17" height="15.5" rx="3.5"/><path d="M3.5 10h17M8 2.800v4M16 2.800v4"/><path d="M8.200 14.800h.01M12 14.800h.01M15.800 14.800h.01" stroke-width="2.600"/>'],["prijzen","Prijzen",'<path class="v" d="M7.200 3.500h9.600v6.300a4.800 4.800 0 0 1-9.600 0z"/><path d="M7.200 5.500H3.800c0 3.300 1.200 5.200 3.900 5.700M16.800 5.500h3.400c0 3.300-1.200 5.200-3.900 5.700M12 14.600v3.200M8 20.700c0-1.800 1.400-2.900 4-2.900s4 1.100 4 2.900z"/>'],
  ["live","Live",'<rect class="v" x="2.800" y="4.800" width="18.400" height="14.400" rx="2.600"/><path d="M12 4.800v14.400M2.800 9.200h2.900v5.600H2.800M21.200 9.200h-2.900v5.600h2.900"/><circle cx="12" cy="12" r="2.900"/>'],
  ["analyse","Analyse",'<circle class="v" cx="10.600" cy="10.600" r="7.300"/><path d="M16 16l4.700 4.700M7.300 12.200l2.300-2.700 2.100 1.700 2.400-3.200"/>'],
  ["arena","Arena",'<path class="v" d="M12 2.800v18.400c-4.600-1.700-7.800-5-7.800-9.700V6.700c2.900-.5 5.400-1.700 7.800-3.900z" stroke="none"/><path d="M12 2.800c2.400 2.200 4.900 3.400 7.800 3.900v4.800c0 4.700-3.200 8-7.800 9.700-4.600-1.700-7.800-5-7.800-9.700V6.700c2.900-.5 5.400-1.700 7.800-3.900zM12 2.800v18.400"/>'],["seizoen","Seizoen",'<rect class="v" x="3" y="12" width="3.600" height="8.700" rx="1.300"/><rect class="v" x="10.200" y="3.500" width="3.600" height="17.200" rx="1.300"/><rect class="v" x="17.400" y="8.500" width="3.600" height="12.200" rx="1.300"/>']];

/* Adres in de balk naar scherm. Oude links (overzicht, Uitblinkers, …) blijven werken. */
export function leesAdres(hash){
  const m=/awblad=([^&]+)/.exec(hash||""); let [blad,sub]=(m?decodeURIComponent(m[1]):"week").split("/");
  /* Oude links, ook die in meldingen die al verstuurd zijn. */
  if(blad==="arena"&&["live","duel","voorspel"].includes(sub)) [blad,sub]={live:["live","lijn"],duel:["live","nu"],voorspel:["arena","ronde"]}[sub];
  if(["Uitblinkers","Keuzes","Pech en profiel"].includes(blad)) blad="prijzen";
  else if(!BLADEN.some(([k])=>k===blad)) blad="week";
  return {blad,sub:SUBS[blad]?.some(([k])=>k===sub)?sub:null};
}
export const lijstje=l=>l.length<2?l.join(""):l.slice(0,-1).join(", ")+" en "+l.at(-1);
/* Verdeling van n spelers over de breedte van het veld, in procenten. */
export const plaatsen=n=>({1:[50],2:[34,66],3:[20,50,80],4:[14,38,62,86],5:[12,31,50,69,88]}[n]||[]);
/* Stenen van de muur: per speler zijn punten, beste onderaan. Samen nooit meer dan de score. */
export function stenen(linie,totaal){
  return linie.filter(p=>p.pt>0).sort((a,b)=>b.pt-a.pt).flatMap((p,i)=>Array(p.pt).fill("abcd"[i%4])).slice(0,Math.max(0,totaal));
}

const svg=(d,k="")=>`<svg viewBox="0 0 24 24" ${k?`class="${k}" `:""}aria-hidden="true"><path d="${d}"/></svg>`;
const KRUIS="M6 6l12 12M18 6L6 18", OMLAAG="M6 9l6 6 6-6", LINKS="M15 5l-7 7 7 7", RECHTS="M9 5l7 7-7 7", VINK="M5 13l4 4L19 7", DEEL="M12 15V3.500M8 7.200l4-4 4 4M7.500 11H7a2.500 2.500 0 0 0-2.500 2.500v5A2.500 2.500 0 0 0 7 21h10a2.500 2.500 0 0 0 2.500-2.500v-5A2.500 2.500 0 0 0 17 11h-.5", RANG="M4 20V12M10 20V4M16 20v-6M22 20H2", BEL="M12 3a6 6 0 0 0-6 6c0 4.200-1.100 5.900-2.100 7.100-.5.6-.1 1.400.7 1.400h14.800c.8 0 1.200-.8.7-1.400C19.100 14.900 18 13.200 18 9a6 6 0 0 0-6-6zM9.800 20.500c.6.6 1.300.9 2.200.9s1.600-.3 2.200-.9";
/* De tweede kleur van een club, voor als twee supporters van dezelfde kleur tegenover elkaar staan. */
const DUELTWEE={mun:"#7d1022",liv:"#0b7a6a",ars:"#8a1a16",che:"#1f3f9c",tot:"#4a5a8c",mci:"#24508f"};
const DUELKLEUR={mun:"#e03a4e",liv:"#e8552f",ars:"#f0574b",che:"#5b8cff",tot:"#e9e4f2",mci:"#6cc4f0"};

export function maakApp(o){
  const {D,AWMAN,esc}=o, {paarsleutel,voorspelScore}=o.regels, R=o.regels.maakRegels(D), A=D.arena||{};
  const rustig=matchMedia("(prefers-reduced-motion:reduce)");
  const ST={stand:"week",wk:null,kap:0,naarTeam:null,gezien:new Set()};
  const N=e=>esc(AWMAN[e]?.[0]||A.namen?.[e]||R.van(R.alle.at(-1),e)?.team||"Onbekend");
  const ik=()=>o.ik()||null, isIk=e=>e!=null&&String(e)===ik();
  /* Jij staat vooraan in een rijtje namen. */
  const orden=l=>[...l].sort((a,b)=>isIk(b)-isIk(a));
  const namen=(l,max=3)=>l.length>max?`${l.length} managers`:lijstje(l.map(N));
  const foto=(s,e,k="",stijl="",alt="")=>`<img src="img/${s}/${e}${s==="vs"?k:""}.webp" alt="${alt}"${k&&s!=="vs"?` class="${k}"`:""}${stijl?` style="${stijl}"`:""} decoding="sync" draggable="false">`;
  const mini=e=>`<img src="img/mini/${e}.webp" alt="" decoding="sync" draggable="false">`;
  const pt=n=>`${n} ${Math.abs(n)===1?"punt":"punten"}`, plus=v=>v>0?"+"+v:String(v), keer=n=>`${n} keer`;
  const komma=v=>v.toFixed(1).replace(".",","), pond=v=>`£${String(v).replace(".",",")}m`;
  const tijd=()=>D.deadline_utc?new Date(D.deadline_utc).toLocaleString("nl-NL",{weekday:"long",hour:"2-digit",minute:"2-digit",timeZone:"Europe/Amsterdam"}).replace(/ om /," "):"";
  const rest=()=>o.vsAftel(D.deadline_utc,Date.now());
  const knop=(actie,inh,k="",extra="")=>`<button type="button" class="${k}" data-nx="${actie}" ${extra}>${inh}</button>`;
  /* Een naam in een lijst waarop je kunt tikken. De knop bedekt de hele rij (zie .man in next.css). */
  const man=e=>knop("man:"+e,N(e),"man",'aria-haspopup="dialog"');
  const hoe=(t,...p)=>`<details class="uitk"><summary>${t}${svg(OMLAAG)}</summary><div>${p.map(x=>`<p>${x}</p>`).join("")}</div></details>`;
  const lees=k=>{ try{ return JSON.parse(localStorage.getItem(k)||"{}")||{}; }catch{ return {}; } };
  const bewaar=(k,v)=>{ try{ localStorage.setItem(k,JSON.stringify(v)); }catch{} };
  const eindig=g=>R.gws.includes(g);

  /* ── Beeldmerken ── */
  let teller=0;
  const shirt=(naam,groot,club)=>{ const {hoofd,acc,tekst}=o.shirtKleur(club), streep=club==="NEW", t=streep?"#fff":tekst, id="nxs"+(++teller), n=esc(naam).toUpperCase();
    return `<svg class="shirt" viewBox="0 0 200 190" aria-hidden="true"><defs><clipPath id="${id}"><path d="M62 8Q100 30 138 8L176 24 198 78 164 94 158 80V186H42V80L36 94 2 78 24 24Z"/></clipPath></defs><g clip-path="url(#${id})"><rect width="200" height="190" fill="${streep?"#241f20":hoofd}"/>${streep?'<path d="M20 0h18v190H20zM58 0h18v190H58zM124 0h18v190h-18zM162 0h18v190h-18z" fill="#f4f1ee"/><rect x="50" y="36" width="100" height="112" fill="#241f20"/>':""}<path d="M62 8Q100 30 138 8" fill="none" stroke="${streep?"#fff":acc}" stroke-width="7"/></g><text x="100" y="60" text-anchor="middle" fill="${t}" font-family="Barlow Condensed" font-weight="700" font-size="${naam.length>12?15:naam.length>7?20:25}">${n}</text><text x="100" y="138" text-anchor="middle" fill="${t}" font-family="Barlow Condensed" font-weight="700" font-size="${String(groot).length>2?74:86}">${groot}</text></svg>`; };
  const muur=(lijst,rijen,anim)=>{ let h="",i=0; for(let r=0;r<rijen;r++){ h+="<div>"; for(let s=0;s<(r%2?5:4);s++){ const a=lijst[i]; h+=`<u class="${a?"n-"+a:""}${a&&anim?" valt":""}"${a&&anim?` style="--d:${(.15+i*.045).toFixed(2)}s"`:""}></u>`; i++; } h+="</div>"; } return h; };
  const hemden=n=>Array.from({length:15},(_,i)=>`<svg viewBox="0 0 20 19" class="${i<n?"n-v":""}" style="--i:${i}" aria-hidden="true"><path d="M6 1q4 2.4 8 0l4 1.6 2 5.4-3.4 1.6L16 8v10.500H4V8l-.6 1.600L0 8l2-5.400Z"/></svg>`).join("");
  const veld=(xi,{ys,naam,anim})=>{ const per=k=>xi.filter(p=>p.p===k), max=Math.max(...xi.map(p=>p.pt)); let i=0;
    return ["GKP","DEF","MID","FWD"].map((k,r)=>{ const l=per(k), xs=plaatsen(l.length); return l.map((p,j)=>`<div class="mag${anim?(naam?" druk":" zak"):""}" style="left:${xs[j]}%;top:${ys[r]}%;--d:${(.15+i++*.1).toFixed(2)}s"><b class="${naam&&p.pt===max?"n-t":""}">${p.pt}</b>${naam?esc(p.n):""}</div>`).join(""); }).join(""); };
  /* Eén, twee of drie figuren in een kaart; bij meer mensen hun gezichten. */
  const figuren=(l,soort,hoog=66)=>{ l=orden(l); if(l.length>2) return `<div class="minis">${l.slice(0,9).map(mini).join("")}</div>`;
    return l.map((e,i)=>foto(soort,e,"",`height:${l.length>1?hoog*.76:hoog}cqh;left:${l.length>1?[31,69][i]:50}%`)).join(""); };
  const voet=(b,s="")=>`<div class="voet"><b>${b}</b>${s?`<span>${s}</span>`:""}</div>`;
  const aanv=e=>{ const m=R.van(ST.g,e), c=m?.picks.find(p=>p.cap); return c||null; };
  const somNaam=l=>l.length>2?`${l.length} spelers`:l.map(esc).join(", ");
  const rugletters=(t,g)=>`<i style="font-size:min(18cqw,${Math.round(118/Math.max(5,t.length))}cqw)">${esc(t).toUpperCase()}</i><em>${g}</em>`;

  /* ── Prijzen ── */
  const kaptein=(g,P)=>{ const b=P.bandfout, w=orden(b.win), n=b.rij.length, seizoen=ST.kap===1;
    const sw=`<div class="sw">${[["Week",0],["Seizoen",1]].map(([t,k])=>knop("kap:"+k,t,"",`aria-pressed="${ST.kap===k}"`)).join("")}</div>`;
    const drie=l=>{ const x=l.slice(0,3); return x.length===1?foto("cap",x[0],"m een","",N(x[0])):x.length===2?foto("cap",x[0],"n-l","",N(x[0]))+foto("cap",x[1],"n-r","",N(x[1])):foto("cap",x[1],"n-l","",N(x[1]))+foto("cap",x[2],"n-r","",N(x[2]))+foto("cap",x[0],"m","",N(x[0])); };
    let h, duo;
    if(seizoen){ const s=R.kapiteinSeizoen(), l=orden(s.win), v=s.rij[0]?.v||0, twee=s.rij.filter(r=>r.v<v), t2=twee.filter(r=>r.v===twee[0]?.v).map(r=>r.e); duo=l.length===2;
      h=`<div class="rug">${rugletters("Seizoen",v)}</div>${drie(l)}${voet(l.length>3?`${l.length} managers op kop`:lijstje(l.map(N)),`${l.length>1?`Allemaal ${v} keer`:`${v} keer`} de beste speler van het elftal als aanvoerder gekozen.${t2.length&&t2.length<4?` ${lijstje(t2.map(N))} ${t2.length>1?"volgen":"volgt"} met ${twee[0].v}.`:""}`)}`; }
    else if(w.length){ const caps=[...new Map(w.map(e=>[aanv(e)?.id,aanv(e)])).values()].filter(Boolean), alle=new Set(b.rij.map(r=>aanv(r.e)?.id)), een=caps.length===1; duo=w.length===2;
      h=`<div class="rug">${een?rugletters(caps[0].n,caps[0].pt):rugletters("Raak",w.length)}</div>${drie(w)}${voet(w.length===n?`Alle ${n} goed`:w.length>3?`${w.length} keer raak`:lijstje(w.map(N)),
        w.length===n?`${een?`Iedereen koos ${esc(caps[0].n)}, en die was bij iedereen de beste.`:"Iedereen koos de beste speler van het eigen elftal."}`:
        alle.size===1?`Iedereen koos ${esc(caps[0].n)}. ${w.length>3?`Bij ${lijstje(w.map(N))}`:`Alleen bij ${["","deze ene manager","deze twee","deze drie"][w.length]}`} was dat ook echt de beste van het elftal.`:
        `${w.length>3?lijstje(w.map(N))+". ":""}Met ${lijstje(caps.map(c=>esc(c.n)))} als aanvoerder. Beter kon niet.`)}`; }
    else { const l=orden(b.rij.filter(r=>r.v===b.rij[0]?.v).map(r=>r.e)); duo=l.length===2;
      h=`<div class="rug">${rugletters("Niemand",0)}</div><div class="dof">${l.length<4?drie(l):""}</div>${voet("Niemand zat goed",l.length?`${l.length>3?`${l.length} managers kwamen`:lijstje(l.map(N))+(l.length>1?" kwamen":" kwam")} het dichtst in de buurt, met ${pt(b.rij[0].v)} gemist.`:"")}`; }
    return {duo,h:`<h3>Perfecte kapitein</h3>${h}${sw}`}; };
  const kaart=(k,cls,h,zicht)=>{ const id=ST.g+k+cls.split(" ")[0]+(cls.includes(" re")?"re":""), al=ST.gezien.has(id);
    return `<div class="k ${cls}${al?" zien":""}" data-nx="rang:${k}" data-zien="${id}" role="button" tabindex="0"${zicht?` aria-label="${zicht}"`:""}>${h}</div>`; };
  const paar=(l,r)=>l&&r?l("li")+r("re"):l?l("heel"):r?r("heel re"):"";
  const groep=(titel,h)=>h?`<section class="groep"><h3 class="kop2">${titel}</h3><div class="ras">${h}</div></section>`:"";

  function prijzen(g){
    const P=R.prijzen(g), E=R.es(g), n=E.length, rij=(k,e)=>P[k].rij.find(r=>r.e===e), M=e=>R.van(g,e); ST.g=g;
    const trap=(r)=>{ const v=Math.abs(r.v); return `<div class="n-tr"><i>${r.van}</i><i>${v===2?(r.van+r.naar)/2:""}</i><i>${r.naar}</i></div>`; };
    const klim=(l,naam,soort)=>l.length?c=>{ const r=rij("klim",orden(l)[0]); return kaart("klim",`klim fig ${c}`,`<h3>${naam}</h3>${trap(r)}${figuren(l,soort)}${voet(`${namen(l,2)}, ${plus(r.v)}`,l.length===1?`Van plek ${r.van} naar plek ${r.naar} in de stand.`:l.length>2?lijstje(orden(l).map(N))+".":`Allebei ${pt(Math.abs(r.v)).replace(/punten?/,Math.abs(r.v)===1?"plek":"plekken")} ${r.v>0?"omhoog":"omlaag"}.`)}`); }:null;
    const kp=kaptein(g,P), mis=P.bandfout.ver, misR=mis.map(e=>rij("bandfout",e)), best=new Set(misR.map(r=>r.x?.speler?.n));
    const flop=mis.length&&misR[0].v>0?knop("rang:bandfout",`${orden(mis).slice(0,3).map(mini).join("")}<p>Verste mis: ${namen(mis)}<small>${best.size===1&&[...best][0]?`Met ${esc([...best][0])} ${mis.length>1?"hadden ze":"was dat"} ${pt(misR[0].v)} meer${mis.length>1?" gehad":" geweest"}.`:`${pt(misR[0].v)} laten liggen.`}</small></p>`,"flop"):"";
    const cw=orden(P.coach.win), c0=cw[0]&&rij("coach",cw[0]);
    const coach=c0?kaart("coach","coach bo",`<h3>Perfecte opstelling</h3><div class="veld">${veld(c0.xi,{ys:[89,64,38,13]})}</div>${foto("juich",cw[0])}${voet(c0.v===0?`${namen(cw,2)}, foutloos`:`${namen(cw,2)}, dichtbij`,c0.v===0?(cw.length>2?lijstje(cw.map(N))+". Geen":"Geen")+" enkele wissel met de bank had meer punten opgeleverd.":`Niemand was foutloos. Hier bleven maar ${pt(c0.v)} liggen.`)}`):"";
    const bw=orden(P.bank.ver), b0=bw[0]&&rij("bank",bw[0]), reserve=b0?M(bw[0]).picks.filter(p=>!p.basis).sort((x,y)=>y.pt-x.pt):[];
    const bank=b0&&b0.v>0?kaart("bank","n-bank"+(coach?" on2":""),`<h3>Bankdrama</h3><div class="dak"></div><ol>${reserve.map((p,i)=>`<li class="${i?"":"hoog"}"><strong>${p.pt}</strong>${esc(p.n)}</li>`).join("")}</ol>${foto("verlies",bw[0])}${voet(`${namen(bw,2)}, ${b0.v} op de bank`)}`):"";
    const mr=(l,goed)=>l.length?c=>{ const e=orden(l)[0], r=rij("muur",e), li=r.x?.linie||[], top=[...li].sort((x,y)=>y.pt-x.pt), laag=top.at(-1), kp=laag&&M(e).picks.find(p=>p.id===laag.id)?.p==="GKP";
      return goed?kaart("muur",`muur fig ${c}`,`<h3>De Muur</h3><div class="st">${muur(stenen(li,r.v),13)}</div>${figuren(l,"juich")}${voet(`${namen(l,2)}, ${r.v}`,"Elke steen is een punt van keeper en verdediging.")}`)
        :kaart("muur",`goal fig ${c}`,`<h3>Het Vergiet</h3><div class="net"></div>${figuren(l,"verlies")}${laag&&l.length<3?`<div class="bal">${laag.pt}</div>`:""}${voet(`${namen(l,2)}, ${r.v}`,!laag?"":laag.pt<0?`${kp?"Keeper ":""}${esc(laag.n)} kostte ${pt(-laag.pt)}.`:`Meer dan ${pt(top[0].pt)} van ${esc(top[0].n)} zat er niet in.`)}`); }:null;
    const tr=(l,goed)=>l.length?c=>{ const e=orden(l)[0], r=rij("transfer",e), ps=r.x?.paren||[], som=k=>ps.reduce((t,p)=>t+(p[k]||0),0);
      return kaart("transfer",`ruil ${c}`,`<h3>${goed?"Transferslag":"Miskoop"}</h3><div class="led"><div class="n-uit"><strong>${som("uit_pt")}</strong>${somNaam(ps.map(p=>p.uit))}</div><div class="n-in"><strong>${som("in_pt")}</strong>${somNaam(ps.map(p=>p.in))}</div></div>${foto(goed?"juich":"verlies",e)}${voet(`${namen(l,2)}, ${plus(r.v)}`,r.x?.straf?`Inclusief ${r.x.straf} strafpunten.`:"")}`); }:null;
    const sw=orden(P.spijt.win), s0=sw[0]&&rij("spijt",sw[0]);
    const spijt=s0?kaart("spijt","spw",`<h3>Spijttransfer</h3>${shirt(s0.sp.n,s0.v,s0.sp.t)}${foto("verlies",sw[0])}${voet(`${namen(sw,2)} verkocht${sw.length>1?"en":""} ${new Set(sw.map(e=>rij("spijt",e).sp.id)).size===1?esc(s0.sp.n):"te vroeg"}`,`${esc(s0.sp.n)} ging weg vóór GW${s0.sp.g} en pakte nu ${pt(s0.v)}.`)}`):"";
    const gw=orden(P.gok.win), g0=gw[0]&&rij("gok",gw[0]), zelfde=new Set(gw.map(e=>rij("gok",e).sp?.id)).size===1;
    const gok=g0?kaart("gok","gok2",`<h3>Beste gok</h3><div class="lic"></div><div class="lam">${Array.from({length:n},(_,i)=>`<u class="${i<g0.bezit?"n-aan":""}"></u>`).join("")}</div>${gw.slice(0,3).map((e,i,l)=>foto("juich",e,"",`left:${[[50],[30,70],[21,50,79]][l.length-1][i]}%`)).join("")}${voet(`${namen(gw)}, ${g0.v}`,zelfde?`${gw.length===1?"":gw.length===2?"Allebei met ":"Allemaal met "}${gw.length===1?"Met ":""}${esc(g0.sp.n)}. ${g0.bezit===gw.length?`De andere ${n-gw.length} hadden hem niet.`:`Maar ${g0.bezit} van de ${n} hadden hem.`}`:`Met ${lijstje([...new Set(gw.map(e=>esc(rij("gok",e).sp.n)))])}.`)}`):"";
    const ee=(l,goed)=>l.length?c=>{ const r=rij("een",l[0]); return kaart("een",`deel fig ${c}`,`<h3>${goed?"Einzelgänger":"Meeloper"}</h3><div class="hem">${hemden(Math.round(r.v*.15))}</div>${figuren(l,"juich",50)}${voet(`${namen(l,2)}, ${r.v}%`,goed?"Zoveel van de selectie heeft de rest gemiddeld ook.":"Niemand lijkt meer op de rest van de league.")}`); }:null;
    const wr=P.waarde.rij, hi=wr[0]?.v, lo=wr.at(-1)?.v;
    const geld=wr.length?kaart("waarde","geld",`<h3>Teamwaarde</h3><ol>${wr.map(r=>`<li class="${r.v===hi?"":"laag"}">${mini(r.e)}<u style="--h:${Math.round(35+(hi===lo?90:(r.v-lo)/(hi-lo)*90))}px"></u></li>`).join("")}</ol>${voet(`${namen(orden(P.waarde.win),2)}, ${pond(hi)}`,`Iedereen begon met £100m.${P.waarde.ver.length?` ${namen(P.waarde.ver)} ${P.waarde.ver.length>1?"staan":"staat"} onderaan met ${pond(lo)}.`:""}`)}`):"";
    const el=P.elftal, elf=el.xi?.length?kaart("elftal","elf",`<h3>Elftal van de league</h3><div class="veld">${veld(el.xi,{ys:[91,71,42,14],naam:1})}</div>${voet(pt(el.pt),`Het beste elftal uit al jullie selecties. ${namen(orden(el.win),4)} ${el.win.length>1?"hadden":"had"} er ${el.rij[0].v} van opgesteld.`)}`):"";
    const ook=(e,t,s,v,k)=>`<${k?`button type="button" data-nx="rang:${k}"`:"div"} class="ookr">${mini(e)}<p>${t}<small>${s}</small></p><b>${v}</b></${k?"button":"div"}>`;
    const bo=orden(P.bonus.win), nu=orden(P.nullen.ver), tw=P.tweeling, pe=P.pech;
    const tp=[...tw.paren].sort((x,y)=>(isIk(y.a)||isIk(y.b))-(isIk(x.a)||isIk(x.b)));
    const extra=[bo.length&&ook(bo[0],"Bonuskoning",`${lijstje(bo.map(N))}, meeste bonuspunten`,rij("bonus",bo[0]).v,"bonus"),
      tp.length&&tw.v&&ook(tp[0].a,"Tweeling",`${lijstje(tp.slice(0,3).map(t=>`${N(t.a)} met ${N(t.b)}`))}${tp.length>3?` en nog ${tp.length-3}`:""}, spelers die ze allebei hebben`,tw.v),
      nu.length&&ook(nu[0],"Blanco's",`${lijstje(nu.map(N))}, spelers met 2 punten of minder`,rij("nullen",nu[0]).v,"nullen"),
      pe&&ook(pe.e,"Pech in de Arena",`${N(pe.e)} verloor met ${pe.v} van ${N(pe.tegen)}. ${N(pe.ander.e)} won een ander duel met maar ${pe.ander.v}.`,pe.v)].filter(Boolean).join("");
    return `<p class="n-vp">Links de beste, rechts de slechtste. Tik op een kaart voor de uitleg en de hele ranglijst.</p>
      <div class="groepen"><div>${groep("De stand",paar(klim(P.klim.win,"Klimmer","juich"),klim(P.klim.ver,"Daler","verlies")))}
      ${groep("De opstelling",kaart(ST.kap?"kapt":"bandfout","kap"+(kp.duo?" duo":"")+(flop?"":" los"),kp.h)+flop+coach+bank)}</div>
      <div>${groep("De verdediging",paar(mr(P.muur.win,1),mr(P.muur.ver,0)))}${groep("De transfers",paar(tr(P.transfer.win,1),tr(P.transfer.ver,0))+spijt)}${groep("Eigen koers",gok+paar(ee(P.een.ver.length?P.een.win:[],1),ee(P.een.ver,0)))}</div></div>
      ${groep("De hele league",geld+elf)}${extra?`<section class="ook"><h3>Ook deze week</h3>${extra}</section>`:""}`;
  }

  /* ── Ranglijst ── */
  const UITLEG={score:["Stand van de week","Weekscore, na aftrek van strafpunten.",v=>v],bandfout:["Perfecte kapitein","Hoeveel punten je liet liggen door niet je beste speler aan te wijzen. Nul is perfect.",v=>v?"-"+v:"0"],
    kapt:["Perfecte kapitein","Hoe vaak je dit seizoen je beste speler als aanvoerder koos.",v=>v],muur:["De Muur en Het Vergiet","Punten van je keeper en verdedigers samen.",v=>v],
    gok:["Beste gok","Je beste speler die hooguit 3 managers hadden. Had je dezelfde, dan deel je de prijs.",v=>v],coach:["Perfecte opstelling","Punten die je liet liggen doordat de verkeerde speler op je bank zat. Nul is foutloos.",v=>v],
    klim:["Klimmer en Daler","Hoeveel plekken je steeg of zakte in de totaalstand.",plus],spijt:["Spijttransfer","De meeste punten van een speler die je in de laatste 3 weken verkocht. Vanaf 5 punten telt het als spijt.",v=>v],
    een:["Einzelgänger en Meeloper","Hoeveel van je selectie de andere managers gemiddeld ook hebben. Laag is eigenwijs.",v=>v+"%"],waarde:["Teamwaarde","Wat je hele selectie waard is, met het geld op de bank erbij.",pond],
    rivaal:["Aartsrivaal","Hoe vaak één ander meer punten haalde dan jij.",v=>v],blind:["Blinde liefde","Hoe vaak je dezelfde speler opstelde en hij 2 punten of minder pakte.",v=>v],
    elftal:["Elftal van de league","Hoeveel van de 11 beste spelers je had opgesteld.",v=>v],transfer:["Transferslag en Miskoop","Punten van wie erin kwam, min die van wie eruit ging. Strafpunten gaan eraf.",plus],
    bank:["Bankdrama","Punten die op de bank bleven liggen.",v=>v],bonus:["Bonuskoning","Bonuspunten van je basiself.",v=>v],nullen:["Blanco's","Basisspelers met 2 punten of minder.",v=>v]};
  const CHIP={bboost:"Bench Boost","3xc":"Triple Captain",freehit:"Free Hit",wildcard:"Wildcard"};
  const ranglijst=(k,g)=>{ const P=k==="kapt"||!R.alle.includes(g)?{}:R.prijzen(g), E=R.es(R.laatste);
    if(k==="kapt") return R.kapiteinSeizoen().rij;
    if(k==="rivaal") return E.map(e=>({e,x:R.rivaal(e)})).filter(r=>r.x).map(r=>({e:r.e,v:r.x.v,d:`verloor in ${r.x.v} van de ${r.x.van} weken van ${lijstje(r.x.wie.map(N))}`})).sort((a,b)=>b.v-a.v);
    if(k==="blind") return E.map(e=>({e,x:R.blind(e)})).filter(r=>r.x).map(r=>({e:r.e,v:r.x.laag,d:`${esc(r.x.n)}, ${keer(r.x.keer)} opgesteld`})).sort((a,b)=>b.v-a.v);
    if(k==="score") return P.score.rij.map(r=>({...r,d:R.van(g,r.e)?.chip?"met "+(CHIP[R.van(g,r.e).chip]||"chip"):""}));
    if(k==="waarde") return P.waarde.rij.map(r=>({...r,d:`${pond(Math.abs(Math.round((r.v-100)*10)/10))} ${r.v<100?"eraf":"erbij"} sinds GW1`}));
    if(k==="bank"||k==="nullen") return [...P[k].rij].reverse().map(r=>({...r,d:esc(r.d||"")}));
    if(k==="gok"||k==="elftal"||k==="coach"||k==="spijt"||k==="klim") return P[k].rij.map(r=>({...r,d:esc(r.d||"")}));
    return P[k].rij.map(r=>({...r,d:esc(r.d||"")+(r.x?.straf?`, min ${r.x.straf} strafpunten`:"")})); };
  const rangHtml=(k,g)=>{ const [t,u,f]=UITLEG[k], r=ranglijst(k,g), week=!["kapt","rivaal","blind"].includes(k);
    const miste=k==="transfer"?R.prijzen(g).transfer.niets:0;
    return `<div class="vel"><header><h2>${t}</h2>${knop("vel-dicht",svg(KRUIS),"x",'aria-label="Ranglijst sluiten"')}<p>${u}${miste>0?` ${miste===1?"Eén manager deed":miste+" managers deden"} niets.`:""}</p><small>${week?`Gameweek ${g}${eindig(g)?"":", voorlopig"}`:`Dit seizoen, tot en met GW${R.laatste}`}</small></header>
      <ol>${r.map((x,i)=>`<li class="${isIk(x.e)?"n-ik":""}"><i>${i&&r[i-1].v===x.v?"":i+1}</i>${mini(x.e)}<div>${man(x.e)}${x.d?`<small>${x.d}</small>`:""}</div><b>${f(x.v)}</b></li>`).join("")||"<li>Hier zijn nog geen cijfers voor.</li>"}</ol></div>`; };

  /* ── Het team van één manager ── */
  const toonTeam=()=>{ dlgV.setAttribute("aria-label","Team van een manager"); dlgV.innerHTML=P.vel(); veegVel(); P.teken(); dlgV.querySelector(".x").focus({preventScroll:true}); };
  const openMan=(e,van)=>{ if(!P.bestaat(e)) return; const gw=van?.closest(".bl")&&+ST.speler[1]||null; maakDialogen(); P.kies(e,gw); ST.naarTeam=null;
    /* Op de computer staat het team al naast de tijdlijn. */
    if(P.los()&&!dlgW.open){ if(dlgV.open) sluitVel(true); P.teken(); return T.ververs(); }
    const al=dlgV.open; if(!al) openDialoog(dlgV,van); toonTeam(); T.ververs(); };

  /* ── Stemmen en joker ── */
  const V=()=>A.volgende||{}, paren=()=>(V().paren||[]).filter(p=>p.b);
  const keuzes=g=>o.stemKeuzes()[String(g)]||{};
  const slot=()=>{ const g=V().gw; return g==null||(o.stemRonde(g)?.dicht??o.vsOpSlot(g,D.gw,D.deadline_utc,Date.now())); };
  const teKiezen=()=>paren().filter(p=>!o.stemEigen(paarsleutel(p.a,p.b)));
  /* Zolang je stemmen nog binnenkomen weten we niet hoeveel je er nog moet: dan zeggen we niets. */
  const over=()=>ik()&&!slot()&&!o.stemWacht(V().gw)?teKiezen().filter(p=>!keuzes(V().gw)[paarsleutel(p.a,p.b)]).length:0;
  const joker=g=>{ const s=o.stemJoker(g); return s===null?lees("awJoker")[g]||null:s||null; };
  const zetJoker=(g,k)=>{ if(o.stemJoker(g)!==null) return o.jokerNaarServer(g,k); const j=lees("awJoker"); if(k) j[g]=k; else delete j[g]; bewaar("awJoker",j); };
  const score=()=>{ const per=Object.entries(o.stemKeuzes()).map(([g,k])=>({g:+g,...voorspelScore(k,(A.duels||{})[g],joker(g))})).filter(s=>s.totaal).sort((a,b)=>b.g-a.g);
    return {laatst:per[0]||null,punten:per.reduce((t,s)=>t+s.punten,0),weken:per.length}; };
  const stemkaart=()=>{ const n=over(), l=teKiezen(), K=keuzes(V().gw); if(!n) return "";
    return knop("blad:arena/ronde",`<b>${n===l.length?"Je hebt nog niet gestemd":n===1?"Nog 1 duel te gaan":`Nog ${n} duels te gaan`}</b><p>${n===l.length?`Wie wint in GW${V().gw}? Je kunt voorspellen tot ${tijd()}.`:`Maak je voorspelling af vóór ${tijd()}.`}</p><span class="pr">${l.map(p=>{ const ok=K[paarsleutel(p.a,p.b)]; return `<span class="${ok?"ok":""}">${mini(p.a)}${mini(p.b)}${ok?svg(VINK):""}</span>`; }).join("")}</span>`,"stem"); };
  /* De ronde: jouw duel, en op de andere vier voorspel je wie er wint. De joker zet je op het duel zelf. */
  function rondeBlad(delen){
    const g=V().gw, P0=paren(), l=teKiezen(), K=keuzes(g), op=slot(), n=l.filter(p=>!K[paarsleutel(p.a,p.b)]).length, j=joker(g), s=score(), wacht=o.stemWacht(g), mijn=P0.find(p=>isIk(p.a)||isIk(p.b)), ug=uitslagGw();
    const vorige=ug?`<h3 class="lv-t">Uitslagen van GW${ug}</h3><div class="lv-rij">${X.reeks({paren:A.duels[ug].filter(d=>d.b&&d.gespeeld).map(d=>[String(d.a),String(d.b)])}).map(([a,b])=>uitslag(a,b,ug)).join("")}</div>`:"";
    const hoe1=hoe("Hoe werkt een ronde?","Elke week speel je tegen één ander. Haalt je team meer punten, dan win je 3 Arena-punten. Gelijk is 1 punt.","Voorspel wie de andere duels wint. Goed is 1 punt, met je joker 2. Zit je joker mis, dan gaan er 2 punten af.");
    if(!P0.length) return `<div class="duo2"><div><p class="n-vp">De duels van de volgende ronde zijn nog niet bekend.</p>${vorige}</div><div>${delen.stemPaneel()}${hoe1}</div></div>`;
    const held=mijn||P0[0], a=String(isIk(held.b)?held.b:held.a), b=String(isIk(held.b)?held.a:held.b), on=A.onderling?.[a]?.[b], gesp=on&&on.w+on.g+on.v, tr=e=>(A.tabel||[]).find(r=>String(r.entry)===e), ra=tr(a), rb=tr(b);
    const kaart=`<div class="ar-held">${poster(a,b,g,null,`${T.live(a,b,g)}<span class="nmw">${N(a)}<small>vs</small>${N(b)}</span><span class="bek">${T.begonnen(g)?"Bekijk het duel":"Bekijk jullie teams"}</span>`,`role="button" tabindex="0" data-nx="duel:${a},${b}|${g}" aria-label="${mijn?"Bekijk jouw duel":"Bekijk"}: ${N(a)} tegen ${N(b)}"`,knop("deel",svg(DEEL),"md-deel",'aria-label="Deel dit duel"'))}${ra&&rb&&A.laatste_gw>=(A.start_gw||1)?`<p class="ar-uit"><b>${ra.plek}e tegen ${rb.plek}e</b> in de Arena.${gesp?` Onderling staat het ${on.w}-${on.v}${on.g?`, met ${keer(on.g)} gelijk`:""}.`:" Dit is jullie eerste duel.".replace("jullie",isIk(a)?"jullie":"hun")}</p>`:""}</div>`;
    let stem;
    if(!ik()) stem=`<h3 class="lv-t">Wie wint in GW${g}?</h3>${wieKaart("Dan kun je meestemmen. Je eigen duel telt niet mee.")}`;
    else if(op) stem=`<div id="nxraak">${raak()}</div>`;
    else { const knopje=(p,k,t)=>{ const key=paarsleutel(p.a,p.b), aan=K[key]===k; return knop(`stem:${key}|${k}`,`${k==="g"?"":mini(k)}<span>${t}</span>`,"",`aria-pressed="${aan}" aria-label="${k==="g"?"Gelijk":t+" wint"}"${wacht?" disabled":""}`); };
      stem=`<div id="arvoorsp"><h3 class="lv-t">Wie wint de andere duels?</h3><p class="n-vp" role="status">${wacht?"Je stemmen worden opgehaald.":n?`Nog ${n} van de ${l.length}. Kiezen kan tot ${tijd()}.`:`Alles ingevuld. Aanpassen kan tot ${tijd()}.`}</p>
        ${l.map(p=>{ const key=paarsleutel(p.a,p.b), k=K[key], jk=j===key&&!!k; return `<section class="ar-stem${jk?" n-jk":""}" aria-label="${N(p.a)} tegen ${N(p.b)}"><div role="group">${knopje(p,String(p.a),N(p.a))}${knopje(p,"g","Gelijk")}${knopje(p,String(p.b),N(p.b))}</div>${k?knop("joker:"+key,`<i>x2</i>${jk?"Je joker staat hier. Goed is 2 erbij, fout 2 eraf.":j&&K[j]?"Verplaats je joker hierheen":"Zet je joker hier"}`,"ar-jk",`aria-pressed="${jk}"`):""}</section>`; }).join("")}
        ${o.stemJoker(g)===null?'<p class="n-vp">Log in, dan telt je joker mee voor de league.</p>':""}
        ${s.laatst?`<div class="regel"><div><b>${s.laatst.goed} van ${s.laatst.totaal}</b>goed in GW${s.laatst.g}</div><div><b>${s.punten}</b>${s.punten===1?"voorspelpunt":"voorspelpunten"} dit seizoen</div></div>`:""}</div>`; }
    return `<div class="duo2"><div>${kaart}${op?"":vorige}</div><div>${stem}${op?vorige:""}${delen.stemPaneel()}${hoe1}</div></div>`;
  }
  /* Een gespeeld duel: tik voor beide teams van toen. */
  const uitslag=(a,b,g)=>{ const d=A.duels[g].find(q=>paarsleutel(q.a,q.b)===paarsleutel(a,b)), x=String(d.a)===a?d.sa:d.sb, y=String(d.a)===a?d.sb:d.sa, tip=keuzes(g)[paarsleutel(a,b)], raak1=tip&&tip===(d.winnaar?String(d.winnaar):"g"), jk=tip&&joker(g)===paarsleutel(a,b);
    return knop(`duel:${a},${b}|${g}`,`<span class="lv-dr">${mini(a)}<b>${N(a)}</b><strong class="${x<y?"n-min":""}">${x}</strong><i></i><strong class="${y<x?"n-min":""}">${y}</strong><b class="n-r">${N(b)}</b>${mini(b)}</span>${tip&&!d.voorlopig?`<span class="lv-dn"><small class="${raak1?"n-ok":""}">${raak1?"Goed voorspeld":"Mis voorspeld"}${jk?`, joker ${raak1?"+2":"−2"}`:""}</small></span>`:""}`,"lv-duel",`aria-label="Bekijk ${N(a)} ${x} tegen ${N(b)} ${y}"`); };
  /* Na de deadline: per duel wie op wie stemde, en wie er nu gelijk heeft. Loopt live mee. */
  function raak(){
    const g=V().gw, K=keuzes(g), j=joker(g), ronde=o.stemRonde(g), vast=(x,y)=>(A.duels?.[g]||[]).find(d=>d.b&&d.gespeeld&&!d.voorlopig&&paarsleutel(d.a,d.b)===paarsleutel(x,y));
    /* Niet ingelogd: dan alleen je eigen keuzes van dit toestel. */
    const r=ronde?.stemmen?ronde:{duels:Object.fromEntries(paren().map(p=>[paarsleutel(p.a,p.b),[String(p.a),String(p.b),"g"]])),stemmen:Object.entries(K).map(([paar,keuze])=>({entry:ik(),paar,keuze,joker:j===paar}))};
    /* Je bent ingelogd en de stemmen zijn onderweg: houd de plek vrij in plaats van een half overzicht te tonen. */
    if(!ronde?.stemmen&&inlog.ingelogd()&&o.stemLaadt()) return `<h3 class="lv-t">Wie heeft er gelijk?</h3><p class="n-vp" role="status">De stemmen van GW${g} worden opgehaald.</p><div class="raakwacht" aria-hidden="true">${"<i></i>".repeat(paren().length)}</div>`;
    const stand=(a,b)=>{ const d=vast(a,b); return d?String(d.a)===a?[d.sa,d.sb]:[d.sb,d.sa]:T.cijfers(a,b,g); }, X=o.regels.voorspelNu(r,stand), bezig=X.duels.some(d=>d.uit), mijn=X.rij.find(m=>isIk(m.e)), plus=n=>n>0?"+"+n:String(n).replace("-","−");
    const hoofd=x=>`<span class="${isIk(x.e)?"n-ik":""}" title="${N(x.e)}${x.j?", met joker":""}">${mini(x.e)}${x.j?"<em>x2</em>":""}<span class="sr">${N(x.e)}${x.j?", met joker":""}</span></span>`;
    const kaart=d=>{ const nu=k=>d.uit===k?" goed":d.uit?" mis":"", vak=(k,t)=>`<div class="vk${nu(k)}"><small>${d.uit===k?svg(VINK):""}${t}</small><div>${d.wie[k].map(hoofd).join("")||(ronde?.stemmen?"<i>Niemand</i>":"")}</div></div>`;
      return `<section class="raakrij">${knop(`duel:${d.a},${d.b}|${g}`,`${mini(d.a)}<b>${N(d.a)}</b>${T.live(d.a,d.b,g,true)}<b>${N(d.b)}</b>${mini(d.b)}`,"vr-k",`aria-label="Bekijk ${N(d.a)} tegen ${N(d.b)}"`)}${r.stemmen.length?`<div class="vr-w">${vak(d.a,N(d.a))}${vak("g","Gelijk")}${vak(d.b,N(d.b))}</div>`:""}</section>`; };
    return `<h3 class="lv-t">Wie heeft er gelijk?</h3><p class="n-vp" role="status">${bezig?`Zo staan de voorspellingen van GW${g} als het nu afgelopen was.`:`Alle stemmen voor GW${g} staan vast. Zodra de live stand er is, zie je hier wie er gelijk heeft.`}</p>
      ${mijn&&bezig?`<div class="regel"><div><b>${mijn.goed} van ${mijn.van}</b>heb je nu goed</div><div><b>${plus(mijn.p)}</b>${mijn.joker==null?"voorspelpunten":mijn.joker?"punten, joker is raak":"punten, joker zit mis"}</div></div>`:""}
      ${X.duels.map(kaart).join("")}
      ${bezig&&X.rij.length>1?`<section class="raakrij vr-s"><h3>Voorspelstand van GW${g}</h3><ol>${X.rij.map(m=>`<li class="${isIk(m.e)?"n-ik":""}">${mini(m.e)}<b>${N(m.e)}</b><small>${m.goed} van ${m.van} goed${m.joker==null?"":m.joker?", joker raak":", joker mis"}</small><strong class="${m.p<0?"n-min":""}">${plus(m.p)}</strong></li>`).join("")}</ol></section>`:""}
      ${ronde?.stemmen?"":`<p class="n-vp">${ik()?"Log in, dan zie je ook wie er op wie stemde.":""}</p>`}`;
  }
  /* De Arena-stand als het nu afgelopen was. Staat boven de echte stand, zolang de ronde loopt. */
  function arenaLive(){
    const g=V().gw, P=paren(); if(!P.length||g<=(A.laatste_gw||0)||!slot()) return "";
    const l=o.regels.arenaNu(A.tabel,P,(a,b)=>T.cijfers(a,b,g),A.onderling), haak=`<span hidden>${T.live(P[0].a,P[0].b,g,true)}</span>`;
    if(!l) return T.wacht(g)?`<section class="blk al-nu laadt" aria-hidden="true"><h3>Als het nu afgelopen was</h3><ol>${"<li></li>".repeat((A.tabel||[]).length)}</ol></section>${haak}`:haak;
    const ik1=l.find(r=>isIk(r.e)), d=ik1&&ik1.was-ik1.plek, eerst=l[0], kopte=eerst.was!==1&&!isIk(eerst.e)?` ${N(eerst.e)} pakt de koppositie.`:"";
    const zin=!ik1?`${N(eerst.e)} staat nu bovenaan.`:ik1.plek===1?(d?"Jij pakt de koppositie!":"Jij blijft bovenaan."):d>0?`Jij klimt naar plek ${ik1.plek}.${kopte}`:d<0?`Jij zakt naar plek ${ik1.plek}.${kopte}`:`Jij blijft op plek ${ik1.plek}.${kopte}`;
    return `<section class="blk al-nu"><h3>Als het nu afgelopen was</h3><p role="status">${zin}</p><ol>${l.map(r=>{ const v=r.was-r.plek, s=r.a&&T.cijfers(r.a,r.b,g), [x,y]=s?r.e===r.a?s:[s[1],s[0]]:[];
      return `<li class="${isIk(r.e)?"n-ik":""}"><i>${r.plek}</i>${mini(r.e)}<b>${man(r.e)}</b><small>${s?`${x}-${y} tegen ${N(r.tegen)}`:"Speelt niet"}</small><u class="${v>0?"op":v<0?"neer":""}" aria-label="${v?`${Math.abs(v)} ${v>0?"omhoog":"omlaag"}`:"zelfde plek"}">${v?svg(v>0?"M12 19V5.500M6 11.500l6-6 6 6":"M12 5v13.500M6 12.500l6 6 6-6")+Math.abs(v):""}</u><strong>${r.punten}<small>${r.erbij?"+"+r.erbij:""}</small></strong></li>`; }).join("")}</ol></section>${haak}`;
  }
  /* Op Week, tussen twee rondes: wat moet je nog doen, wie twijfelt er en tegen wie speel je? */
  const klaarKaart=()=>{ const l=klaarRijen(); return l&&`<section class="blk kk"><h3>Klaar voor GW${V().gw}?</h3>${l}</section>`; };
  function klaarRijen(){
    const g=V().gw, mijn=paren().find(p=>isIk(p.a)||isIk(p.b)); if(slot()||g!==D.gw||!rest()||!mijn) return ""; if(o.stemWacht(g)) return o.stemLaadt()?`<ul class="kk-l n-laadt" aria-hidden="true">${"<li></li>".repeat(3)}</ul>`:"";
    const n=over(), K=keuzes(g), j=joker(g), wie=j&&K[j], gws=Object.keys(D.archief?.gameweeks||{}).map(Number), laatste=Math.max(...gws), team=D.archief.gameweeks[laatste]?.managers?.find(m=>isIk(m.entry));
    const tw=team?.picks?.length?o.regels.twijfels(team.picks,D.twijfel):null, tegen=String(isIk(mijn.a)?mijn.b:mijn.a), on=A.onderling?.[ik()]?.[tegen], gesp=on&&on.w+on.g+on.v;
    const rij=(ok,naar,kop,sub,rechts)=>`<li class="${ok?"ok":""}">${knop(naar,`${ok===null?rechts:`<i>${ok?svg(VINK):"!"}</i>`}<span><b>${kop}</b><small>${sub}</small></span>${svg(RECHTS)}`)}</li>`;
    const basis=(tw||[]).filter(x=>!x.bank), namen=(tw||[]).slice(0,3).map(x=>`${esc(x.n)}${x.cap?" (C)":""} ${x.t}${x.bank?", op je bank":""}`).join("<br>")+(tw?.length>3?`<br>en nog ${tw.length-3}`:"");
    return `<ul class="kk-l">
      ${rij(!n,"blad:arena/ronde",n?`Nog ${n===1?"1 duel":`${n} duels`} te voorspellen`:"Je voorspellingen staan",n?`Dat kan tot ${tijd()}.`:wie?`Je joker staat op ${wie==="g"?"gelijkspel":N(wie)}. Aanpassen kan tot ${tijd()}.`:"Je hebt nog geen joker ingezet.")}
      ${tw?rij(!basis.length,`duel:${mijn.a},${mijn.b}|${g}`,tw.length?tw.length===1?"1 speler om op te letten":`${tw.length} spelers om op te letten`:"Je hele team is fit",tw.length?`${namen}<br><em>Uit je team van GW${laatste}. Nieuwe transfers zijn nog geheim.</em>`:`Je team van GW${laatste}. Nieuwe transfers zijn nog geheim.`):""}
      ${rij(null,`duel:${mijn.a},${mijn.b}|${g}`,`Je speelt tegen ${N(tegen)}`,gesp?`Onderling staat het ${on.w}-${on.v}${on.w>on.v?" voor jou":on.w<on.v?` voor ${N(tegen)}`:""}.`:"Jullie eerste duel in de Arena.",mini(tegen))}</ul>`;
  }
  const wieKaart=t=>knop("inlog",`<b>Log in</b><p>${t}</p><span class="pr gez">${R.es(R.alle.at(-1)).slice(0,10).map(mini).join("")}</span>`,"stem");

  /* Op het beginscherm zetten: Android vraagt het zelf, op een iPhone leggen we het uit. */
  const appKaart=()=>o.toestel?.kanInstalleren()&&!lees("awApp").weg?`<div class="zetop">${knop("app",`<img src="img/app/awards-192.png" alt="" width="56" height="56"><span><b>Maak er een app van</b>Zet de awards op je beginscherm</span>`)}${knop("app-weg",svg(KRUIS),"",'aria-label="Niet meer tonen"')}</div>`:"";
  const seinKaart=()=>{ const m=o.meld(); return m&&m.kan&&!m.aan&&!lees("awSein").weg?`<div class="zetop">${knop("meldingen",`<img src="img/app/awards-192.png" alt="" width="56" height="56"><span><b>Krijg een seintje</b>Over je aanvoerder, je duel, je prijzen en de deadline</span>`)}${knop("sein-weg",svg(KRUIS),"",'aria-label="Niet meer tonen"')}</div>`:""; };
  /* Meldingen: per onderdeel aan of uit. De sleutels zijn die van supabase/functions/arena-melding/momenten.mjs.
     Wat op "aan" eindigt staat uit totdat je het zelf aanzet. */
  const MELDINGEN=[["Wedstrijden",[["kapitein","Je aanvoerder","Als de wedstrijd bijna begint, en hoeveel punten het werden"],["spelers","Uitschieters","Een speler met 12 punten of meer, of 9 op je bank"],["nul","Clean sheets","Als je keeper of verdediger de nul houdt, of hem na een uur alsnog verliest"],["goalaan","Doelpunten en assists","Van al je spelers. Op een drukke dag zijn dat er veel"],["dag","Stand van de dag","Je plek in de league na elke speeldag"]]],
    ["Arena",[["duel","Jouw duel","Tegen wie je speelt, en als een van jullie de ander inhaalt"],["rivaal","Aanvoerder van je tegenstander","Hoeveel punten die opleverde"],["slot","Spannend slot","Als één speler je duel nog kan beslissen"],["uitslag","Uitslag","Of je gewonnen hebt en waar je staat"],["beker","Arena-beker","Bekerweken, en of je door bent"],["reactie","Reacties","Als iemand in de tijdlijn reageert op jouw speler, aanvoerder of duel"]]],
    ["Voorspellen",[["stem","Nog te stemmen","3 en 2 uur voor de deadline, alleen als je nog moet"],["jokers","Jokers","Na de deadline, zodra je ziet wie op wie gokt"],["jokerop","Joker op jou","Als iemand de joker op jou zet"]]],
    ["Je spelers",[["nieuws","Blessures","Als een speler twijfelachtig, geblesseerd, geschorst of weer fit is"],["prijs","Prijzen van spelers","Als een speler duurder of goedkoper wordt"]]],
    ["Gameweek",[["deadline","Deadline","Een uur van tevoren"],["prijzen","Prijzen en Wrapped","Wat jij hebt gewonnen, zodra de gameweek klaar is"]]]];
  const inlog=o.inlog.maakInlog({esc,knop,svg,foto,toestel:o.toestel,stem:o.stemMod,naam:N,gekozen:()=>!!ik(),binnen:o.binnen,dicht:()=>o.teken(),kiesTeam:()=>o.naar("arena","ronde"),geluid:()=>o.geluid.speel(),
    koppen:R.es(R.alle.at(-1)).slice(0,5)});
  /* Je account: wie je bent op dit toestel, Face ID en uitloggen. */
  const accountHtml=fout=>`<div class="vel meldvel account"><header>${ik()?mini(ik()):""}<h2>${ik()?N(ik()):"Je account"}</h2>${knop("vel-dicht",svg(KRUIS),"x",'aria-label="Account sluiten"')}<p>${ik()?"Je bent ingelogd en de app kent je team.":"Je team is nog niet gekoppeld."}</p><p role="status" class="fout">${esc(fout||"")}</p></header>
      <div class="knoppen"><div class="acties">${ST.face&&!inlog.heeftFace()?knop("face",`Zet ${inlog.gezicht} aan`,"wit"):""}${ik()?"":knop("sein-inlog","Kies je team","wit")}${knop("uitlog","Uitloggen")}</div>${inlog.heeftFace()?`<p class="klein">Op dit toestel log je in met ${inlog.gezicht}.</p>`:""}</div></div>`;
  const accountNu=fout=>{ if(!dlgV?.open||!dlgV.querySelector(".account")) return; dlgV.innerHTML=accountHtml(fout); veegVel(); dlgV.querySelector(".x").focus({preventScroll:true}); };
  const openAccount=van=>{ maakDialogen(); dlgV.setAttribute("aria-label","Je account"); dlgV.innerHTML=accountHtml(); openDialoog(dlgV,van); veegVel(); dlgV.querySelector(".x").focus({preventScroll:true});
    inlog.kanFace().then(k=>{ if(!k||inlog.heeftFace()) return; inlog.faceKlaar(); if(!ST.face){ ST.face=1; accountNu(); } }); };
  const schakel=(nx,t,u,aan,dicht)=>`<li><button type="button" role="switch" aria-checked="${aan}" data-nx="${nx}"${dicht?" disabled":""}><span>${t}<small>${u}</small></span><i></i></button></li>`;
  const meldHtml=()=>{ const m=o.meld(), T=o.toestel, eerste=m?.aan&&!m.uit, uit=m?.uit||(eerste?["kapitein","spelers","duel","uitslag","beker","deadline"]:[]), bron=!T.kanMelden()
      ?T.apple()&&!T.alsApp()?["Op een iPhone werken meldingen alleen in de app op je beginscherm.",knop("app","Laat zien hoe","n-wit")]:["Deze browser kan geen meldingen ontvangen. Probeer het op je telefoon.",""]
      :!inlog.ingelogd()?["Log eerst in. Dan weten we welk team van jou is.",knop("sein-inlog","Naar inloggen","n-wit")]
      :!m?["Je instellingen worden opgehaald. Lukt dat niet, kijk dan of je team al gekoppeld is.",knop("sein-inlog","Naar mijn koppeling","n-wit")]
      :!m.kan?["Meldingen zijn geblokkeerd. Zet ze aan bij de instellingen van je telefoon of browser.",""]
      :!m.aan?["Zet ze aan en kies daarna wat je wilt horen.",knop("sein",m.bezig?"Even geduld…":"Zet meldingen aan","n-wit",m.bezig?"disabled":"")]:null;
    return `<div class="vel meldvel"><header><h2>Meldingen</h2>${knop("vel-dicht",svg(KRUIS),"x",'aria-label="Meldingen sluiten"')}${bron?`<p>${bron[0]}</p>${bron[1]}`:`<p>${eerste?"Je krijgt nu de meldingen die hieronder aanstaan. De andere komen er binnenkort bij.":"Tik aan wat je wilt horen op dit toestel."}</p>`}<p role="status" class="fout">${esc(m?.fout||"")}</p></header>
      <div class="knoppen">${MELDINGEN.map(([t,l])=>`<h3>${t}</h3><ul>${l.map(([k,n,u])=>schakel("soort:"+k,n,u,!!m?.aan&&uit.includes(k)===k.endsWith("aan"),!m?.aan||eerste)).join("")}</ul>`).join("")}
      <h3>In de app</h3><ul>${schakel("geluid","Geluid","Bij een melding terwijl je de app open hebt, en als je Wrapped opent",o.geluid.geluidAan())}</ul>
      <p class="klein">Punten voor jouw team hoor je altijd zolang de app open is, ook als je telefoon op stil staat.</p><div class="acties n-drie">${knop("geluid-proef:op","Punten erbij")}${knop("geluid-proef:af","Punten eraf")}</div>
      <div class="acties">${knop("geluid-proef","Meldingsgeluid")}${m?.aan&&eerste?knop("sein-uit","Alles uitzetten"):m?.aan?knop("sein-test","Stuur een testmelding")+knop("sein-uit","Alles uitzetten"):""}</div></div></div>`; };
  const meldNu=sel=>{ if(!dlgV?.open||!dlgV.querySelector(".meldvel")) return;
    const y=dlgV.querySelector(".knoppen").scrollTop, hier=document.activeElement?.closest?.(".meldvel [data-nx]")?.dataset.nx; meldStand=JSON.stringify(o.meld());
    dlgV.innerHTML=meldHtml(); veegVel(); dlgV.querySelector(".knoppen").scrollTop=y;
    (dlgV.querySelector(sel||`[data-nx="${hier}"]`)||dlgV.querySelector(".x")).focus({preventScroll:true}); };
  /* Komen de instellingen pas binnen als het scherm al open is, dan werkt het zichzelf bij. */
  let meldStand="";
  const meldBij=()=>{ const m=o.meld(); if(!m?.bezig&&JSON.stringify(m)!==meldStand) meldNu(); };
  const openMeld=van=>{ maakDialogen(); dlgV.setAttribute("aria-label","Meldingen"); meldStand=JSON.stringify(o.meld()); dlgV.innerHTML=meldHtml(); openDialoog(dlgV,van); veegVel(); dlgV.querySelector(".x").focus({preventScroll:true}); };
  const APPSTAPPEN=[["Open het deelmenu","Tik in Safari op het deel-icoon. Zie je dat niet, tik dan eerst op de drie puntjes."],["Kies Zet op beginscherm","Staat het er niet tussen, scrol dan omlaag."],["Tik op Voeg toe","Zie je Open als webapp? Laat dat aan staan."],["Open Awards vanaf je beginscherm","Log één keer in met een code uit je mail. Daarna kent de app je team."]];
  const openUitleg=van=>{ maakDialogen(); dlgV.innerHTML=`<div class="vel"><header><h2>Awards als app</h2><p>Schermvullend en met één tik open.</p>${knop("vel-dicht",svg(KRUIS),"x",'aria-label="Sluiten"')}</header><ol class="stappen">${APPSTAPPEN.map(([t,u],i)=>`<li><i>${i+1}</i><div>${t}<small>${u}</small></div></li>`).join("")}</ol></div>`; openDialoog(dlgV,van); veegVel(); dlgV.querySelector(".x").focus({preventScroll:true}); };

  /* ── Week ── */
  /* Het blok bovenaan past zich aan: je duel als de ronde loopt, de deadline als die eraan komt, en anders de Wrapped. */
  const strookje=(act,beelden,kop,sub,rechts="")=>knop(act,`${beelden}<span><b>${kop}</b><small>${sub}</small></span><strong>${rechts}</strong>${svg(RECHTS)}`,"wk-strook"+(beelden.split("<img").length>2?"":" n-een"));
  /* Tijdens de ronde. Deze drie verversen los van elkaar, zodat de naad kan schuiven. */
  const nuPaar=()=>{ const r=X.ronde(); return r?.loopt?{r,a:X.reeks(r)[0][0],b:X.reeks(r)[0][1]}:null; };
  const weekHeld=()=>{ const q=nuPaar(); return q?X.held(q.a,q.b,q.r.gw):""; };
  function weekNu(){
    const q=nuPaar(); if(!q) return ""; const g=q.r.gw, w=T.week(g), S=T.lees(q.a,q.b,g); if(!w?.opbouw||!S) return T.mislukt(g)?`<p class="n-vp">De cijfers van GW${g} zijn nu niet op te halen. De app probeert het vanzelf opnieuw.</p>`:`<div class="regel n-laad" aria-hidden="true"><div></div><div></div></div>`;
    const mij=w.teams.find(t=>isIk(t.e)), top=[...w.teams].sort((p,r)=>r.nu-p.nu), plek=mij&&1+top.filter(t=>t.nu>mij.nu).length, F=w.bron.wedstrijden, straks=F.filter(f=>f.st===0).sort((p,r)=>String(p.k).localeCompare(String(r.k)))[0], begonnen=F.some(f=>f.st);
    const l=begonnen&&o.regels.arenaNu(A.tabel,q.r.paren.map(([a,b])=>({a,b})),(a,b)=>T.cijfers(a,b,g),A.onderling), ar=l&&l.find(x=>isIk(x.e));
    const een=!begonnen?`<b>${T.dag(straks?.k)}</b>begint de eerste wedstrijd`:mij?`<b>${plek}e</b>van ${w.teams.length} deze week, met ${pt(mij.nu)}`:`<b>${top[0].nu}</b>${N(top[0].e)} staat bovenaan`;
    const twee=!T.actief(g)&&straks&&begonnen?`<b>${T.dag(straks.k)}</b>gaat het verder, ${straks.h} tegen ${straks.a}`:ar?`<b>${ar.plek}e</b>in de Arena, als het nu afgelopen was`:begonnen&&!straks&&!T.actief(g)?`<b>Gespeeld</b>de prijzen komen zodra de punten vaststaan`:`<b>${F.filter(f=>f.st===2).length} van ${F.length}</b>wedstrijden gespeeld`;
    return `<div class="regel">${knop("blad:live/stand",een)}${knop(!T.actief(g)&&straks?"blad:live/nu":"blad:arena/stand",twee)}</div>`;
  }
  function weekNet(){ const q=nuPaar(), m=q&&L.kort(q.r.gw,3); return m?`<h3 class="lv-t">${T.actief(q.r.gw)?"Net gebeurd":"Laatste momenten"}${knop("blad:live/lijn",`Tijdlijn${svg(RECHTS)}`)}</h3>${m}`:""; }
  const weekZet=()=>{ const el=document.getElementById("nxweek"); if(!el) return; X.schuif(el,weekHeld()); for(const [id,f] of [["nxweeknu",weekNu],["nxweeknet",weekNet]]) o.teams.zetIn(document.getElementById(id),f()); };
  /* Voor de deadline: hoe lang nog, en wat moet je nog doen? */
  function deadlineKaart(){
    const e=ik(), tegen=e&&tegenNu(), [c]=e?kleuren(e,tegen||e):["#7a1f88"], wie=e||R.es(R.alle.at(-1))[0], d=new Date(D.deadline_utc).toLocaleDateString("nl-NL",{day:"numeric",month:"long",timeZone:"Europe/Amsterdam"});
    return `<section class="wk-dl kk" style="--a:${c}"><div class="wk-klok"><h3>GW${D.gw} sluit over</h3><strong data-vsaftel>${rest()}</strong><p>${tijd().replace(/ (?=\d)/,` ${d}, `)}</p>${foto("staand",wie)}</div>${klaarRijen()}</section>`;
  }
  /* De Wrapped van de eerste helft staat drie weken op Week, daarna alleen nog bij Records. */
  const helftKaart=(k="")=>{ const h=helft(); if(!h?.klaar) return ""; const top=h.stand.slice(0,3).map(r=>r.e);
    return knop("helft",`<b>De eerste helft<br>Wrapped</b><span>GW1 tot en met GW${h.L} <em>${lees("awWrapped").helft?"Nog een keer":"Bekijk"}</em></span>${[[top[1],53,.84],[top[2],89,.88],[top[0],70,1]].filter(([e])=>e).map(([e,x,s])=>foto("juich",e,"",`left:${x}%;scale:${s};transform-origin:bottom`)).join("")}`,`ing hw-ing ${k}`); };
  /* Loopt de ronde of komt de deadline eraan, dan is "nu" een eigen stap in de weekkiezer, na de laatste uitslag. */
  const helftNu=g=>{ const H=helft(); return !!H?.klaar&&g>=H.L&&R.laatste<=H.L+2; };
  const momentVan=g=>o.regels.weekMoment({nieuwste:g===R.alle.at(-1)&&!ST.oud,loopt:!!nuPaar(),klaar:eindig(g),bekeken:!!lees("awWrapped")[g]&&(!helftNu(g)||!!lees("awWrapped").helft),uren:rest()?(Date.parse(D.deadline_utc)-Date.now())/36e5:null});
  const apart=g=>{ const m=momentVan(g); return m==="live"?nuPaar().r.gw!==g:m==="deadline"; };
  /* ── Wie keek de Wrapped? ── Alleen de beheerder ziet dit; de server telt alleen ingelogde, gekoppelde managers. */
  const KW={d:null,t:0,laadt:false,fout:"",kies:null};
  const kijkLaad=(weer)=>{ if(KW.laadt||!o.beheer?.()||(!weer&&Date.now()-KW.t<120000)) return; KW.laadt=true; KW.t=Date.now();
    Promise.resolve(o.wrappedLees()).then(d=>{ KW.d=d; KW.fout=""; },e=>{ KW.fout=e?.message||"Niet op te halen."; }).finally(()=>{ KW.laadt=false; if(dlgV?.open&&dlgV.querySelector(".kw")) kijkNu(); else o.teken?.(); }); };
  const kwNaam=w=>w==="helft"?"Eerste helft":`GW${w}`;
  const kwTijd=t=>new Date(t).toLocaleString("nl-NL",{weekday:"short",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",timeZone:"Europe/Amsterdam"});
  const kwTel=w=>{ const l=KW.d?.bekeken?.[w]||[], n=(KW.d?.leden||[]).length; return {l,n,open:l.length,uit:l.filter(x=>x.uit).length}; };
  const kijkStrook=g=>{ if(!o.beheer?.()) return ""; kijkLaad(); const H=helft(), w=H?.klaar&&g===H.L?"helft":String(g), t=kwTel(w);
    return strookje("kijkers:"+w,(t.l.length?t.l.slice(-2).map(x=>x.e):[ik()].filter(Boolean)).map(mini).join(""),"Wie keek de Wrapped?",KW.d?`${kwNaam(w)}, ${t.uit} tot het eind`:KW.fout?"Nu niet op te halen":"Alleen jij ziet dit",KW.d?`${t.open}/${t.n}`:""); };
  const kijkHtml=()=>{ const d=KW.d, ws=d?[...new Set([...Object.keys(d.bekeken||{}),...(helft()?.klaar?["helft"]:[]),...(R.laatste!=null?[String(R.laatste)]:[])])].sort((a,b)=>(b==="helft"?19.5:+b)-(a==="helft"?19.5:+a)):[], w=ws.includes(KW.kies)?KW.kies:ws[0];
    const rij=()=>{ const t=kwTel(w), zag=new Map(t.l.map(x=>[x.e,x])), alle=[...(d.leden||[])].sort((a,b)=>{ const x=zag.get(a), y=zag.get(b); return (!!y?.uit-!!x?.uit)||(!!y-!!x)||(x&&y?Date.parse(x.eerst)-Date.parse(y.eerst):0)||N(a).localeCompare(N(b)); });
      return alle.map(e=>{ const x=zag.get(e); return `<li class="${x?"":"kw-niet"}">${mini(e)}<div>${man(e)}<small>${!x?"Nog niet geopend":x.uit?`Tot het eind, ${kwTijd(x.uit)}`:`Geopend ${kwTijd(x.eerst)}, niet uitgekeken`}${x&&x.keer>1?`. ${x.keer} keer geopend`:""}</small></div></li>`; }).join(""); };
    return `<div class="vel kw"><header><h2>Wie keek?</h2>${knop("vel-dicht",svg(KRUIS),"x",'aria-label="Sluiten"')}<p>Wie de Wrapped opende en wie hem tot het laatste scherm bekeek. Alleen jij ziet dit.</p>
      ${ws.length>1?`<div class="kw-sw" role="group" aria-label="Kies een Wrapped">${ws.map(x=>knop("kijkers:"+x,kwNaam(x),"",`aria-pressed="${x===w}"`)).join("")}</div>`:""}
      <small>${d?`${kwNaam(w)}: ${kwTel(w).open} van ${kwTel(w).n} geopend, ${kwTel(w).uit} tot het eind. Telt sinds 2 januari, alleen wie ingelogd is.`:KW.laadt?"Ophalen…":esc(KW.fout||"Ophalen…")}</small></header>
      <ol>${d&&w?rij():""}</ol></div>`; };
  const kijkNu=()=>{ const y=dlgV.querySelector("ol")?.scrollTop||0; dlgV.innerHTML=kijkHtml(); veegVel(); const l=dlgV.querySelector("ol"); if(l) l.scrollTop=y; };
  const openKijk=(w,van)=>{ maakDialogen(); KW.kies=w; dlgV.setAttribute("aria-label","Wie keek de Wrapped"); const al=dlgV.open; dlgV.innerHTML=kijkHtml(); if(!al) openDialoog(dlgV,van); veegVel(); dlgV.querySelector(".x").focus({preventScroll:true}); kijkLaad(!KW.d||Date.now()-KW.t>20000); };
  function week(g0){
    const moment=momentVan(g0), g=["live","deadline"].includes(moment)&&!eindig(g0)?R.gws.filter(x=>x<g0).sort((x,y)=>y-x)[0]??g0:g0;
    const s=R.prijzen(g).score.rij, r=s.find(x=>isIk(x.e)), plek=r&&1+s.filter(x=>x.v>r.v).length, klaar=eindig(g), t=rest(), n=klaar?schermen(g).length:0, bekeken=lees("awWrapped")[g], kop=[...orden(s.map(x=>x.e))].slice(0,5);
    const H=helft(), helftNieuw=helftNu(g)&&!lees("awWrapped").helft;
    const wie=namen(s.filter(x=>x.v===s[0]?.v).map(x=>x.e)), zelf=r?`Je werd ${plek}e met ${pt(r.v)}`:`${wie} won met ${pt(s[0]?.v??0)}`;
    const wrapped=klaar?knop("wrapped:"+g,`<b>Gameweek ${g}<br>Wrapped</b><span>${n} schermen <em>${bekeken?"Nog een keer":"Bekijk"}</em></span>${kop.map((e,i)=>foto("juich",e,"",`left:${12+i*19}%`)).join("")}`,"ing")
      :knop("blad:live/nu",`<b>Gameweek ${g}<br>is bezig</b><span>De Wrapped komt als alles vaststaat <em>Volg live</em></span>${kop.map((e,i)=>foto("juich",e,"",`left:${12+i*19}%`)).join("")}`,"ing");
    const wStrook=klaar?strookje("wrapped:"+g,kop.slice(0,2).map(mini).join(""),`Gameweek ${g} Wrapped`,zelf):"", hStrook=helftNu(g)?strookje("helft",H.stand.slice(0,2).map(x=>mini(x.e)).join(""),"De eerste helft Wrapped",`GW1 tot en met GW${H.L}`):"";
    const d=ik()&&(A.duels?.[g]||[]).find(q=>q.b&&q.gespeeld&&!q.voorlopig&&(isIk(q.a)||isIk(q.b))), tg=d&&String(isIk(d.a)?d.b:d.a), [x,y]=d?isIk(d.a)?[d.sa,d.sb]:[d.sb,d.sa]:[], uit=d&&(x>y?"Gewonnen van":x<y?"Verloren van":"Gelijk tegen");
    const duel=d?strookje(`duel:${ik()},${tg}|${g}`,mini(ik())+mini(tg),`${uit} ${N(tg)}`,`Je duel van GW${g}`,`${x}-${y}`):"";
    const plekTegel=r?knop("rang:score",`<b>${plek}e</b>van ${s.length}, met ${pt(r.v)}${klaar?"":" tot nu toe"}`):knop("rang:score",`<b>${s[0]?.v??"-"}</b>${wie} bovenaan`);
    const klok=`<div>${t?`<b data-vsaftel>${t}</b>tot GW${D.gw} sluit`:`<b>Op slot</b>de deadline van GW${D.gw} is geweest`}</div>`, blok=ik()?"":wieKaart("Dan zie je de week vanuit jouw kant."), onder=kijkStrook(g)+(appKaart()||seinKaart());
    const [links,rechts]=moment==="live"?[`<div id="nxweek">${weekHeld()}</div><div id="nxweeknu">${weekNu()}</div>`,`${L.wat(nuPaar().r.gw,true)}<div id="nxweeknet">${weekNet()}</div><div class="wk-rest">${blok}${hStrook}${wStrook}${stemkaart()}</div>`]
      :moment==="deadline"?[deadlineKaart(),`${blok}${klaarRijen()?"":stemkaart()}${hStrook}${wStrook}${duel}`]
      :moment==="terug"?[wrapped,`<div class="regel">${plekTegel}${knop("rang:score",`<b>${s[0]?.v??"-"}</b>was de hoogste score, van ${wie}`)}</div>${duel}${L.wat(g,false)}${blok}`]
      :[`${helftNieuw?helftKaart()+(wStrook||wrapped):wrapped+hStrook}<div class="regel">${plekTegel}${klok}</div>`,`${duel}${klaar?L.wat(g,false):""}${blok||klaarKaart()||stemkaart()}`];
    return `<div class="week" data-moment="${moment}"${moment==="live"?` data-nxgw="${nuPaar().r.gw}" id="nxweekvak"`:""}><div>${links}</div><div>${rechts}${onder}</div></div>`;
  }

  /* ── Duel ── */
  const T=o.teams.maakTeams({nieuw:()=>{ for(const [id,f] of [["nxraak",raak],["nxarena",arenaLive],["nxvs",vsBlad]]){ const el=document.getElementById(id), h=el&&f(); if(el&&el.innerHTML!==h) el.innerHTML=h; } weekZet(); L.teken(); P.teken(); X.teken(); H.teken(); stip(); vel(); },spelerFoto:o.spelerFoto,speelkans:id=>{ const x=o.regels.twijfels([{id}],D.twijfel)[0]; return x&&`Volgende ronde: ${x.t.replace(/kans$/,"kans om te spelen")}.`; },gebeurd,D,esc,knop,N,isIk,mini,shirtKleur:o.shirtKleur,kruis:svg(KRUIS),config:()=>o.stemMod().then(m=>m.config())});
  /* Er gebeurt iets met jouw team: een deuntje en een korte strook bovenin, over alles heen. */
  let strookKlok=0;
  function gebeurd(was,nu){
    const x=ik()&&o.teams.gebeurtenis(was,nu,ik()); if(!x||document.hidden) return; const goed=x.som>0||x.som===0&&x.l[0].d>0, b=x.l.find(q=>q.d>0===goed)||x.l[0], rest=new Set(x.l.filter(q=>q.id!==b.id).map(q=>q.id)).size;
    o.geluid.speelPunten(goed); try{ navigator.vibrate?.(goed?[20,50,20]:60); }catch{}
    let el=document.getElementById("nxtoast"); if(!el){ el=document.createElement("div"); el.id="nxtoast"; el.className="nx n-toast"; el.setAttribute("popover","manual"); el.setAttribute("role","status"); document.body.append(el); }
    el.innerHTML=knop(`speler:${b.id}|${nu.gw}`,`${T.hemd(b.t,"")}<span><b>${esc(o.teams.nieuwsZin(b))}</b><small>${rest?`En nog ${rest===1?"1 speler":`${rest} spelers`} van jou`:goed?"Punten voor jou":"Dat kost je punten"}</small></span><strong class="${goed?"n-op":"n-af"}">${x.som>0?"+":""}${String(x.som).replace("-","\u2212")}</strong>`,"");
    try{ el.hidePopover?.(); el.showPopover?.(); }catch{} el.classList.remove("n-weg"); clearTimeout(strookKlok); strookKlok=setTimeout(weg,6000);
  }
  const weg=()=>{ const el=document.getElementById("nxtoast"); if(!el) return; clearTimeout(strookKlok); el.classList.add("n-weg"); setTimeout(()=>{ try{ if(el.classList.contains("n-weg")) el.hidePopover?.(); }catch{} },250); };
  /* Staat het blad van een speler open als er punten binnenkomen, dan loopt het mee. */
  const vel=()=>{ const v=dlgV?.open&&dlgV.querySelector(".bl"), h=v&&T.kaartje(...ST.speler); if(!h||h===ST.velh) return; ST.velh=h; const y=v.querySelector(".knoppen").scrollTop, f=dlgV.contains(document.activeElement); dlgV.innerHTML=h; dlgV.querySelector(".bl").classList.add("n-stil"); veegVel(); terugpijl(); dlgV.querySelector(".knoppen").scrollTop=y; if(f) dlgV.querySelector(".x").focus({preventScroll:true}); };
  const L=o.tijdlijn.maakTijdlijn({nieuw:()=>{ X.teken(); weekZet(); if(document.getElementById("nxruil")) P.teken(); },naarLijn:()=>o.naar("live","lijn"),tegen:g=>{ const r=X.ronde(), p=r&&r.gw===g&&r.paren.find(q=>q.some(isIk)); return p?p.find(e=>!isIk(e)):null; },esc,knop,N,isIk,mini,T,ik,ingelogd:()=>inlog.ingelogd(),inlog:()=>inlog.open(),stemMod:o.stemMod,rustig:()=>rustig.matches,saldo:(e,gw)=>P.saldo(e,gw),
    tipWeg:()=>bewaar("awTip",{weg:1}),
    tip:()=>{ const m=o.meld(); if(lees("awTip").weg||m?.aan) return null; if(m?.kan) return {kop:"Hoor wie er op jou reageert",tekst:"En wie je inhaalt, en hoe je aanvoerder het doet.",knop:"Zet aan",doe:"seinnu"};
      return !o.toestel.kanMelden()&&o.toestel.kanInstalleren()?{kop:"Hoor wie er op jou reageert",tekst:"Zet de app op je beginscherm, dan kan hij je een seintje geven.",knop:"Hoe dan?",doe:"app"}:null; },
    iconen:{kruis:svg(KRUIS),links:svg(LINKS),rechts:svg(RECHTS),deel:svg(DEEL),lach:svg("M20.500 11.200A8.700 8.700 0 1 1 12.800 3.500M8.700 14.200c.8 1.200 1.900 1.800 3.300 1.800s2.500-.6 3.300-1.800M9.200 9.600h.01M14.800 9.600h.01M19 2.500v5M16.500 5h5")}});
  const P=o.ploeg.maakPloeg({D,R,T,esc,knop,N,isIk,ik,mini,foto,teams:o.teams,ronde:()=>V().gw??null,tegen:()=>tegenNu(),reactie:s=>L.los(s),iconen:{kruis:svg(KRUIS),links:svg(LINKS),rechts:svg(RECHTS)}});
  /* Tegen wie speel je in de ronde die loopt of eraan komt? */
  const tegenNu=()=>{ const p=ik()&&paren().find(q=>isIk(q.a)||isIk(q.b)); return p?String(isIk(p.a)?p.b:p.a):null; };
  const X=o.live.maakLive({T,L,P,knop,N,isIk,ik,mini,esc,foto,kleuren:(a,b)=>kleuren(a,b),teams:o.teams,rustig:()=>rustig.matches,iconen:{rechts:svg(RECHTS)},ronde:()=>{ const g=uitslagGw(); return {gw:V().gw,paren:paren(),vorige:g&&{gw:g,paren:A.duels[g].filter(d=>d.b&&d.gespeeld)}}; },
    klaar:g=>{ const t=rest(); return `<section class="lv-rust"><h3>GW${g} zit erop</h3><p>${t?`De deadline van GW${D.gw} is ${tijd()}. Daarna loopt hier alles weer live mee.`:`GW${D.gw} gaat zo beginnen.`}</p>${eindig(g)?knop("wrapped","Bekijk de Wrapped","n-wit"):""}</section>`; }});
  const SD=o.stand.maakStand({A,knop,svg,mini,foto,N,isIk,esc,rustig:()=>rustig.matches,iconen:{links:LINKS,rechts:RECHTS,kruis:KRUIS,op:"M12 19V5.500M6 11.500l6-6 6 6",neer:"M12 5v13.500M6 12.500l6 6 6-6"}});
  const openArenaMan=(e,van)=>{ maakDialogen(); dlgV.setAttribute("aria-label",`${N(e)} in de Arena`); dlgV.innerHTML=SD.man(e); openDialoog(dlgV,van); veegVel(); dlgV.querySelector(".x").focus({preventScroll:true}); };
  const H=o.duel.maakDuel({T,knop,N,mini,esc,kleuren:(a,b)=>kleuren(a,b),analyse:(...x)=>analyse(...x),teams:o.teams,iconen:{kruis:svg(KRUIS),rechts:svg(RECHTS)}});
  /* De stip bij Live in de menubalk: er wordt nu gespeeld. */
  const stip=()=>{ const el=document.querySelector(".nx-nav .nv-live"), g=X.ronde(), aan=!!g&&T.actief(g.gw); el?.classList.toggle("n-aan",aan); };
  /* Tijdlijn en stand, met op de computer het gekozen team ernaast. */
  const naastTeam=(h,k)=>`<div class="nx tl-twee n-${k}"><div>${h}</div>${P.kan()?`<section id="nxploeg" class="pl-los" aria-label="Team van de manager">${P.pagina(false)}</section>`:""}</div>`;
  /* Analyse: ieders team, twee managers naast elkaar, en alle transfers. */
  const vsPaar=()=>{ const E=R.es(R.laatste); let [a,b]=ST.vs||[ik(),tegenNu()]; if(!a||!b||!E.includes(a)||!E.includes(b)){ const p=paren()[0]; [a,b]=p?[String(p.a),String(p.b)]:[E[0],E[1]]; } return [a,b]; };
  const kiesMan=(k,e,ander)=>`<label>${N(e)}${svg(OMLAAG,"nx-weg")}<select data-nxkies="${k}" aria-label="${k?"Tweede":"Eerste"} manager">${[...R.es(R.laatste)].sort((x,y)=>N(x).localeCompare(N(y))).filter(x=>x!==ander).map(x=>`<option value="${x}"${x===e?" selected":""}>${N(x)}</option>`).join("")}</select></label>`;
  function vsBlad(){
    const [a,b]=vsPaar(); if(!a||!b) return `<p class="n-vp">Vergelijken kan na de eerste gameweek.</p>`; const gw=V().gw||R.laatste, S=T.lees(a,b,gw), [ca,cb]=kleuren(a,b), t=S&&["bezig","klaar"].includes(S.fase);
    return `<section class="vg-kop du-kies" style="--a:${ca};--b:${cb}"><div class="vg-w">${foto("staand",a)}${foto("staand",b)}${t?`<p><b class="${S.a.nu<S.b.nu?"n-min":""}">${S.a.nu}</b><i></i><b class="${S.b.nu<S.a.nu?"n-min":""}">${S.b.nu}</b><small>GW${gw}</small></p>`:`<p><em>vs</em><small>GW${gw}</small></p>`}</div><div>${kiesMan(0,a,b)}<span>tegen</span>${kiesMan(1,b,a)}</div>${knop(`duel:${a},${b}|${gw}`,"Zet de teams naast elkaar","n-wit",'aria-haspopup="dialog"')}</section><div class="vg-lijf">${analyse(a,b,gw,S,true)}</div>`;
  }
  const analyseBlad=sub=>sub==="vergelijk"?`<div class="nx smal n-vg" id="nxvs" data-nxgw="${V().gw||""}">${vsBlad()}</div>`:sub==="transfers"?`<div class="nx n-tr" id="nxruil" data-nxgw="${V().gw||""}">${P.transfers()}</div>`
    :`<div class="nx tl-twee n-teams"><div class="n-breed"><div id="nxploegen">${P.lijst()}</div></div>${P.kan()?`<section id="nxploeg" class="pl-los n-altijd" aria-label="Team van de manager">${P.pagina(false)}</section>`:`<p class="n-vp">De teams verschijnen na de eerste gameweek.</p>`}</div>`;
  const live=sub=>sub==="lijn"?naastTeam(L.lijn(),"lijn"):sub==="stand"?naastTeam(`<div class="n-sub klein" role="group" aria-label="Welke stand">${[["week","De week"],["arena","Arena nu"]].map(([k,t])=>knop("lvstand:"+k,t,"",`aria-pressed="${ST.stand===k}"`)).join("")}</div>${ST.stand==="arena"?`<div id="nxarena">${arenaLive()}</div>`:`<div id="nxploegen">${P.lijst()}</div><p class="lv-u">Een geel blokje speelt nu, een open blokje moet nog.</p>`}`,"stand"):X.blad(sub);
  const openSpeler=(arg,van)=>{ const id=arg.split("|"), h=T.kaartje(...id); if(!h) return; ST.speler=id; maakDialogen(); const pl=dlgV.open&&dlgV.querySelector(".plvel"), y=pl?pl.querySelector(".pl-lijf").scrollTop:0; dlgV.setAttribute("aria-label","Punten van deze speler"); dlgV.innerHTML=ST.velh=h; if(dlgV.open&&pl) ST.naarTeam=y; else if(!dlgV.open){ ST.naarTeam=null; openDialoog(dlgV,van); } veegVel(); terugpijl(); dlgV.querySelector(".x").focus({preventScroll:true}); };
  /* Kwam je van een team, dan brengt sluiten je daar weer terug, op dezelfde plek. */
  const terugpijl=()=>{ const x=ST.naarTeam!=null&&dlgV.querySelector(".x"); if(x){ x.innerHTML=svg(LINKS); x.setAttribute("aria-label","Terug naar het team"); } };
  /* Het duel is een eigen scherm over de app heen. */
  const openDuel=(a,b,gw,van)=>{ const r=X.ronde(), g=+gw||r?.gw||V().gw||R.laatste, rij=(g===r?.gw?X.reeks(r):g===V().gw?X.reeks({paren:paren().map(p=>[String(p.a),String(p.b)])}):(A.duels?.[g]||[]).filter(d=>d.b).map(d=>[String(d.a),String(d.b)])).map(q=>isIk(q[1])?[q[1],q[0]]:q); let p=rij.find(q=>q.includes(a)&&q.includes(b))||(isIk(b)?[b,a]:[a,b]);
    maakDialogen(); ST.wk=null; H.zet({a:p[0],b:p[1],gw:g,reeks:rij,ver:false,zicht:"veld"}); if(dlgD.open){ H.teken(); T.ververs(); L.ververs(); return; } dlgD.innerHTML=H.html(); openDialoog(dlgD,van); dlgD.querySelector('[data-nx="du-dicht"]').focus({preventScroll:true}); T.ververs(); };
  const sluitDuel=()=>sluitDialoog(dlgD,dlgD.querySelector(".du"));
  const poster=(a,b,gw,d,onder,attr="",deel="")=>{ const id=`${a}-${b}${gw||"x"}${d?"u":""}`, uit=d&&!d.voorlopig&&d.winnaar;
    const kant=(e,r)=>{ const pose=uit?(d.winnaar===e?"juich":"verlies"):null; return `<div class="mp-kant ${r?"r":"l"}${uit&&d.winnaar!==e?" ver":""}${pose?` pose ${pose}`:""}">${pose?`<span class="aw-foto mp-foto">${foto(pose,e)}</span>`:o.awVs(e,r?"l":"r","mp-foto",true)}</div>`; };
    return `<figure class="md-hero mp${o.posterKlasse(id)}" id="mdhero" data-md="${id}" ${attr}><div class="mp-poster"><span class="mp-bg"></span><span class="mp-scherf l"></span><span class="mp-scherf r"></span><span class="mp-licht"></span>
      <span class="mp-kop" aria-hidden="true">${gw?`<small>Matchday</small><b>${gw}</b>`:"<small>Onderling</small>"}</span>${kant(a,false)}${kant(b,true)}
      <span class="mp-rook" aria-hidden="true"><svg width="0" height="0" focusable="false"><filter id="mprook" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".012 .03" numOctaves="4" seed="7"/><feColorMatrix values="0 0 0 0 .86  0 0 0 0 .8  0 0 0 0 .95  0 0 0 -1.5 1.25"/><feGaussianBlur stdDeviation="2"/><feComposite in2="SourceGraphic" operator="in"/></filter></svg><i></i></span><span class="mp-vig"></span>${onder}${deel}</div></figure>`; };
  const uitslagGw=()=>{ const g=Object.keys(A.duels||{}).map(Number).filter(x=>(A.duels[x]||[]).some(d=>d.b&&d.gespeeld)).sort((x,y)=>y-x)[0]; return g??null; };
  /* Twee clubkleuren die je uit elkaar houdt, ook als ze voor dezelfde club zijn of allebei voor een rode. */
  const kleuren=(a,b)=>{ const c=e=>AWMAN[e]?.[1], kl=e=>DUELKLEUR[c(e)]||"#b98cff", rood=e=>["mun","liv","ars"].includes(c(e)); return [kl(a),kl(a)===kl(b)||rood(a)&&rood(b)?DUELTWEE[c(b)]||"#5b3a86":kl(b)]; };
  /* Alles over een duel wat niet op het veld past: wie maakt het verschil, de keuzes, het verloop en hoe het dit seizoen ging. */
  function analyse(a,b,gw,S,los=false){
    const X=R.duel(a,b,ik()), [ca,cb]=kleuren(a,b), stijl={[a]:ca,[b]:cb}, verloop=L.duel(a,b,gw);
    const anders=los?"":`<section class="blk du-kies"><h3>Vergelijk twee anderen</h3><div>${kiesMan(0,a,b)}<span>tegen</span>${kiesMan(1,b,a)}</div></section>`;
    if(!X) return `<p class="n-vp">Van deze twee zijn nog geen gezamenlijke weken bekend.</p>${anders}`;
    const nm=e=>isIk(e)?"jij":N(e), Nm=e=>isIk(e)?"Jij":N(e), van=e=>isIk(e)?"jou":N(e), cl=(x,y)=>x<y?"n-min":"";
    const rij=(t,x,y,om,fm=v=>v)=>x==null||y==null?"":`<div><span class="${om?cl(y,x):cl(x,y)}">${fm(x)}</span><small>${t}</small><span class="${om?cl(x,y):cl(y,x)}">${fm(y)}</span></div>`;
    const ar=e=>(A.tabel||[]).find(r=>String(r.entry)===e), rec=r=>`${r.w}-${r.g}-${r.v}`, ra=ar(a), rb=ar(b), on=((A.onderling||{})[a]||{})[b], gesp=on&&on.w+on.g+on.v;
    const wa=X.linies.filter(l=>l.a>l.b), wb=X.linies.filter(l=>l.b>l.a), beter=(e,l)=>l.length?`${Nm(e)} ${isIk(e)?"bent":"is"} sterker ${lijstje(l.map(x=>x.z))}.`:"";
    const lijn=(e,v,c)=>`<ul style="--c:${c}"><li>${N(e)}</li>${v.slice(0,4).map(p=>`<li><span>${esc(p.n)}<small>${p.weken===1?"1 week":p.weken+" weken"} opgesteld</small></span><b>${p.pt}</b></li>`).join("")}${v.length>4?`<li class="r0">en nog ${v.length-4}</li>`:""}</ul>`;
    const D2=X.weken.map(w=>w.a.score-w.b.score), mx=Math.max(1,...D2.map(Math.abs)), nW=X.weken.length, wi=X.weken.findIndex(w=>w.g===ST.wk), wx=wi<0?nW-1:wi, W=X.weken[wx];
    const vs=X.verschil, nv=vs.a.length+vs.b.length, H=X.hoger, [h,l,hn]=H.a>=H.b?[a,b,H.a]:[b,a,H.b], rt=X.route;
    const wk=(p,q)=>`<span class="${cl(p.score,q.score)}"><b>${p.score}</b>${p.cap?`${esc(p.cap)} ${p.capPt}`:""}</span>`;
    /* Zolang de teams van deze week niet bekend zijn: wie het verschil maakte in de laatste weken. */
    const oud=nv?`<section class="blk"><h3>${nv===1?"1 speler maakt":nv+" spelers maken"} het verschil</h3><p>Zij stonden in GW${R.laatste} bij maar één van deze twee teams in de basis. Je ziet de punten die ze in de laatste ${Math.min(4,nW)} weken echt voor dat team pakten.</p><div class="xi">${lijn(a,vs.a,ca)}${lijn(b,vs.b,cb)}</div></section>`:"";
    const [t,u]=S?T.kop(S):["",""];
    return `${t?`<div class="du-kop2"><h3>${t}</h3>${u?`<p>${u}</p>`:""}</div>`:""}${S?T.verschilBlok(S,stijl,oud):""}${verloop}${S?T.profielen(S,stijl):""}
      <section class="blk"><h3>Dit seizoen</h3><div class="tape">${rij("Totaalstand",X.a.plek,X.b.plek,1,v=>v+"e")}${rij("Gemiddeld",X.a.gem,X.b.gem,0,komma)}${rij(`GW${R.laatste}`,X.a.laatst,X.b.laatst)}${rij("Beste week",X.a.beste,X.b.beste)}${ra&&rb&&A.laatste_gw>=(A.start_gw||1)?`<div><span class="${cl(ra.punten,rb.punten)}">${rec(ra)}</span><small>Arena</small><span class="${cl(rb.punten,ra.punten)}">${rec(rb)}</span></div>`:""}${gesp?`<div><span class="${cl(on.w,on.v)}">${on.w}</span><small>Onderlinge zeges</small><span class="${cl(on.v,on.w)}">${on.v}</span></div>`:""}</div></section>
      <section class="blk d-wk"><h3>${H.a===H.b?`Gelijk, ${H.a} om ${H.b}`:`${N(h)} was ${hn} keer beter`}</h3><p>${H.a===H.b?`${Nm(a)} en ${nm(b)} scoorden allebei in ${H.a} van de ${nW} weken meer.`:`${Nm(h)} scoorde in ${hn} van de ${nW} weken meer dan ${nm(l)}.`}${H.gelijk?` ${keer(H.gelijk)} was het gelijk.`:""} Tik op een week voor de aanvoerders.</p><div class="wkn">${D2.map((d,i)=>knop("wk:"+X.weken[i].g,`<i class="${d>=0?"bo":"n-on"}" style="--c:${d>0?ca:d<0?cb:"#fff"};height:${d?Math.max(3,Math.round(Math.abs(d)/mx*62)):3}px"></i>${(nW<14||i%3===0||i===wx)&&!(i!==wx&&Math.abs(i-wx)===1&&nW>=14)?`<small>${X.weken[i].g}</small>`:""}`,"",`aria-pressed="${i===wx}" aria-label="GW${X.weken[i].g}: ${X.weken[i].a.score} tegen ${X.weken[i].b.score}"`)).join("")}</div><p class="leg"><span style="--c:${ca}"><i></i>${N(a)} beter</span><span style="--c:${cb}"><i></i>${N(b)} beter</span></p><div class="wkd" role="status">${wk(W.a,W.b)}<span>GW${W.g}</span>${wk(W.b,W.a)}</div></section>
      <section class="blk d-lin"><h3>${wa.length}-${wb.length} op de linies</h3><p>${[beter(a,wa),beter(b,wb)].filter(Boolean).join(" ")} Dit zijn de punten van de laatste ${X.vijf===1?"week":X.vijf+" weken"}. Bij de aanvoerder tellen alleen de extra punten.</p>${X.linies.map(q=>`<div class="lin"><small>${q.t}</small><b class="${cl(q.a,q.b)}">${q.a}</b><div><i style="flex:${Math.max(q.a,1)};background:${ca}" class="${q.a<q.b?"zw":""}"></i><i style="flex:${Math.max(q.b,1)};background:${cb}" class="${q.b<q.a?"zw":""}"></i></div><b class="${cl(q.b,q.a)}">${q.b}</b></div>`).join("")}</section>
      ${rt?`<section class="blk d-route"><h3>Zo ${isIk(rt.voor)?"win jij":"wint "+N(rt.voor)} van ${van(rt.tegen)}</h3><p>${rt.t}. In ${rt.p.n} weken pakte ${rt.o} van ${van(rt.voor)} meer punten dan ${rt.o==="het middenveld"?"dat":"die"} van ${N(rt.tegen)}. ${isIk(rt.voor)?"Je":N(rt.voor)} won toen ${rt.p.w?keer(rt.p.w):"nooit"}${rt.p.g?`, speelde ${keer(rt.p.g)} gelijk`:""} en verloor ${rt.p.v?keer(rt.p.v):"nooit"}. In de andere ${rt.q.n} weken won ${isIk(rt.voor)?"je":N(rt.voor)} ${rt.q.w?"maar "+keer(rt.q.w):"nooit"}.</p></section>`:""}
      ${anders}`;
  }

  /* ── Beker ── */
  function beker(){
    const B=R.beker(); if(!B) return `<p class="vkop">Arena-beker</p><p class="n-vp">De beker heeft precies 10 managers nodig met een afgeronde gameweek.</p>`;
    const S=e=>e?`<span class="${isIk(e)?"n-ik":""}">${mini(e)}${N(e)}</span>`:"<span><i></i>?</span>";
    const P=p=>`<div class="paar">${[p.a,p.b].map((e,i)=>e&&p.w?`<span class="${isIk(e)?"n-ik":""}${p.w!==e?" uitg":""}">${mini(e)}${N(e)} ${i?p.sb:p.sa}</span>`:S(e)).join("")}</div>`, vakje='<div class="paar n-leeg"><span><i></i>?</span><span><i></i>?</span></div>';
    const r=B.rondes, kol=[P(r[0][0])+vakje+P(r[0][1])+vakje,r[1].map(P).join(""),r[2].map(P).join(""),r[3].map(P).join("")];
    const vr=B.volgorde.slice(6), weg=ik()?B.weg(ik()):[], uit=weg.find(w=>w.w&&w.w!==ik());
    return `<p class="vkop">Arena-beker</p><p class="n-vp">${B.winnaar?`${N(B.winnaar)} wint de beker!`:`Eén duel per ronde. Verlies je, dan lig je eruit. ${B.vast?"Het schema staat vast.":"Dit is het schema als de beker nu zou beginnen."}`}</p>
      <div class="duo2"><div><div class="bkop">${B.namen.map(([t,g])=>`<span>${t.replace("finale","").replace("Finale","Finale").trim()||t}<small>GW${g}</small></span>`).join("")}</div><div class="beker">${kol.map(k=>`<div>${k}</div>`).join("")}</div></div>
      <div>${weg.length?`<section class="blk"><h3>${uit?"Jouw beker":"Jouw weg naar de finale"}</h3><ul class="wegen">${weg.map(w=>`<li><small>${w.t}</small>${w.wie.length>4?`${lijstje(w.wie.slice(0,3).map(N))} of ${w.wie.length-3} anderen`:w.wie.map(mini).join("")+w.wie.map(N).join(w.wie.length>2?", ":" of ")}${w.w?`<b>${w.w===ik()?"door":"uitgeschakeld"}</b>`:""}</li>`).join("")}</ul></section>`:""}
      <section class="blk"><h3>Waarom een voorronde?</h3><p>In een kwartfinale passen 8 managers en we zijn met 10. De top 6 van de totaalstand is daarom meteen door. ${lijstje(vr.map((e,i)=>`${N(e)} (${7+i}e)`))} spelen om de laatste 2 plekken.</p></section>
      ${hoe("Hoe werkt de beker?","De totaalstand na GW19 bepaalt het schema. Hoe hoger je staat, hoe lager je eerste tegenstander.","Je FPL-score van die week telt, na aftrek van strafpunten. Chips mag je gewoon inzetten.","Is het gelijk? Dan wint wie de meeste punten met de aanvoerder haalde. Is dat ook gelijk, dan gaat de hoogste in de totaalstand door.","Een bekerduel staat los van je gewone Arena-duel van die week.")}</div></div>`;
  }

  /* ── Records ── */
  function records(){
    const R8=R.records(); if(!R8.length) return `<p class="n-vp">Records verschijnen na de eerste afgeronde gameweek.</p>`;
    const wie=r=>{ const es=[...new Set(r.wie.map(w=>w.e))], g=[...new Set(r.wie.map(w=>w.g).filter(Boolean))], sp=[...new Set(r.wie.map(w=>w.sp).filter(Boolean))], w0=r.wie[0];
      const n=es.length>3?`${es.length} managers`:lijstje(orden(es).map(N));
      return r.k==="verschil"?`${n} op ${lijstje(w0.op.map(N))}, GW${w0.g}`:r.k==="zeges"?n:`${n}${sp.length===1?`, ${esc(sp[0])} in`:","} ${g.length>2?`${g.length} weken`:lijstje(g.map(x=>"GW"+x))}`; };
    const rc=(r,i)=>{ const es=orden([...new Set(r.wie.map(w=>w.e))]); return `<div class="rc${i?"":" gr"}"><p>${r.t}</p>${es.length<3||!i?foto(i?"mini":"juich",es[0]):""}<strong>${r.v}</strong><span>${wie(r)}</span>${r.nieuw?`<em>Nieuw in GW${R.laatste}</em>`:r.bijna?`<em>GW${R.laatste}: ${namen(r.bijna.wie,2)} kwam${r.bijna.wie.length>1?"en":""} ${pt(r.bijna.af)} tekort</em>`:""}</div>`; };
    const E=ranglijst("rivaal"), mijn=ik(), ri=mijn&&R.rivaal(mijn), top=ranglijst("blind")[0], be=mijn&&R.blind(mijn)?mijn:top?.e, bl=be&&R.blind(be);
    const re=ri?mijn:E[0]?.e, rx=re&&R.rivaal(re), rw=rx?rx.wie.slice(0,2):[];
    const half=(e,links,vol)=>`<div class="half" style="${links?"left":"right"}:0;width:${vol?100:50}%;background:linear-gradient(${links?"#2b63a8,#0d2342":"#a01f33,#3b0913"})">${foto("juich",e,"","height:215px;left:50%;translate:-50%;bottom:52px")}</div>`;
    return `<p class="n-vp">Alles van dit seizoen, tot en met GW${R.laatste}. Sneuvelt er een record, dan licht het die week op.</p><div class="recs">${R8.map(rc).join("")}</div>
      <div class="kaart2">${rx?kaart("rivaal","riv",`<h3>Aartsrivaal</h3>${rw.map((e,i)=>half(e,!i,rw.length===1)).join("")}${voet(ri?namen(rx.wie):`${namen(rx.wie)} voor ${N(re)}`,`${rx.wie.length>1?(rx.wie.length===2?"Allebei":"Allemaal")+" in":"Scoorde in"} ${rx.v} van de ${rx.van} weken meer dan ${ri?"jij":N(re)}.`)}`):""}
${bl?kaart("blind","lief",`<h3>Blinde liefde</h3>${shirt(bl.n,bl.laag+"x",bl.t)}${foto("verlies",be)}${voet(`${N(be)} en ${esc(bl.n)}`,`${isIk(be)?"Je stelde hem":"Opgesteld:"} ${bl.keer} keer${isIk(be)?" op":""}. In ${bl.laag} van die weken pakte hij 2 punten of minder.`)}`):""}</div>`;
  }

  /* ── Gameweek Wrapped ── */
  function schermen(g){
    const P=R.prijzen(g), E=R.es(g), n=E.length, S=[], me=ik()&&R.van(g,ik())?ik():null, rij=(k,e)=>P[k].rij.find(r=>r.e===e), D1=x=>`style="--d:${x}s"`;
    const tel=(v,ms=900,na=0)=>`<span data-tel="${v}" data-ms="${ms}" data-na="${na}">${v}</span>`;
    const dt=(k,d)=>`<button type="button" class="dt n-ins" style="--d:${d}s" data-nx="rang:${k}">${svg(RANG)}Hele stand</button>`;
    const on=(b,p,j,k,d=.6)=>`<div class="n-on"><b class="n-ins" ${D1(d)}>${b}</b>${p?`<p class="n-ins" ${D1(d+.12)}>${p}</p>`:""}${j&&me?`<p class="jij n-ins" ${D1(d+.24)}>${j}</p>`:""}${k?dt(k,d+.36):""}</div>`;
    const vv=(c,t)=>`<div class="n-vv" style="--g:${c}${t?`;top:${t}`:""}"></div>`, zet=(bg,h)=>S.push([bg,h]);
    const plekN=(k,e)=>1+P[k].rij.findIndex(r=>r.v===rij(k,e)?.v), figs=(l,soort,h,b,d,k="n-op")=>{ l=orden(l).slice(0,3); const xs=[[50],[28,72],[19,50,81]][l.length-1]||[]; return l.map((e,i)=>foto(soort,e,k,`height:min(${l.length>1?h-4:h}cqh,100cqh - ${b+260}px,${l.length>1?84:150}cqw);left:${xs[i]}%;translate:-50%;bottom:${b}px;z-index:3;--d:${(d+i*.12).toFixed(2)}s`,N(e))).join(""); };
    const s=P.score.rij, max=Math.max(...s.map(r=>r.v)), top=s.filter(r=>r.v===max).length, bes=R.beslisser(g), TIEN=["","Eén","Twee","Drie","Vier","Vijf","Zes","Zeven","Acht","Negen","Tien"];
    const E10=orden(E).slice(0,10), voor=E10.filter((_,i)=>i>=5), achter=E10.filter((_,i)=>i<5);
    zet("#6a0c78",`<div class="rug2" style="color:#8a2a99"><i class="druk" style="margin-top:88px">GAMEWEEK</i><em class="druk" ${D1(.15)}>${g}</em></div><div class="gr">${[...voor.map((e,i)=>[e,0,14+i*18]),...achter.map((e,i)=>[e,1,10+i*20])].map(([e,v,x],i)=>foto("juich",e,"n-op",`left:${x}%;translate:-50%;height:33cqh;bottom:${v?"120px":"calc(150px + 13cqh)"};--d:${(.45+i*.06).toFixed(2)}s`)).join("")}</div>${vv("#37003c")}${on(`${TIEN[n]||n} teams, ${top===1?"één winnaar":(TIEN[top]||top).toLowerCase()+" winnaars"}`,`Tik rechts om te beginnen.${bes?" Aan het eind zie je wie de week echt besliste.":""}`,"",null,1)}`);
    if(me){ const r=rij("score",me), gem=s.reduce((t,x)=>t+x.v,0)/s.length, sch=max*1.22, t=rij("transfer",me), pl=plekN("score",me);
      zet("#5a0a66",`<h2>Jouw week</h2><div class="staaf"><div class="gem n-ins" style="bottom:${(gem/sch*100).toFixed(1)}%;--d:1s"><span>${Math.round(gem)} gemiddeld</span></div>${s.map((x,i)=>`<div class="groei${x.e===me?" n-ik":""}" style="height:${(Math.max(1,x.v)/sch*100).toFixed(1)}%;--d:${((s.length-1-i)*.07).toFixed(2)}s">${x.e===me?`<img class="n-ins" ${D1(1)} src="img/mini/${me}.webp" alt="">`:""}</div>`).join("")}</div><div class="n-on"><b>${tel(r.v,1100)} punten</b><p class="n-ins" ${D1(.9)}>Je werd ${pl}e van de week.${t&&t.v?` Je transfer${(t.x?.paren||[]).length>1?"s":""} ${t.v>0?`leverde${(t.x?.paren||[]).length>1?"n":""} ${pt(t.v)} op`:`kostte${(t.x?.paren||[]).length>1?"n":""} je ${pt(-t.v)}`}.`:""}</p>${dt("score",1.1)}</div>`); }
    { const w=orden(P.bandfout.win); if(w.length&&w.length<n){ const c=e=>R.van(g,e).picks.find(p=>p.cap), caps=[...new Map(w.map(e=>[c(e)?.id,c(e)])).values()].filter(Boolean), een=caps.length===1, alle=new Set(E.map(e=>c(e)?.id)).size===1, l=w.slice(0,3), ordn=l.length===3?[[l[1],22,0,3],[l[0],50,1,2],[l[2],80,0,1]]:l.length===2?[[l[0],29,1,2],[l[1],72,1,1]]:[[l[0],50,1,1]], ikr=me&&rij("bandfout",me), kop=een?caps[0].n:"Raak";
      zet("#5a0a66",`<h2>Perfecte kapitein</h2><div class="rug2"><i class="druk" style="font-size:min(19cqw,${Math.round(125/Math.max(5,kop.length))}cqw)">${esc(kop).toUpperCase()}</i><em class="druk" ${D1(.12)}>${een?caps[0].pt:w.length}</em></div><div class="gr">${ordn.map(([e,x,h,z],i)=>foto("cap",e,"n-op",`left:${x}%;translate:-50%;height:${h?53:49}cqh;bottom:108px;z-index:${z};--d:${(.25+i*.15).toFixed(2)}s`,N(e))).join("")}</div>${vv("#2b0034","52%")}${on(w.length>3?`${w.length} keer raak`:lijstje(w.map(N)),alle?`Iedereen koos ${esc(caps[0].n)}, maar alleen bij ${w.length>1?"hen":"dit team"} was hij de beste van het elftal.`:`${w.length>3?lijstje(w.map(N))+". ":""}Met de beste speler van het elftal als aanvoerder.`,ikr?(ikr.v===0?"Jij zat er ook bij.":`Jij miste ${pt(ikr.v)}${ikr.x?.speler?.n?`: ${esc(ikr.x.speler.n)} had er ${ikr.x.speler.pt}`:""}.`):"","bandfout")}`); } }
    { const w=orden(P.coach.win); if(w.length&&w.length<n){ const r=rij("coach",w[0]), ikr=me&&rij("coach",me), l=P.coach.rij.at(-1);
      zet("#0d3b2a",`<h2>Perfecte opstelling</h2><div class="veld jx" style="inset:92px 20px calc(130px + 38cqh)">${veld(r.xi,{ys:[89,64,38,13],anim:1})}</div>${figs(w.slice(0,1),"juich",38,130,1.1)}${vv("#082519")}${on(r.v===0?`${namen(w,2)}, foutloos`:`${namen(w,2)}, dichtbij`,r.v===0?"Geen enkele wissel met de bank had meer punten opgeleverd.":`Niemand was foutloos. Hier bleven maar ${pt(r.v)} liggen.`,!ikr?"":w.includes(me)?`Dat ben jij. ${N(l.e)} liet ${pt(l.v)} liggen.`:`Jij liet ${pt(ikr.v)} liggen.`,"coach",1.2)}`); } }
    { const w=orden(P.muur.win); if(w.length&&P.muur.ver.length){ const r=rij("muur",w[0]), li=[...(r.x?.linie||[])].sort((x,y)=>y.pt-x.pt), ikr=me&&rij("muur",me);
      zet("#2a0b3c",`<h2>De Muur</h2><div class="st">${muur(stenen(li,r.v),14,1)}</div>${figs(w,"juich",52,150,1.7)}${vv("#1c0528")}<div class="n-on"><b>${namen(w,2)}, ${tel(r.v,1900,150)}</b><p class="n-ins" ${D1(.4)}>Elke steen is een punt van keeper en verdediging.${li[0]?` ${esc(li[0].n)} legde er ${li[0].pt}.`:""}</p>${ikr&&!w.includes(me)?`<p class="jij n-ins" ${D1(.55)}>Jouw muur: ${ikr.v} stenen, goed voor plek ${plekN("muur",me)}.</p>`:""}${dt("muur",.9)}</div>`); } }
    { const w=orden(P.gok.win); if(w.length){ const r=rij("gok",w[0]), zelfde=new Set(w.map(e=>rij("gok",e).sp?.id)).size===1;
      zet("#0d0713",`<h2>Beste gok</h2><div class="kegel aanl"></div><div class="lamp">${Array.from({length:n},(_,i)=>`<u class="${i>=r.bezit?"n-dim":""}"${i>=r.bezit?` ${D1((.5+(n-1-i)*.17).toFixed(2))}`:""}></u>`).join("")}</div>${figs(w,"juich",48,140,0,"aanl")}${vv("#0d0713")}${on(`${namen(w)} gokte${w.length>1?"n":""} goed`,zelfde?`${r.bezit===w.length?`Alleen ${w.length>1?"zij hadden":"dit team had"} ${esc(r.sp.n)}`:`Maar ${r.bezit} van de ${n} hadden ${esc(r.sp.n)}`}, en die pakte ${pt(r.v)}.`:`Met ${lijstje([...new Set(w.map(e=>esc(rij("gok",e).sp.n)))])}, elk ${pt(r.v)}.`,w.includes(me)?"Jij zag het aankomen.":"","gok",2.1)}`); } }
    { const w=orden(P.transfer.win); if(w.length){ const r=rij("transfer",w[0]), ps=r.x?.paren||[], som=k=>ps.reduce((t,p)=>t+(p[k]||0),0), ikr=me&&rij("transfer",me), pl=ikr&&plekN("transfer",me);
      zet("#4b0a56",`<h2>Transferslag</h2><div class="wis druk"><div class="u"><strong>${tel(som("uit_pt"),500,300)}</strong>${somNaam(ps.map(p=>p.uit))}</div><div class="n-n"><strong>${tel(som("in_pt"),900,900)}</strong>${somNaam(ps.map(p=>p.in))}</div></div>${figs(w,"juich",54,140,.5)}${vv("#2b0034")}${on(`${namen(w,2)}, ${plus(r.v)}`,`De beste wissel van de week.${r.x?.straf?` Met ${r.x.straf} strafpunten eraf.`:""}`,!ikr?"Jij deed niets.":w.includes(me)?"Goed gezien.":`Jij werd ${pl===2?"tweede":pl===3?"derde":pl+"e"} met ${plus(ikr.v)}.`,"transfer",1.5)}`); } }
    { const w=orden(P.bank.ver); if(w.length&&rij("bank",w[0]).v>0){ const r=rij("bank",w[0]), l=R.van(g,w[0]).picks.filter(p=>!p.basis).sort((x,y)=>y.pt-x.pt), ikr=me&&rij("bank",me);
      zet("#241a2b",`<h2>Bankdrama</h2><div class="dug">${l.map((p,i)=>`<div class="zak${i?"":" h"}" ${D1((.9-i*.2).toFixed(1))}><strong>${p.pt}</strong>${esc(p.n)}</div>`).join("")}</div>${figs(w.slice(0,1),"verlies",50,126,1.1,"n-ins grijs")}${vv("#17101c")}<div class="n-on"><b>${namen(w,2)}, ${tel(r.v,900,500)} op de bank</b>${ikr?`<p class="jij n-ins" ${D1(1.2)}>${w.includes(me)?"Die punten hebben je niets opgeleverd.":`Bij jou bleven er ${ikr.v} liggen.${P.bank.win.includes(me)?" Niemand deed het beter.":""}`}</p>`:""}${dt("bank",1.3)}</div>`); } }
    if(P.elftal.xi?.length){ const x=P.elftal, m=me&&rij("elftal",me);
      zet("#0f4631",`<h2>Elftal van de league</h2><div class="veld" style="inset:92px 16px 250px">${veld(x.xi,{ys:[91,71,42,14],naam:1,anim:1})}</div>${vv("#082519","66%")}<div class="n-on"><b>${tel(x.pt,1700,200)} punten</b><p class="n-ins" ${D1(1.5)}>Het beste elftal uit al jullie selecties samen.</p>${m?`<p class="jij n-ins" ${D1(1.6)}>Jij stelde er ${m.v} van op. Het meeste was ${x.rij[0].v}.</p>`:""}${dt("elftal",1.7)}</div>`); }
    const du=me&&((A.duels||{})[g]||[]).find(d=>d.b&&d.gespeeld&&!d.voorlopig&&(String(d.a)===me||String(d.b)===me));
    if(du){ const w=du.winnaar&&String(du.winnaar), a=w||String(du.a), b=a===String(du.a)?String(du.b):String(du.a), sc=e=>String(du.a)===e?du.sa:du.sb, v=sc(a)-sc(b), m=R.van(g,a), c=m?.picks.find(p=>p.cap), tc=m?.chip==="3xc"&&c&&c.pt>0&&c.pt<=v;
      zet("#0c0710",`<h2>Jouw duel</h2><div class="half vl" style="left:0;width:${w?58:50}%;background:linear-gradient(#0b5c3c,#06281c)">${foto(w?"juich":"staand",a,"",`height:min(62cqh,100cqh - 310px);left:50%;translate:-50%`,N(a))}</div><div class="half vr" style="right:0;width:${w?42:50}%;background:${w?"#1f141f":"linear-gradient(#7a1246,#2e0a1e)"}">${foto(w?"verlies":"staand",b,w?"grijs":"",`height:min(${w?52:62}cqh,100cqh - ${w?350:310}px);left:50%;translate:-50%`,N(b))}</div><span class="zij" style="left:20px">${tel(sc(a),1300,300)}</span><span class="zij" style="right:20px${w?";color:#ffffffa0":""}">${tel(sc(b),1300,300)}</span>${vv("#0c0710")}${on(!w?`Gelijk tegen ${N(a===me?b:a)}`:a===me?`Jij wint van ${N(b)}`:`${N(a)} wint van jou`,!w?"Allebei 1 Arena-punt.":`Het verschil was ${pt(v)}.${tc?` Daarvan kwamen er ${c.pt} door de Triple Captain op ${esc(c.n)}.`:du.verschilmaker?.n?` ${esc(du.verschilmaker.n)} gaf de doorslag met ${pt(du.verschilmaker.pt)}.`:""}`,"",null,1.2)}`); }
    if(bes){ const sp=bes.speler, w=bes.winnaar, r3=bes.rij.slice(1,3), had=id=>r3.filter(r=>R.van(g,r.e).picks.some(p=>p.id===id&&p.basis)).map(r=>r.e), geen=r3.filter(r=>!had(sp.id).includes(r.e)).map(r=>r.e), eerst=s.filter(r=>r.e!==w&&r.v===bes.tweede.v).map(r=>r.e);
      zet("#37003c",`<h2>Wie besliste de week?</h2><div class="shirts">${bes.keuzes.map((k,i)=>`<button type="button" class="n-op" ${D1((.1+i*.12).toFixed(2))} data-nx="gok:${k.id}">${shirt(k.n,"?",k.t)}<b>${esc(k.n)}</b></button>`).join("")}</div>${figs([w],"juich",50,130,.4)}${vv("#22002a")}${on(`${N(w)} won met ${bes.punten}`,`${r3.length===2&&bes.punten-r3[1].v<=10?`De top 3 zat binnen ${pt(bes.punten-r3[1].v)}. `:""}Welke speler maakte het verschil? Tik op een shirt.`,"",null,.5)}`);
      const rows=s.slice(0,Math.max(Math.min(7,s.length),bes.plek));
      zet("#37003c",()=>{ const gk=bes.keuzes.find(k=>String(k.id)===WR.gok), h=gk&&gk.id!==sp.id?had(gk.id):[];
        return `<h2>${esc(sp.n)}, ${pt(sp.pt)}</h2><div class="val" data-plek="${bes.plek-1}" data-zonder="${bes.zonder}" style="--h:clamp(28px,calc((100cqh - 390px)/${rows.length}),47px)">${rows.map((x,i)=>`<div class="${i?"":"w"}" style="top:calc(${i}*var(--h))">${mini(x.e)}<span>${N(x.e)}</span><b>${x.v}</b></div>`).join("")}</div>${on(bes.plek===1?`Ook zonder hem ${s.length>1?"bovenaan":"eerste"}`:`Zonder hem was ${N(w)} ${bes.plek}e`,`${geen.length?`${lijstje(geen.map(N))} ${geen.length>1?"hadden":"had"} ${esc(sp.n)} niet.`:""}${bes.plek>1?` Dan ${eerst.length>1?"hadden":"had"} ${lijstje(eerst.map(N))} de week gewonnen.`:""}`,"",null,1.8).replace("</div>",`${gk?`<p class="jij n-ins" ${D1(2.1)}>${gk.id===sp.id?"Goed gezien.":`Jij koos ${esc(gk.n)}, maar die ${h.length>1?"hadden":"had"} ${lijstje(h.map(N))} ook.`}</p>`:""}${dt("score",2.2)}</div>`)}`; }); }
    const vp=V().gw===g+1&&me&&paren().find(p=>isIk(p.a)||isIk(p.b));
    if(vp) zet("#0c0710",()=>{ const ov=over(), l=teKiezen().length, op=slot(); return `<h2>Volgende ronde</h2><div class="half vl" style="left:0;width:50%;background:linear-gradient(#0b5c3c,#06281c)">${foto("vs",vp.a,"-r","height:min(50cqh,78cqw);bottom:clamp(120px,19cqh,170px);right:4px",N(vp.a))}</div><div class="half vr" style="right:0;width:50%;background:linear-gradient(#7a1246,#2e0a1e)">${foto("vs",vp.b,"-l","height:min(50cqh,78cqw);bottom:clamp(120px,19cqh,170px);left:4px",N(vp.b))}</div><span class="nr17">${V().gw}</span>${vv("#0c0710")}<div class="n-on"><b class="n-ins" ${D1(.4)}>${isIk(vp.a)?`Jij tegen ${N(vp.b)}`:`${N(vp.a)} tegen jou`}</b><p class="n-ins" ${D1(.5)}>${op?"De deadline is geweest.":ov?(ov===l?`Je hebt nog niet gestemd op de andere ${l} duels.`:`Je moet nog op ${ov} van de ${l} duels stemmen.`)+` De deadline is ${tijd()}.`:`Je voorspellingen staan klaar. De deadline is ${tijd()}.`}</p>${ov&&!op?`<button type="button" class="dt n-ins" ${D1(.6)} data-nx="wr-stem">Voorspel GW${V().gw}</button>`:""}</div>`; });
    return S;
  }
  /* ── Wrapped van de eerste helft ── Pas te zien als GW19 vaststaat. */
  let _helft; const helft=()=>_helft===undefined?(_helft=o.helft?.maakHelft(R)||null):_helft;
  const helftSchermen=()=>o.helft.helftSchermen(helft(),ik(),D,{N,foto,mini,shirt,esc,lijstje,orden});
  const WR={n:0,g:null,S:[],gok:null,klok:[],bestand:null};
  let dlgW=null, dlgV=null, dlgD=null;
  const maakDialogen=()=>{ if(dlgW) return;
    dlgW=document.createElement("dialog"); dlgW.className="nx nx-wrap"; dlgW.setAttribute("aria-label","Gameweek Wrapped"); document.body.append(dlgW);
    dlgD=document.createElement("dialog"); dlgD.className="nx nx-duel"; dlgD.setAttribute("aria-label","Duel"); document.body.append(dlgD);
    dlgV=document.createElement("dialog"); dlgV.className="nx nx-vel"; dlgV.setAttribute("aria-label","Ranglijst"); document.body.append(dlgV);
    [[dlgW,()=>sluitWrap()],[dlgV,()=>sluitVel()],[dlgD,()=>sluitDuel()]].forEach(([d,f])=>{ d.addEventListener("cancel",e=>{ e.preventDefault(); f(); }); d.addEventListener("click",e=>{ if(e.target===d) f(); });
      d.addEventListener("close",()=>{ if(!dlgW.open&&!dlgV.open&&!dlgD.open) document.documentElement.classList.remove("nx-vast"); }); });
    dlgW.innerHTML=`<div class="wr"><div class="str" aria-hidden="true"></div>${knop("wr-deel",svg(DEEL),"x deelk",'aria-label="Deel dit scherm"')}${knop("wr-dicht",svg(KRUIS),"x",'aria-label="Sluiten"')}<div class="sl" aria-live="polite"></div><p class="meld" role="status"></p></div>`;
    gebaren(); };
  const naarMs=ms=>rustig.matches?0:ms;
  const sluitDialoog=(d,el)=>{ if(!d.open||d._dicht) return; d._dicht=1; el.style.transition=`transform ${naarMs(260)}ms cubic-bezier(.3,0,.8,.15)`; el.style.transform="translateY(105%)"; d.classList.add("dicht");
    setTimeout(()=>{ d._dicht=0; d.classList.remove("dicht"); el.style.transition=el.style.transform=el.style.borderRadius=""; d.close(); if(d===dlgW){ WR.klok.forEach(clearTimeout); el.querySelector(".sl").innerHTML=""; o.teken(); }
      const t=d._terug; (t?.isConnected?t:document.querySelector(d._sel||"#x"))?.focus({preventScroll:true}); },naarMs(260)); };
  const sluitWrap=()=>sluitDialoog(dlgW,dlgW.querySelector(".wr")), sluitVel=echt=>{ const y=ST.naarTeam; ST.naarTeam=null; if(y==null||echt===true) return sluitDialoog(dlgV,dlgV.querySelector(".vel")); toonTeam(); dlgV.querySelector(".pl-lijf").scrollTop=y; };
  const openDialoog=(d,van)=>{ d._terug=van; d._sel=van?.dataset?.nx?`[data-nx="${CSS.escape(van.dataset.nx)}"]`:null; document.documentElement.classList.add("nx-vast"); 
    /* De browser zet de focus op de eerste knop en schuift die in beeld, terwijl het venster nog onderweg is. Dan staat alles
       even scheef. Zolang de inhoud niet meedoet krijgt het venster zelf de focus, en blijft alles op zijn plek. */
    if(d.open) return; const k=d.firstElementChild; if(k) k.inert=true; d.showModal(); if(k) k.inert=false; };
  const openVel=(k,g,van)=>{ maakDialogen(); dlgV.setAttribute("aria-label","Ranglijst"); dlgV.innerHTML=rangHtml(k,g); openDialoog(dlgV,van); veegVel(); dlgV.querySelector(".x").focus({preventScroll:true}); dlgV.querySelector(".n-ik")?.scrollIntoView({block:"nearest"}); };
  /* Tellende cijfers en de stand die verschuift; met minder beweging staat het eindbeeld er meteen. */
  const leef=(sl,vast)=>{ const later=(f,ms)=>WR.klok.push(setTimeout(f,ms));
    const val=sl.querySelector(".val"); if(val){ const p=+val.dataset.plek, w=val.querySelector(".w"), f=()=>{ w.querySelector("b").textContent=val.dataset.zonder; [...val.children].forEach((e,i)=>e.style.top=`calc(${i===0?p:i<=p?i-1:i}*var(--h))`); }; vast?f():later(f,1100); }
    if(!vast) sl.querySelectorAll("[data-tel]").forEach(e=>{ const v=+e.dataset.tel, ms=+e.dataset.ms; e.textContent=0; later(()=>{ const t0=performance.now(), f=t=>{ if(!e.isConnected) return; const p=Math.min(1,Math.max(0,(t-t0)/ms)); e.textContent=Math.round(v*(1-(1-p)**2)); if(p<1) requestAnimationFrame(f); }; requestAnimationFrame(f); },+e.dataset.na); }); };
  const inhoud=i=>{ const h=WR.S[i][1]; return typeof h==="function"?h():h; };
  const toon=i=>{ WR.n=Math.max(0,Math.min(WR.S.length-1,i)); WR.klok.forEach(clearTimeout); WR.klok=[]; WR.bestand=null; const wr=dlgW.querySelector(".wr"), sl=wr.querySelector(".sl");
    wr.style.backgroundColor=WR.S[WR.n][0]; sl.innerHTML=inhoud(WR.n); wr.querySelector(".meld").textContent="";
    if(!dlgW.contains(document.activeElement)) dlgW.querySelector('[data-nx="wr-dicht"]').focus({preventScroll:true}); wr.querySelectorAll(".str i").forEach((e,j)=>e.classList.toggle("n-aan",j<=WR.n)); leef(sl,rustig.matches);
    /* De foto's van het volgende scherm alvast ophalen. */
    if(WR.S[WR.n+1]) (inhoud(WR.n+1).match(/img\/[\w/.-]+\.webp/g)||[]).forEach(u=>{ new Image().src=u; });
    if(WR.n===WR.S.length-1){ const b=lees("awWrapped"); b[WR.g]=1; bewaar("awWrapped",b); if(!WR.uit){ WR.uit=1; o.wrappedZag?.(WR.g,true); } } };
  const openWrap=(g,van)=>{ maakDialogen(); const h=g==="helft"; dlgW.setAttribute("aria-label",h?"Wrapped van de eerste helft":"Gameweek Wrapped"); Object.assign(WR,{g,gok:null,uit:0,S:h?helftSchermen():schermen(g)}); o.wrappedZag?.(g,false); dlgW.querySelector(".str").innerHTML=WR.S.map(()=>"<i></i>").join(""); openDialoog(dlgW,van); toon(0); dlgW.querySelector('[data-nx="wr-dicht"]').focus({preventScroll:true}); };
  /* Tik links of rechts, veeg opzij, veeg omlaag om te sluiten. */
  function gebaren(){
    const W=dlgW.querySelector(".wr"); let g=null;
    W.addEventListener("pointerdown",e=>{ if(e.target.closest("button")||!e.isPrimary) return; g={x:e.clientX,y:e.clientY,t:e.timeStamp}; W.setPointerCapture(e.pointerId); });
    W.addEventListener("pointermove",e=>{ if(!g) return; const dy=e.clientY-g.y, dx=e.clientX-g.x; if(g.v||(dy>8&&dy>Math.abs(dx))){ g.v=1; const y=Math.max(0,dy); W.style.transform=`translateY(${y}px) scale(${1-Math.min(y,300)/3000})`; W.style.borderRadius="28px"; } });
    const los=e=>{ if(!g) return; const dy=e.clientY-g.y, dx=e.clientX-g.x, ms=Math.max(1,e.timeStamp-g.t), v=g.v; g=null; W.style.borderRadius=""; if(e.type==="pointercancel"){ W.style.transform=""; return; }
      if(v){ if(dy>120||(dy>40&&dy/ms>.6)) sluitWrap(); else { W.style.transition="transform .25s cubic-bezier(.16,1,.3,1)"; W.style.transform=""; setTimeout(()=>W.style.transition="",260); } return; }
      if(Math.abs(dx)>45) return stap(dx<0?1:-1);
      if(Math.abs(dx)<12&&Math.abs(dy)<12){ const r=W.getBoundingClientRect(); stap((e.clientX-r.left)/r.width<.35?-1:1); } };
    W.addEventListener("pointerup",los); W.addEventListener("pointercancel",los);
    dlgW.addEventListener("keydown",e=>{ const d=e.key==="ArrowRight"?1:e.key==="ArrowLeft"?-1:0; if(d){ e.preventDefault(); stap(d); } });
  }
  /* In het duel veeg je opzij naar het volgende duel, en aan de kop omlaag om te sluiten. */
  function veeg1(d,van=0){ const el=dlgD.querySelector(".du-veld:not([hidden])"), kalm=rustig.matches; if(!H.naast(d)) return; ST.wk=null; tril(); T.ververs(); if(kalm) return;
    dlgD.querySelectorAll(".du-kop,.du-veld,.du-lijst,.du-ana").forEach(e=>e.animate([{transform:`translateX(${d*60+van*.2}px)`,opacity:.2},{transform:"none",opacity:1}],{duration:260,easing:"cubic-bezier(.16,1,.3,1)"})); }
  function veegDuel(){
    let g=null;
    document.addEventListener("pointerdown",e=>{ const el=e.isPrimary&&e.pointerType!=="mouse"&&e.target.closest?.(".nx-duel .du"); g=el&&!e.target.closest("select")?{el,x:e.clientX,y:e.clientY,kop:!!e.target.closest(".du-kop")}:null; });
    document.addEventListener("pointermove",e=>{ if(!g) return; const dx=e.clientX-g.x, dy=e.clientY-g.y; if(!g.r){ if(Math.hypot(dx,dy)<12) return; g.r=Math.abs(dx)>Math.abs(dy)*1.4?"x":g.kop&&dy>0?"y":"-"; } if(g.r==="y") g.el.style.transform=`translateY(${Math.max(0,dy)}px)`; });
    const los=e=>{ if(!g) return; const {el,r,x,y}=g, dx=e.clientX-x, dy=e.clientY-y; g=null; if(r==="y"){ if(dy>110&&e.type==="pointerup") sluitDuel(); else el.style.transform=""; } else if(r==="x"&&e.type==="pointerup"&&Math.abs(dx)>60) veeg1(dx<0?1:-1); if(r&&r!=="-"&&e.type==="pointerup") addEventListener("click",q=>{ q.stopPropagation(); q.preventDefault(); },{capture:true,once:true,signal:AbortSignal.timeout(80)}); };
    document.addEventListener("pointerup",los); document.addEventListener("pointercancel",los);
  }
  veegDuel();
  const stap=d=>{ if(d>0&&WR.n===WR.S.length-1) sluitWrap(); else if(!(d<0&&WR.n===0)) toon(WR.n+d); };
  function veegVel(){ const v=dlgV.querySelector(".vel"), kop=v.querySelector("header"); let q=null;
    v.addEventListener("pointerdown",e=>{ if(e.target.closest("button")||!(kop.contains(e.target)||e.target===v)) return; q=e.clientY; v.setPointerCapture(e.pointerId); });
    v.addEventListener("pointermove",e=>{ if(q!==null) v.style.transform=`translateY(${Math.max(0,e.clientY-q)}px)`; });
    const los=e=>{ if(q===null) return; const dy=e.clientY-q; q=null; dy>80&&e.type==="pointerup"?sluitVel():v.style.transform=""; };
    v.addEventListener("pointerup",los); v.addEventListener("pointercancel",los); }
  /* Een scherm delen als staande afbeelding van 1080 bij 1920. */
  async function deelScherm(){
    const m=dlgW.querySelector(".meld"), nr=WR.n; if(WR.bezig) return; WR.bezig=1;
    let kloon=null;
    try{
      if(!WR.bestand){ m.textContent="Afbeelding maken";
        kloon=document.createElement("div"); kloon.className="nx nx-kloon"; kloon.innerHTML=`<div class="wr vast" style="background-color:${WR.S[nr][0]}"><div class="sl">${inhoud(nr)}</div></div>`; dlgW.append(kloon); leef(kloon.querySelector(".sl"),true);
        await Promise.all([...kloon.querySelectorAll("img")].map(i=>i.decode().catch(()=>{})));
        const lib=await import("https://cdn.jsdelivr.net/npm/html-to-image@1.11.11/+esm");
        const blob=await lib.toBlob(kloon.firstElementChild,{pixelRatio:1080/405,width:405,height:720,filter:x=>x.tagName!=="BUTTON"||!!x.closest(".shirts")});
        if(!blob) throw Error("geen beeld"); if(nr!==WR.n) return;
        WR.bestand=new File([blob],`wrapped-${WR.g==="helft"?"eerste-helft":"gw"+WR.g}-${nr+1}.png`,{type:"image/png"}); }
      if(navigator.canShare?.({files:[WR.bestand]})){ await navigator.share({files:[WR.bestand],title:WR.g==="helft"?"Wrapped van de eerste helft":`Gameweek ${WR.g} Wrapped`}); m.textContent=""; }
      else { const a=document.createElement("a"); a.href=URL.createObjectURL(WR.bestand); a.download=WR.bestand.name; a.click(); m.textContent="Opgeslagen als afbeelding"; }
    }catch(e){ m.textContent=e?.name==="AbortError"?"":e?.name==="NotAllowedError"&&WR.bestand?"Klaar. Tik nog een keer op delen.":"Delen lukt nu niet. Maak een schermafbeelding."; }
    finally{ kloon?.remove(); WR.bezig=0; }
  }

  /* ── Pagina ── */
  function pagina(g,delen){
    const {blad,sub:gek}=o.plek(), subs=SUBS[blad]||[], sub=subs.some(([k])=>k===gek)?gek:subs[0]?.[0], n=over();
    const i=R.alle.indexOf(g), los=blad==="week"&&apart(g), gwNu=blad==="week"&&g===R.alle.at(-1)&&ST.oud, titel=BLADEN.find(([k])=>k===blad)[1], p=ik();
    const pijl=(d,x,t)=>knop(`gw:${x??""}`,svg(d),"",`aria-label="${t}"${x==null?" disabled":""}`);
    const kop=`<header class="n-top"><h2>${titel}</h2>${["week","prijzen"].includes(blad)?`<div class="wk" role="group" aria-label="Gameweek">${los?pijl(LINKS,g+"|oud","Vorige gameweek"):pijl(LINKS,R.alle[i-1],"Vorige gameweek")}<span aria-live="polite">GW${los?momentVan(g)==="live"?nuPaar().r.gw:D.gw:g}</span>${pijl(RECHTS,gwNu?g+"|nu":R.alle[i+1],"Volgende gameweek")}</div>`:""}${knop("meldingen",svg(BEL),"bel"+(o.meld()?.aan?" n-aan":""),`aria-haspopup="dialog" aria-label="Meldingen${o.meld()?.aan?", staan aan":""}"`)}${knop(inlog.ingelogd()?"account":"inlog",p&&inlog.ingelogd()?mini(p):inlog.ingelogd()?"Account":"Log in","wie",`aria-haspopup="dialog" aria-label="${inlog.ingelogd()?`Je account${p?`, ${N(p)}`:""}`:"Inloggen"}"`)}</header>${subs.length?`<div class="n-sub" role="group" aria-label="${titel}">${subs.map(([k,t])=>knop(`blad:${blad}/${k}`,t,"",`aria-pressed="${k===sub}"`)).join("")}</div>`:""}${["week","prijzen"].includes(blad)&&!eindig(g)&&!(blad==="week"&&momentVan(g)==="live")?`<p class="voorl">GW${g} is nog bezig. Alles hier is voorlopig.</p>`:""}${o.offline?.()?'<p class="voorl">Je bent offline. Dit is de laatst opgeslagen stand.</p>':""}`;
    const NX=h=>`<div class="nx">${h}</div>`, extra=(t,h)=>h?`<details class="nx-extra"><summary>${t}${svg(OMLAAG)}</summary><div>${h}</div></details>`:"";
    const inh=blad==="week"?NX(week(g)):blad==="prijzen"?NX(prijzen(g)):blad==="live"?live(sub):blad==="analyse"?analyseBlad(sub):blad==="arena"?(sub==="ronde"?NX(rondeBlad(delen)):sub==="beker"?NX(beker()):
        `<div class="smal">${SD.arena()}${NX(hoe("Hoe werkt de Arena?","Elke week speel je tegen één ander. Haalt je team meer punten, dan win je 3 Arena-punten. Gelijk is 1 punt.","Na 9 weken heb je iedereen één keer gehad en begint er een nieuwe ronde.","Sta je gelijk in punten? Dan telt eerst het verschil tussen je punten voor en tegen, daarna je punten voor en dan jullie onderlinge duels."))}</div>`)
      :sub==="stand"?`<div class="smal">${SD.league(delen.league)}${extra("Wie wint de prijzen?",delen.szStand())}</div>`:sub==="race"?"":sub==="vorm"?`<div class="aw-ar smal">${delen.vorm()}</div>`:sub==="records"?`<div class="smal">${helft()?.klaar?NX(helftKaart()):""}${NX(records())}${extra("Records per prijs",delen.szRecords())}</div>`:`<div class="aw-ar">${delen.kast()}</div>${NX(hoe("Hoe win je een trofee?","Wie een weekprijs het vaakst wint, heeft de trofee in bezit. Win je een prijs samen met iemand, dan krijg je ieder een deel. Daarom zie je soms halve getallen."))}`;
    return `<div class="nx nx-kop">${kop}</div>${inh}`;
  }
  const nav=()=>{ const {blad}=o.plek(), n=over(); return `<nav class="nx nx-nav" aria-label="Onderdelen"${X.ronde()?.loopt?` data-nxgw="${X.ronde().gw}"`:""}>${BLADEN.map(([k,t,d])=>knop("blad:"+k,`<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>${t}${k==="arena"&&n?`<u aria-label="${n} duels niet voorspeld">${n}</u>`:""}`,k==="live"?`nv-live${T.actief(X.ronde()?.gw)?" n-aan":""}`:"",k===blad?'aria-current="page"':"")).join("")}</nav>`; };

  /* ── Bediening ── */
  const terug=(sel,strook)=>{ const s=document.querySelector("#awdeel .strook"), x=s?.scrollLeft||0; o.teken(); const n=document.querySelector("#awdeel .strook"); if(n){ n.scrollLeft=x; if(strook){ const k=n.querySelector("[aria-pressed=true]"); if(k) n.scrollLeft=k.offsetLeft-n.offsetLeft-16; } } sel&&document.querySelector(sel)?.focus({preventScroll:true}); };
  const zelf=el=>`#awdeel [data-nx="${CSS.escape(el.dataset.nx)}"]`, tril=()=>{ try{ navigator.vibrate?.(8); }catch{} };
  function doe(el,e){
    const [act,arg=""]=el.dataset.nx.split(/:(.*)/s);
    if(act==="blad"){ ST.oud=false; const [b,s]=arg.split("/"); o.naar(b,s||null); return; }
    if(act==="gw"){ if(arg){ const [x,m]=arg.split("|"), r=el.getAttribute("aria-label"); ST.oud=m==="nu"||!m&&+x===R.alle.at(-1)&&!eindig(+x)?false:m==="oud"||+x!==R.alle.at(-1)||ST.oud; o.zetGw(+x); terug(`#awdeel .wk [aria-label="${r}"]`); } return; }
    if(act==="kap"){ ST.kap=+arg; return terug(zelf(el)); }
    if(act==="kijkers") return openKijk(arg,el);
    if(act==="rang") return openVel(arg,dlgW?.open?WR.g:o.gw(),el);
    if(act==="vel-dicht") return sluitVel();
    if(act==="app") return o.toestel.heeftVraag()?o.toestel.installeer().then(()=>o.teken()):openUitleg(el);
    if(act==="app-weg"){ bewaar("awApp",{weg:1}); return o.teken(); }
    if(act==="meldingen") return openMeld(el);
    if(act==="seinnu"||act==="sein"){ if(act==="seinnu") openMeld(el); const was=o.meldZet(true); meldNu(); return Promise.resolve(was).then(()=>{ if(o.meld()?.aan) o.geluid.speel(); meldNu(); }); }
    if(act==="sein-uit") return Promise.resolve(o.meldZet(false)).then(()=>meldNu());
    if(act==="sein-test") return Promise.resolve(o.meldTest()).then(()=>meldNu('[data-nx="sein-test"]'));
    if(act==="sein-inlog"){ sluitVel(); return inlog.ingelogd()?o.naar("arena","ronde"):setTimeout(()=>inlog.open(),naarMs(280)); }
    if(act==="soort"){ const na=o.meldSoort(arg), sel=`[data-nx="soort:${arg}"]`; tril(); el.setAttribute("aria-checked",el.getAttribute("aria-checked")!=="true"); return Promise.resolve(na).then(()=>{ if(o.meld()?.fout) meldNu(sel); }); }
    if(act==="geluid"){ const aan=!o.geluid.geluidAan(); o.geluid.zetGeluid(aan); el.setAttribute("aria-checked",aan); if(aan) o.geluid.speel(); return; }
    if(act==="geluid-proef") return arg?o.geluid.speelPunten(arg==="op"):o.geluid.speel(true);
    if(act==="sein-weg"){ bewaar("awSein",{weg:1}); return o.teken(); }
    if(act==="wrapped"){ o.geluid.speel(); return openWrap(+arg||o.gw(),el); }
    if(act==="helft"){ o.geluid.speel(); return openWrap("helft",el); }
    if(act==="wr-dicht") return sluitWrap();
    if(act==="wr-deel") return deelScherm();
    if(act==="wr-stem"){ sluitWrap(); return o.naar("arena","ronde"); }
    if(act==="gok"){ WR.gok=arg; return toon(WR.n+1); }
    if(act==="inlog") return inlog.open();
    if(act==="account") return openAccount(el);
    if(act==="face") return inlog.faceAan().then(()=>{ o.geluid.speel(); return accountNu(""); },e=>accountNu(e.af?"":"Dat lukte niet. Probeer het opnieuw."));
    if(act==="uitlog"){ el.disabled=true; return Promise.resolve(o.meld()?.aan&&o.meldZet(false)).then(()=>inlog.uit()).then(()=>o.uitgelogd()).then(()=>{ sluitVel(); o.teken(); setTimeout(()=>inlog.poort(),naarMs(320)); }); }
    if(act==="duel"){ const [p,g]=arg.split("|"); return openDuel(...p.split(","),g,el); }
    if(act==="du-dicht") return sluitDuel();
    if(act==="du-volg") return veeg1(1);
    if(act==="du-zicht"){ tril(); H.zet({zicht:arg}); H.teken(); return L.ververs(); }
    if(act==="du-ver"){ tril(); H.zet({ver:!H.nu().ver}); return H.teken(); }
    if(act==="lvstand"){ ST.stand=arg; return terug(zelf(el)); }
    if(act.startsWith("tl")){ if(act==="tlr"||act==="tlw") tril(); L.doe(act,arg,el); return; }
    if(act.startsWith("pl")){ if(act==="plver"||act==="pltab") tril(); return P.doe(act,arg); }
    if(act==="man") return openMan(arg,el);
    if(act==="sdkast"){ sluitVel(); return o.kast(arg); }
    if(act==="arman") return openArenaMan(arg,el);
    if(act.startsWith("sd")) return SD.doe(act,arg)&&terug(zelf(el));
    if(act==="ruil"){ P.tab("wissels"); return openMan(arg,el); }
    if(act==="manduel"){ const [a,b]=arg.split(","); if(dlgW?.open) sluitWrap(); if(dlgV?.open){ dlgV.close(); ST.naarTeam=null; } return openDuel(a,b,null,null); }
    if(act==="speler") return openSpeler(arg,el);
    if(act==="wk"){ ST.wk=+arg; return dlgD?.open?H.teken():terug(zelf(el)); }
    if(act==="deel") return o.deelPoster();
    if(act==="joker"){ const g=V().gw; if(slot()||!keuzes(g)[arg]||o.stemBezig()) return; tril(); return Promise.resolve(zetJoker(g,joker(g)===arg?null:arg)).then(()=>terug(zelf(el))); }
    if(act==="stem"){ const g=V().gw, [k,w]=arg.split("|"); if(slot()) return o.teken(); if(o.stemWacht(g)||o.stemBezig()||o.stemEigen(k)) return;
      const nieuw=keuzes(g)[k]===w?null:w; if(!nieuw&&joker(g)===k&&o.stemJoker(g)===null) zetJoker(g,null); tril();
      Promise.resolve(o.stem(g,k,nieuw)).then(()=>terug(zelf(el))); }
  }
  document.addEventListener("click",e=>{ const el=e.target.closest?.("[data-nx]"); if(el&&!el.disabled) doe(el,e); });
  document.addEventListener("keydown",e=>{ if((e.key==="Enter"||e.key===" ")&&e.target.matches?.('[data-nx][role="button"]')){ e.preventDefault(); doe(e.target,e); } });
  document.addEventListener("change",e=>{ const k=e.target.dataset?.nxkies; if(k===undefined) return; if(!dlgD?.open){ const d=vsPaar(); d[k]=e.target.value; ST.vs=d; ST.wk=null; return terug(`#nxvs [data-nxkies="${k}"]`); } const {a,b,gw}=H.nu(), d=[a,b]; d[k]=e.target.value; openDuel(d[0],d[1],gw,null); H.zet({zicht:"analyse"}); H.teken(); });
  document.addEventListener("error",e=>{ if(e.target.tagName==="IMG"&&e.target.closest(".nx")) e.target.style.visibility="hidden"; },true);
  document.addEventListener("pointerdown",()=>document.documentElement.classList.remove("nx-toets"),true);
  document.addEventListener("keydown",e=>{ if(["Tab","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(e.key)&&!e.target.matches?.("input,textarea")) document.documentElement.classList.add("nx-toets"); },true);

  /* ── Vanaf een melding naar precies dat ene moment, die speler of dat duel ── */
  let zoek=0, beurt=0;
  const licht=el=>{ el.scrollIntoView({block:"center",behavior:"instant"}); if(!rustig.matches) el.animate?.([{boxShadow:"inset 0 0 0 100vmax #ffffff2e"},{boxShadow:"inset 0 0 0 100vmax #ffffff2e",offset:.4},{boxShadow:"inset 0 0 0 100vmax #fff0"}],{duration:1900,easing:"ease-out"}); };
  /* Geeft true zodra het gelukt is. De cijfers zijn er soms pas na een tel. */
  const DOEL={
    duel:(p,g)=>{ const [a,b]=p.split(","); if(P.bestaat(a)&&P.bestaat(b)) openDuel(a,b,g,null); return true; },
    speler:(id,g)=>{ openSpeler(`${id}|${g}`,null); return !!dlgV?.open; },
    man:e=>{ openMan(e,null); return true; },
    ruil:(g,e)=>{ if(+g!==P.transferGw()){ P.doe("pltr",g); T.ververs(); } 
      /* De reacties komen soms net na de transfers. Daar even op wachten, anders schuift de kaart weg na het scrollen. */
      const el=document.querySelector(`#nxruil [data-ruil="${CSS.escape(`${g}:${e}`)}"]`), ja=el&&(el.querySelector("[data-tl]")||beurt>15); if(ja) licht(el); return !!ja; },
    moment:s=>{ const el=L.vind(s); if(el) licht(el); return !!el; }};
  function naarDoel(hash){
    const m=/&doel=([^&]+)/.exec(hash); clearInterval(zoek); if(!m) return; const {blad,sub}=o.plek(), [soort,...wat]=decodeURIComponent(m[1]).split("|"), f=Object.hasOwn(DOEL,soort)&&DOEL[soort];
    try{ history.replaceState(null,"","#awblad="+blad+(sub?"/"+sub:"")); }catch{} if(!f) return;
    /* Ga je zelf ergens anders heen, dan houdt het zoeken op. */
    beurt=0; const stop=()=>{ clearInterval(zoek); removeEventListener("pointerdown",stop,true); }, probeer=()=>{ if(document.querySelector("dialog.nx-inlog[open]")) return; if(++beurt>100||o.plek().blad!==blad||f(...wat)) stop(); };
    addEventListener("pointerdown",stop,true); zoek=setInterval(probeer,200); probeer();
  }
  /* De app stond al open. Alleen wat zichzelf bijwerkt kan zonder opnieuw te laden. */
  const spring=naar=>{ const {blad,sub}=leesAdres("#awblad="+naar); if(!["live","analyse"].includes(blad)) return false; o.naar(blad,sub); naarDoel("#awblad="+naar); return true; };
  let oog=null, klaar=false;
  function bind(){ meldBij(); stip(); T.ververs(); L.ververs(); if(klaar) inlog.poort();
    oog?.disconnect(); const l=document.querySelectorAll("#awdeel [data-zien]:not(.zien)"); if(!l.length) return;
    const zie=x=>{ x.classList.add("zien"); ST.gezien.add(x.dataset.zien); };
    if(rustig.matches||!("IntersectionObserver" in window)) return l.forEach(zie);
    oog=new IntersectionObserver(r=>r.forEach(x=>{ if(x.isIntersecting){ zie(x.target); oog.unobserve(x.target); } }),{threshold:.35}); l.forEach(x=>oog.observe(x));
  }
  return {pagina,nav,bind,poort:()=>{ klaar=true; inlog.poort(); naarDoel(location.hash); },spring,wrapped:()=>{ if(R.laatste==null) return; o.zetGw(R.laatste); o.teken(); openWrap(R.laatste,null); },helft:()=>{ if(helft()?.klaar) openWrap("helft",null); },toonDuel:(a,b)=>openDuel(String(a),String(b),null,null),openRang:(k,g)=>UITLEG[k]&&openVel(k,g,null),R,schermen};
}
