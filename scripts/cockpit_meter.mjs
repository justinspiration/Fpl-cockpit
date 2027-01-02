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
/* Speelt de gameweek n keer na voor de spelers in ids. P: punten, K: speelde hij. */
export function speel(M,ids,n,zaad=7){
  const D=dobbel(zaad), clubs=Object.keys(M.fx).sort(), ruis=s=>{ const x=new Float32Array(n); for(let i=0;i<n;i++) x[i]=Math.exp(s*D.normaal()-s*s/2); return x; };
  const aanval={}, achter={}; clubs.forEach(c=>{ aanval[c]=ruis(RUIS_CLUB); }); clubs.forEach(c=>{ achter[c]=ruis(RUIS_CLUB); });
  const lijst=[...new Set(ids)].filter(i=>M.spelers[i]).sort((a,b)=>a-b), P={}, K={}, vorm={}, per={};
  lijst.forEach(i=>{ P[i]=new Float32Array(n); K[i]=new Uint8Array(n); vorm[i]=ruis(RUIS_SPELER); (per[M.spelers[i][0]]||=[]).push(i); });
  const gh=new Uint8Array(n), ga=new Uint8Array(n), over=new Uint8Array(n), overA=new Uint8Array(n), kg0=new Float32Array(n), ka0=new Float32Array(n);
  for(const thuis of clubs) for(const [uit,h,lt,lu] of M.fx[thuis]){
    if(!h) continue;
    for(let k=0;k<n;k++){ gh[k]=D.poisson(lt*aanval[thuis][k]*(achter[uit]?.[k]??1)); ga[k]=D.poisson(lu*(aanval[uit]?.[k]??1)*achter[thuis][k]); }
    for(const [club,opp,isThuis,voor,tegen,lam,ltegen] of [[thuis,uit,1,gh,ga,lt,lu],[uit,thuis,0,ga,gh,lu,lt]]){
      over.set(voor); overA.set(voor); kg0.fill(1); ka0.fill(1);
      for(const i of per[club]||[]){
        const [,pos,[xg,xa,dc,bo,sv],vol,basis,,duels]=M.spelers[i], d=duels.find(x=>x[0]===opp&&x[1]===isThuis); if(!d||d[2]<=0) continue;
        const f=basis?Math.max(.4,Math.min(2,lam/basis)):1, dcKans=pos==="GKP"?0:drempelkans(dc*vol/90,DREMPEL[pos]), Pi=P[i], Ki=K[i], V=vorm[i];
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
  /* Gemiddeld gelijk aan het rekenmodel, zodat de meter en de verwachte punten hetzelfde zeggen. */
  for(const i of lijst){ let s=0, m=0; for(let k=0;k<n;k++){ s+=P[i][k]; m+=K[i][k]; } if(m){ const v=(M.spelers[i][5]*n-s)/m; for(let k=0;k<n;k++) if(K[i][k]) P[i][k]+=v; } }
  return {P,K,n};
}
/* Punten van één team, met automatische wissels, reserve-aanvoerder en chip. capVan: per naspeling een aanvoerder. */
export function teamscore(M,S,{elf,bank,cap,vice,chip=null,hits=0},capVan=null){
  const {P,K,n}=S, uit=new Float32Array(n), pos=i=>M.spelers[i]?.[1], keer=chip==="3xc"?2:1, LAAG={GKP:1,DEF:3,MID:2,FWD:1};
  const E=elf.filter(i=>P[i]), B=bank.filter(i=>P[i]), vast={GKP:0,DEF:0,MID:0,FWD:0}; elf.forEach(i=>{ const p=pos(i); if(p) vast[p]++; });
  for(let k=0;k<n;k++){
    let t=0, weg=null; for(const i of E){ if(K[i][k]) t+=P[i][k]; else (weg||={GKP:0,DEF:0,MID:0,FWD:0})[pos(i)]++; }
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
const wortel=c=>{ const n=c.length, L=c.map(()=>new Float64Array(n)); for(let i=0;i<n;i++) for(let j=0;j<=i;j++){ let s=c[i][j]; for(let k=0;k<j;k++) s-=L[i][k]*L[j][k]; L[i][j]=i===j?Math.sqrt(Math.max(s,1e-6)):s/L[j][j]; } return L; };
/* Kans per speler dat deze rivaal hem de band geeft. */
export function bandkans(M,t){ const w=t.elf.map(i=>Math.exp(BAND*(M.spelers[i]?.[5]||0))), som=w.reduce((a,b)=>a+b,0); return new Map(t.elf.map((i,j)=>[i,w[j]/som])); }
/* Klaarzetten: rivalen één keer uitrekenen. extra: spelers die jij erbij kunt hebben.
   bereken(rij,{als,later}): als = alleen de naspelingen waarin dit waar is; later = punten die je aan het eind van het
   seizoen mist, omdat je een chip nu al gebruikt. */
export function maakMeter(M,extra=[],n=8000,zaad=7){
  const ids=[...M.teams.flatMap(t=>[...t.elf,...t.bank]),...extra], S=speel(M,ids,n,zaad), D=dobbel(zaad+1);
  const riv=M.teams.filter(t=>!t.ik).map(t=>{
    const w=[...bandkans(M,t).values()], capVan=new Int32Array(n);
    for(let k=0;k<n;k++){ let u=D.r(), j=0; while(j<w.length-1&&(u-=w[j])>0) j++; capVan[k]=t.elf[j]; }
    return {...t,score:teamscore(M,S,t,capVan)}; });
  const m=M.teams.length, nr=[...M.teams.keys()], ik=M.teams.findIndex(t=>t.ik); let rest=null;
  if(M.rest){ const L=wortel(M.rest.c); rest=new Float32Array(n*REST*m); const z=new Float64Array(m);
    for(let k=0;k<n*REST;k++){ for(const i of nr) z[i]=D.normaal(); for(const i of nr){ let s=M.rest.m[i]; for(let j=0;j<=i;j++) s+=L[i][j]*z[j]; rest[k*m+i]=s; } } }
  const plek=riv.map(t=>M.teams.findIndex(x=>x.entry===t.entry));
  return {S,riv,bereken(rij,{als=null,later=0}={}){
    const mijn=teamscore(M,S,rij); let q=0, win=0, laatst=0, som=0, een=0, onder=0, beter=0, qr=0;
    for(let k=0;k<n;k++){ if(als&&!als(S,k)) continue; q++; som+=mijn[k];
      let h=0, hg=0, l=0, lg=0; for(const t of riv){ const s=t.score[k]; if(s>mijn[k]) h++; else if(s===mijn[k]){ hg++; lg++; } else l++; }
      if(!h) win+=1/(1+hg); if(!l) laatst+=1/(1+lg); beter+=h+hg/2;
      if(rest) for(let r=0;r<REST;r++){ const o=(k*REST+r)*m, ikT=rest[o+ik]+mijn[k]-later; let hoger=0, lager=0; for(let j=0;j<riv.length;j++){ if(rest[o+plek[j]]+riv[j].score[k]>ikT) hoger++; else lager++; } qr++; if(!hoger) een++; if(!lager) onder++; } }
    return {deel:q/n,gem:som/q,win:win/q,laatst:laatst/q,plek:1+beter/q,een:qr?een/qr:null,onder:qr?onder/qr:null}; }};
}
