/* De meter: speelt deze gameweek na voor jouw team en dat van je rivalen, in de pagina zelf. Kies je een andere
   aanvoerder, opstelling of chip, dan rekent hij met precies dezelfde wedstrijden opnieuw. Dezelfde stappen als
   scripts/naspelen.py; tests/test_cockpit_meter.mjs legt ze naast elkaar. Puur, zonder pagina. */
const GOAL={GKP:10,DEF:6,MID:5,FWD:4}, NUL={GKP:4,DEF:4,MID:1,FWD:0}, DREMPEL={DEF:10,MID:12,FWD:12}, ASSIST=1.25;
const RUIS_CLUB=.12, RUIS_SPELER=.18, BAND=2, REST=4;

export function dobbel(zaad){
  let a=zaad>>>0, reserve=null;
  const r=()=>{ a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
  const normaal=()=>{ if(reserve!=null){ const x=reserve; reserve=null; return x; } const u=Math.sqrt(-2*Math.log(1-r())), v=2*Math.PI*r(); reserve=u*Math.sin(v); return u*Math.cos(v); };
  const poisson=l=>{ const g=Math.exp(-l); let k=0, p=r(); while(p>g&&k<30){ k++; p*=r(); } return k; };
  const binoom=(n,p)=>{ let k=0; for(let i=0;i<n;i++) if(r()<p) k++; return k; };
  return {r,normaal,poisson,binoom};
}
export function drempelkans(gem,drempel,r=6){
  if(gem<=0) return 0; const p=r/(r+gem); let som=0, t=p**r;
  for(let k=0;k<drempel;k++){ som+=t; t*=(k+r)/(k+1)*(1-p); } return 1-som;
}
/* Zoals de gameweek er nu voor staat, uit het antwoord van arena-live: per duel de stand, per speler wat hij al heeft. */
export function standVan(feed){
  const duels={}, spelers={};
  for(const f of feed.wedstrijden) duels[f.h+">"+f.a]={st:f.st,rest:f.st===2?0:f.st===1?Math.max(0,90-(f.min||0))/90:1,min:f.min||0,sh:f.sh||0,sa:f.sa||0};
  for(const [id,s] of Object.entries(feed.spelers)){ const op=(s.op||[]).flatMap(([,l])=>l); spelers[id]={pt:s.pt+(s.vb||[]).reduce((t,b)=>t+b[1],0),min:s.min||0,dc:op.some(x=>x[0]==="defensive_contribution"&&x[2]>0)}; }
  return {duels,spelers};
}
/* Speelt de gameweek n keer na voor de spelers in ids. P: punten, K: speelde hij. Met stand: alleen wat nog moet komen,
   bovenop de punten die er al zijn. */
export function speel(M,ids,n,zaad=7,stand=null){
  const D=dobbel(zaad), clubs=Object.keys(M.fx).sort(), ruis=s=>{ const x=new Float32Array(n); for(let i=0;i<n;i++) x[i]=Math.exp(s*D.normaal()-s*s/2); return x; };
  const aanval={}, achter={}; clubs.forEach(c=>{ aanval[c]=ruis(RUIS_CLUB); }); clubs.forEach(c=>{ achter[c]=ruis(RUIS_CLUB); });
  const lijst=[...new Set(ids)].filter(i=>M.spelers[i]).sort((a,b)=>a-b), P={}, K={}, vorm={}, per={};
  lijst.forEach(i=>{ P[i]=new Float32Array(n); K[i]=new Uint8Array(n); vorm[i]=ruis(RUIS_SPELER); (per[M.spelers[i][0]]||=[]).push(i); });
  const gh=new Uint8Array(n), ga=new Uint8Array(n), over=new Uint8Array(n), overA=new Uint8Array(n), kg0=new Float32Array(n), ka0=new Float32Array(n);
  for(const thuis of clubs) for(const [uit,h,lt,lu] of M.fx[thuis]){
    if(!h) continue;
    const w=stand?.duels[thuis+">"+uit], deelDuel=w?w.rest:1, bezig=w?.st===1; if(!deelDuel) continue;
    for(let k=0;k<n;k++){ gh[k]=D.poisson(deelDuel*lt*aanval[thuis][k]*(achter[uit]?.[k]??1)); ga[k]=D.poisson(deelDuel*lu*(aanval[uit]?.[k]??1)*achter[thuis][k]); }
    for(const [club,opp,isThuis,voor,tegen,lam,ltegen] of [[thuis,uit,1,gh,ga,lt,lu],[uit,thuis,0,ga,gh,lu,lt]]){
      over.set(voor); overA.set(voor); kg0.fill(1); ka0.fill(1);
      for(const i of per[club]||[]){
        const [,pos,[xg,xa,dc,bo,sv],vol,basis,,duels]=M.spelers[i], d=duels.find(x=>x[0]===opp&&x[1]===isThuis); if(!d||d[2]<=0) continue;
        const f=basis?Math.max(.4,Math.min(2,lam/basis)):1, dcKans=pos==="GKP"?0:drempelkans(dc*vol/90,DREMPEL[pos]), Pi=P[i], Ki=K[i], V=vorm[i];
        if(bezig){
          /* Staat hij in het veld, dan speelt hij door tot zijn gewone speelduur. Zit hij op de bank, dan kan hij nog invallen. */
          const nu=stand.spelers[i]||{min:0}, erin=nu.min>0&&nu.min>=w.min-4, kans=erin?1:nu.min?0:Math.max(0,d[2]-d[3])*deelDuel; if(!kans) continue;
          const dl=Math.min(deelDuel,erin?Math.max(.05,(Math.max(vol,nu.min+5)-nu.min)/90):22/90), al=isThuis?w.sa:w.sh, lamR=lam*deelDuel;
          for(let k=0;k<n;k++){ if(kans<1&&D.r()>=kans) continue;
            const g=voor[k]?D.binoom(voor[k],Math.min(1,xg*f*dl*V[k]/lamR)):0, a=voor[k]?D.binoom(voor[k],Math.min(1,xa*ASSIST*f*dl*V[k]/lamR)):0, t=tegen[k];
            let pt=(erin?nu.min<60&&nu.min+dl*90>=60?1:0:1)+g*GOAL[pos]+a*3;
            if(erin&&!al) pt+=nu.min>=60?(t?-NUL[pos]:0):(!t&&nu.min+dl*90>=60?NUL[pos]:0);
            if(erin&&(pos==="GKP"||pos==="DEF")) pt-=((al+t)>>1)-(al>>1);
            if(erin&&!nu.dc&&D.r()<dcKans*deelDuel) pt+=2;
            if(g+a) pt+=Math.min(3,Math.round(1.1*(g+a)+D.r()*1.2));
            Pi[k]+=pt; Ki[k]=1; }
          continue;
        }
        for(let k=0;k<n;k++){
          const u=D.r(); if(u>=d[2]) continue;
          const uur=u<d[3], deel=(uur?vol:22)/90, kg=Math.min(.95,xg*f*deel*V[k]/lam), ka=Math.min(.95,xa*ASSIST*f*deel*V[k]/lam);
          const g=over[k]?D.binoom(over[k],Math.min(1,kg/Math.max(kg0[k],.05))):0, a=overA[k]?D.binoom(overA[k],Math.min(1,ka/Math.max(ka0[k],.05))):0;
          over[k]-=g; kg0[k]-=kg; overA[k]-=a; ka0[k]-=ka;
          let pt=1+(uur?1:0)+g*GOAL[pos]+a*3-(D.r()<.12*deel?1:0)+(uur&&!tegen[k]?NUL[pos]:0);
          if(pos==="GKP"||pos==="DEF") pt-=D.binoom(tegen[k],Math.min(1,deel))>>1;
          if(pos==="GKP") pt+=Math.floor(D.poisson(sv*ltegen/1.4*deel)/3); else if(uur&&D.r()<dcKans) pt+=2;
          const raak=g+a; pt+=raak?Math.min(3,Math.round(1.1*raak+D.r()*1.2)):D.r()<bo*.3*deel?1+Math.floor(D.r()*3):0;
          Pi[k]+=pt; Ki[k]=1;
        }
      }
    }
  }
  /* Gemiddeld gelijk aan het rekenmodel, zodat de meter en de verwachte punten hetzelfde zeggen.
     Het verschil gaat in hele punten, soms wel en soms niet: anders wordt een score van 10 ineens 9,5 en klopt 'haalt 10 of meer' niet. */
  for(const i of lijst){ const nu=stand?.spelers[i], club=M.spelers[i][0];
    if(stand&&Object.entries(stand.duels).some(([k,w])=>w.st&&k.split(">").includes(club))){ if(nu) for(let k=0;k<n;k++){ P[i][k]+=nu.pt; if(nu.min) K[i][k]=1; } continue; }
    let s=0, m=0; for(let k=0;k<n;k++){ s+=P[i][k]; m+=K[i][k]; } if(m){ const v=(M.spelers[i][5]*n-s)/m, heel=Math.floor(v), deel=v-heel; for(let k=0;k<n;k++) if(K[i][k]) P[i][k]+=heel+(D.r()<deel?1:0); } }
  return {P,K,n};
}
/* Punten van één team, met automatische wissels, reserve-aanvoerder en chip. capVan: per naspeling een aanvoerder. */
export function teamscore(M,S,{elf,bank,cap,vice,chip=null,hits=0},capVan=null,van=0,tot=S.n,uit=new Float32Array(S.n)){
  const {P,K}=S, pos=i=>M.spelers[i]?.[1], keer=chip==="3xc"?2:1, LAAG={GKP:1,DEF:3,MID:2,FWD:1};
  const E=elf.filter(i=>P[i]), B=bank.filter(i=>P[i]), vast={GKP:0,DEF:0,MID:0,FWD:0}; elf.forEach(i=>{ const p=pos(i); if(p) vast[p]++; });
  const nooit=elf.filter(i=>!P[i]&&pos(i)).map(pos);          // wie deze week niets verwacht, speelt niet
  for(let k=van;k<tot;k++){
    let t=0, weg=null; for(const p of nooit) (weg||={GKP:0,DEF:0,MID:0,FWD:0})[p]++; for(const i of E){ if(K[i][k]) t+=P[i][k]; else (weg||={GKP:0,DEF:0,MID:0,FWD:0})[pos(i)]++; }
    if(chip==="bboost") for(const i of B) t+=P[i][k];
    else if(weg){ const heeft={...vast};
      for(const i of B){ if(!K[i][k]) continue; const p=pos(i);
        if(p==="GKP"){ if(weg.GKP){ weg.GKP--; t+=P[i][k]; } continue; }
        for(const q of [p,"DEF","MID","FWD"]) if(weg[q]&&(q===p||heeft[q]>LAAG[q])){ weg[q]--; heeft[q]--; heeft[p]++; t+=P[i][k]; break; } } }
    const c=capVan?capVan[k]:cap, v=c===vice?cap:vice; t+=keer*(K[c]?.[k]?P[c][k]:P[v]?.[k]||0);
    uit[k]=Math.round(t-4*hits);
  }
  return uit;
}
/* ── Wat een selectie na deze gameweek nog waard is ──
   De volledige berekening (planner.py, acht weken vooruit met alle transfers) duurt seconden per team. Dit is een
   vuistregel die hem benadert: de beste elf van elke komende week, waarbij een week verder steeds minder telt omdat je
   dan al hebt kunnen wisselen, plus het geld op de bank en de vrije transfers. De getallen komen uit 130 teams die wel
   helemaal zijn doorgerekend; zie docs/REKENMODEL.md voor hoe ver hij ernaast zit. */
export const LATER={weken:8,verval:.74,elf:.73,geld:.72,vrij:1.31,extra:.72};
const PLEK={GKP:[1,1],DEF:[3,5],MID:[2,5],FWD:[1,3]}, INVAL={GKP:.03,DEF:.12,MID:.12,FWD:.12};
/* lijst: [{p,x}] met positie en verwachte punten. Beste elf, band en wat de bank meestal nog oplevert. */
export function weekwaarde(lijst){
  let som=0, band=0, bank=[], n=0;
  for(const p in PLEK){ const l=lijst.filter(s=>s.p===p).sort((a,b)=>b.x-a.x), [min,max]=PLEK[p];
    l.forEach((s,i)=>{ if(i<min){ som+=s.x; n++; if(p!=="GKP") band=Math.max(band,s.x); } else bank.push([s,i<max]); }); }
  bank.sort((a,b)=>b[0].x-a[0].x); for(const [s,mag] of bank){ if(mag&&n<11){ som+=s.x; n++; if(s.p!=="GKP") band=Math.max(band,s.x); } else som+=INVAL[s.p]*s.x; }
  return som+band;
}
/* ploeg: [{p,gw:{week:punten}}], weken: de gameweeks na deze, geld in miljoenen, vrij: vrije transfers voor de volgende. */
export function waardeLater(ploeg,weken,geld,vrij){
  const rest=Math.min(1,weken.length/LATER.weken); let w=0;
  weken.forEach((g,n)=>{ w+=LATER.verval**n*weekwaarde(ploeg.map(s=>({p:s.p,x:+(s.gw?.[g]??0)||0}))); });
  return LATER.elf*w+rest*(LATER.geld*geld+LATER.vrij*(Math.min(vrij,3)-1)+LATER.extra*Math.max(0,vrij-3));
}
const wortel=c=>{ const n=c.length, L=c.map(()=>new Float64Array(n)); for(let i=0;i<n;i++) for(let j=0;j<=i;j++){ let s=c[i][j]; for(let k=0;k<j;k++) s-=L[i][k]*L[j][k]; L[i][j]=i===j?Math.sqrt(Math.max(s,1e-6)):s/L[j][j]; } return L; };
/* Kans per speler dat deze rivaal hem de band geeft. */
export function bandkans(M,t){ const w=t.elf.map(i=>Math.exp(BAND*(M.spelers[i]?.[5]||0))), som=w.reduce((a,b)=>a+b,0); return new Map(t.elf.map((i,j)=>[i,w[j]/som])); }
/* Klaarzetten: rivalen één keer uitrekenen. extra: spelers die jij erbij kunt hebben.
   bereken(rij,{als,later}): als = alleen de naspelingen waarin dit waar is; later = punten die je aan het eind van het
   seizoen mist, omdat je een chip nu al gebruikt. */
export function maakMeter(M,extra=[],n=8000,zaad=7,stand=null,ijk=null){
  const ids=[...M.teams.flatMap(t=>[...t.elf,...t.bank,...(stand?[]:t.scen||[]).flatMap(s=>[...s.elf,...s.bank])]),...extra], S=speel(M,ids,n,zaad,stand), D=dobbel(zaad+1);
  const riv=M.teams.filter(t=>!t.ik).map(t=>{
    if(stand){ const score=teamscore(M,S,t); return {...t,score,eind:score}; }        // na de deadline weten we wie de band heeft
    /* Voor de deadline kan hij nog wisselen of een chip spelen: elk scenario krijgt een even groot deel van de naspelingen. */
    const capVan=new Int32Array(n), score=new Float32Array(n), eind=new Float32Array(n), sc=t.scen?.length?t.scen:[t];
    sc.forEach((s,i)=>{ const van=Math.floor(i*n/sc.length), tot=Math.floor((i+1)*n/sc.length), w=[...bandkans(M,s).values()];
      for(let k=van;k<tot;k++){ let u=D.r(), j=0; while(j<w.length-1&&(u-=w[j])>0) j++; capVan[k]=s.elf[j]; }
      teamscore(M,S,{elf:s.elf,bank:s.bank,vice:s.vice??t.vice,chip:s.chip},capVan,van,tot,score);
      for(let k=van;k<tot;k++) eind[k]=score[k]-(s.kost||0); });
    return {...t,score,eind}; });
  const m=M.teams.length, nr=[...M.teams.keys()], ik=M.teams.findIndex(t=>t.ik); let rest=null;
  if(M.rest){ const L=wortel(M.rest.c); rest=new Float32Array(n*REST*m); const z=new Float64Array(m);
    for(let k=0;k<n*REST;k++){ for(const i of nr) z[i]=D.normaal(); for(const i of nr){ let s=M.rest.m[i]; for(let j=0;j<=i;j++) s+=L[i][j]*z[j]; rest[k*m+i]=s; } } }
  const plek=riv.map(t=>M.teams.findIndex(x=>x.entry===t.entry));
  /* De rest van het seizoen komt hier uit een benadering met gemiddelden. Die schuiven we zo dat de kans bij het plan
     precies die uit de volledige naspeling is (M.een), anders staan er op twee pagina's twee antwoorden. */
  let schuif=ijk?.ik??0;
  /* Hoe het seizoen voor iedereen kan aflopen: per naspeling de eindstand van alle teams. mijn: de score van jouw team. */
  const eind=(mijn,f)=>{ const t=new Float64Array(m), s=nr.map(j=>j===ik?mijn:riv[plek.indexOf(j)].eind); for(let k=0;k<n;k++) for(let r=0;r<REST;r++){ const o=(k*REST+r)*m; for(const j of nr) t[j]=rest[o+j]+s[j][k]; f(t); } };
  /* Dezelfde schuif voor de rivalen: zo staat er bij elk team de kans uit de volledige naspeling. */
  let rivSchuif=ijk?.riv??null;
  const doel=M.teams.map(t=>t.een??0), pas=s=>{ for(let k=0;k<n*REST;k++) for(const j of nr) rest[k*m+j]+=s[j]; };
  if(rest&&rivSchuif) pas(rivSchuif);
  else if(rest&&ijk==null&&!stand&&M.teams[ik].een!=null){ rivSchuif=new Float64Array(m); const mijn=teamscore(M,S,M.teams[ik]), lo=p=>Math.log(p/(1-p));
    for(let i=0;i<14;i++){ const tel=new Float64Array(m); let q=0; eind(mijn,t=>{ let b=0; for(const j of nr) if(t[j]>t[b]) b=j; tel[b]++; q++; });
      const s=nr.map(j=>doel[j]<.003||doel[j]>.997?0:Math.max(-20,Math.min(20,22*(lo(doel[j])-lo((tel[j]+.5)/(q+1)))))); pas(s); s.forEach((x,j)=>{ rivSchuif[j]+=x; }); } }
  /* Voor de top 3 zit er na die schuif nog hooguit een procentpunt tussen. Dat trekken we recht op de plek van het team. */
  let driePas=ijk?.drie??null; const kant=p=>Math.log(p/(1-p)), recht=(p,j)=>driePas&&p>0&&p<1?1/(1+Math.exp(-kant(p)-driePas[j])):p;
  const reken=(rij,{als=null,later=0}={})=>{ later+=schuif;
    const mijn=teamscore(M,S,rij); let q=0, win=0, laatst=0, som=0, een=0, drie=0, onder=0, beter=0, qr=0; const voor=new Float64Array(riv.length);
    for(let k=0;k<n;k++){ if(als&&!als(S,k)) continue; q++; som+=mijn[k];
      let h=0, hg=0, l=0, lg=0; for(const t of riv){ const s=t.score[k]; if(s>mijn[k]) h++; else if(s===mijn[k]){ hg++; lg++; } else l++; }
      if(!h) win+=1/(1+hg); if(!l) laatst+=1/(1+lg); beter+=h+hg/2;
      if(rest) for(let r=0;r<REST;r++){ const o=(k*REST+r)*m, ikT=rest[o+ik]+mijn[k]-later; let hoger=0, lager=0; for(let j=0;j<riv.length;j++){ if(rest[o+plek[j]]+riv[j].eind[k]>ikT) hoger++; else { lager++; voor[j]++; } } qr++; if(!hoger) een++; if(hoger<3) drie++; if(!lager) onder++; } }
    return {deel:q/n,gem:som/q,win:win/q,laatst:laatst/q,plek:1+beter/q,een:qr?een/qr:null,drie:qr?recht(drie/qr,ik):null,onder:qr?onder/qr:null,voor:qr?Object.fromEntries(riv.map((t,j)=>[t.entry,voor[j]/qr])):null}; };
  /* Alle teams in één keer: {entry, win, laatst, een, drie, onder, gem}. Elke kolom telt op tot 1, en drie tot 3. */
  const alle=(rij,{later=0}={})=>{ later+=schuif;
    const mijn=teamscore(M,S,rij), s=nr.map(j=>j===ik?mijn:riv[plek.indexOf(j)].score), u=M.teams.map(t=>({entry:t.entry,ik:!!t.ik,win:0,laatst:0,een:rest?0:null,drie:rest?0:null,onder:rest?0:null,gem:0}));
    for(let k=0;k<n;k++){ let h=-1e9, l=1e9, nh=0, nl=0; for(const j of nr){ const x=s[j][k]; u[j].gem+=x/n; if(x>h){ h=x; nh=1; } else if(x===h) nh++; if(x<l){ l=x; nl=1; } else if(x===l) nl++; }
      for(const j of nr){ if(s[j][k]===h) u[j].win+=1/nh/n; if(s[j][k]===l) u[j].laatst+=1/nl/n; } }
    if(rest){ const d=1/(n*REST); eind(mijn,t=>{ t[ik]-=later; let b=-1, c=-1, e=-1, o=0; for(const j of nr){ if(t[j]<t[o]) o=j; if(b<0||t[j]>t[b]){ e=c; c=b; b=j; } else if(c<0||t[j]>t[c]){ e=c; c=j; } else if(e<0||t[j]>t[e]) e=j; }
      u[b].een+=d; u[o].onder+=d; for(const j of [b,c,e]) if(j>=0) u[j].drie+=d; }); u.forEach((x,j)=>{ x.drie=recht(x.drie,j); }); }
    return u; };
  if(ijk==null&&!stand&&rest&&M.een>0&&M.een<1){ let a=-60, b=60; for(let i=0;i<9;i++){ schuif=(a+b)/2; if(reken(M.teams[ik]).een>M.een) a=schuif; else b=schuif; } schuif=(a+b)/2; }
  if(ijk==null&&!stand&&rest&&M.teams[ik].drie!=null) driePas=alle(M.teams[ik]).map((x,j)=>{ const p=M.teams[j].drie; return p>0&&p<1&&x.drie>0&&x.drie<1?kant(p)-kant(x.drie):0; });
  return {S,riv,bereken:reken,alle,ijk:{ik:schuif,riv:rivSchuif,drie:driePas}};
}
/* De meter tijdens de gameweek: echte teams en echte punten. */
export function liveMeter(M,feed,n=8000,ijk={}){
  const CH={bboost:1,"3xc":1}, onbekend=new Map();
  const teams=M.teams.map(t=>{ const p=feed.ploegen.find(x=>String(x.e)===String(t.entry)); if(!p) return null;
    p.p.forEach(([id])=>{ if(!M.spelers[id]&&feed.spelers[id]) onbekend.set(id,feed.spelers[id]); });
    return {...t,elf:p.p.slice(0,11).map(q=>q[0]),bank:p.p.slice(11).map(q=>q[0]),cap:p.p.find(q=>q[2])?.[0],vice:p.p.find(q=>q[3])?.[0],chip:p.chip in CH?p.chip:null,hits:(p.straf||0)/4}; });
  if(teams.some(t=>!t)) return null;
  const spelers={...M.spelers}; onbekend.forEach((s,id)=>{ spelers[id]=[s.t,s.p,[0,0,0,0,0],84,0,0,[]]; });
  const L={...M,teams,spelers}, ik=teams.find(t=>t.ik); const m=maakMeter(L,[],n,7,standVan(feed),ijk); return {...m.bereken(ik),alle:m.alle(ik),teams};
}
