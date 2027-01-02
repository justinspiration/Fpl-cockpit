/* Rekenwerk achter Live en Aanvoerder in de cockpit. Puur, zodat tests/test_cockpit_reken.mjs het kan nalopen.
   cockpit_jas.py zet dit bestand samen met reken() uit next_teams.mjs in cockpit.html. */
import {reken} from "./next_teams.mjs";

/* Totaal van voor deze gameweek. FPL telt de lopende punten soms al mee in het totaal, soms nog niet; en of de
   strafpunten in het weekcijfer zitten verschilt ook. De som uit het archief wijst de goede van de drie aan. */
export function basisVan(rij,ploeg,som){
  const k=[rij.totaal,rij.totaal-(rij.gw||0),rij.totaal-(rij.gw||0)+(ploeg?.straf||0)];
  return som==null?(rij.gw?k[1]:k[0]):k.reduce((a,b)=>Math.abs(b-som)<Math.abs(a-som)?b:a);
}
export function archiefSom(archief,entry,gw){
  const G=archief?.gameweeks||{}; let som=0;
  for(let g=1;g<gw;g++){ const m=G[g]?.managers.find(x=>String(x.entry)===String(entry)); if(!m) return null; som+=m.punten||0; }
  return som;
}
/* De league zoals hij er nu voor staat. rijen: D.league.rijen, feed: antwoord van arena-live. */
export function leagueNu(feed,rijen,archief,xp){
  const bron={spelers:feed.spelers,wedstrijden:feed.wedstrijden};
  const uit=feed.ploegen.map(p=>{
    const r=rijen.find(x=>String(x.entry)===String(p.e)); if(!r) return null;
    const t=reken(p,bron,xp), basis=basisVan(r,p,archiefSom(archief,p.e,feed.gw));
    return {...t,team:r.team,manager:r.manager,ik:!!r.ik,basis,totaal:basis+t.nu};
  }).filter(Boolean);
  const plek=(k,m)=>1+uit.filter(x=>x[k]>m[k]).length;
  uit.forEach(m=>{ m.was=plek("basis",m); m.plek=plek("totaal",m); });
  return uit.sort((a,b)=>b.totaal-a.totaal||a.was-b.was);
}
/* Wat een speler jou oplevert of kost tegenover het gemiddelde van de anderen. */
export function invloed(stand){
  const ik=stand.find(m=>m.ik), rest=stand.filter(m=>!m.ik); if(!ik||!rest.length) return [];
  const alle=new Map(); stand.forEach(m=>m.lijst.forEach(p=>{ if(!alle.has(p.id)) alle.set(p.id,p); }));
  const factor=(m,id)=>m.lijst.find(p=>p.id===id)?.x||0;
  return [...alle.values()].map(p=>{ const mijn=factor(ik,p.id), ander=rest.reduce((n,m)=>n+factor(m,p.id),0)/rest.length;
    return {id:p.id,n:p.n,t:p.t,pt:p.pt,mijn,heeft:rest.filter(m=>factor(m,p.id)>0).length,van:rest.length,d:p.pt*(mijn-ander)}; })
    .filter(x=>Math.abs(x.d)>=.05).sort((a,b)=>b.d-a.d);
}
export const fase=feed=>{ const W=feed.wedstrijden||[]; return feed.klaar||W.length&&W.every(f=>f.st===2)?"klaar":W.some(f=>f.st===1)?"bezig":W.some(f=>f.st===2)?"tussen":"voor"; };

/* Aanvoerderskandidaten: eigen spelers met hun kansen, en hoeveel rivalen ze hebben of waarschijnlijk de band geven.
   We nemen aan dat een rivaal de speler kiest van wie wij het meest verwachten. Dat klopte in GW5 tot en met 18 in
   72% van de 126 keuzes; "dezelfde als vorige week" maar in 44%. db: alle spelers. */
export function kandidaten(xi,g,rijen,db){
  const naam=s=>s.n+"|"+s.t, xp=new Map(db.map(p=>[naam(p),p.p==="GKP"?0:p.gw?.[g]||0]));
  const rest=(rijen||[]).filter(r=>!r.ik&&r.squad?.length), zelfde=(s,p)=>naam(s)===naam(p);
  const top=rest.map(r=>r.squad.reduce((a,b)=>(xp.get(naam(b))||0)>(xp.get(naam(a))||0)?b:a));
  return xi.filter(p=>p.p!=="GKP"&&!["i","s","u","n"].includes(p.status)).map(p=>({p,xp:p.gw?.[g]||0,k:p.kansen?.[g]||null,van:rest.length,
    heeft:rest.filter(r=>r.squad.some(s=>zelfde(s,p))).length,band:top.filter(s=>zelfde(s,p)).length}))
    .filter(x=>x.xp>0).sort((a,b)=>b.xp-a.xp);
}
/* Beste: hoogste verwachting. Veilig: dicht bij de beste en het meest bij rivalen in gebruik, dus je verliest weinig als
   hij scoort. Inlopen: de grootste kans op een uitschieter die je rivalen niet dubbel hebben. */
export function bandkeuze(l){
  if(!l.length) return null;
  const beste=l[0], deel=x=>x.van?(x.band+x.heeft*.5)/x.van:0, kies=(r,f)=>r.reduce((a,b)=>f(b)>f(a)+1e-9?b:a);
  const veilig=kies(l.filter(x=>x.xp>=beste.xp*.85),deel);
  const durf=l.filter(x=>x.k&&x!==veilig&&x.xp>=beste.xp*.75);
  return {beste,veilig,inlopen:durf.length?kies(durf,x=>x.k.tien*(1-(x.van?x.band/x.van:0)-(x.van?x.heeft/x.van:0)*.25)):null};
}
/* Wat er in de FPL-app nog anders staat dan in het plan. nu: {elf,bank,cap,vice} zoals FPL het heeft, plan: de eerste week
   van het plan, xp: verwachte punten per speler. Per regel staat erbij wat hij deze week oplevert, als dat in punten te zeggen is. */
export function taken(nu,plan,xp){
  const uit=[], ruil=new Map(plan.uit_id.map((u,i)=>[u,plan.in_id[i]])), na=l=>l.map(i=>ruil.get(i)??i), som=l=>l.reduce((a,i)=>a+xp(i),0);
  if(plan.chip) uit.push({soort:"chip",chip:plan.chip});
  if(plan.uit_id.length) uit.push({soort:"transfer",uit:plan.uit_id,in:plan.in_id});
  const nieuw=plan.chip==="wildcard"||plan.chip==="freehit", elf=na(nu.elf), bank=na(nu.bank), cap=ruil.get(nu.cap)??nu.cap, vice=ruil.get(nu.vice)??nu.vice;
  if(!nieuw){
    const erin=plan.elf.filter(i=>!elf.includes(i)), eruit=elf.filter(i=>!plan.elf.includes(i));
    if(erin.length){ uit.push({soort:"basis",in:erin,uit:eruit,punten:som(erin)-som(eruit)}); eruit.forEach((u,k)=>{ bank[bank.indexOf(erin[k])]=u; }); }
  }
  if(cap!==plan.aanvoerder_id) uit.push({soort:"band",van:cap,naar:plan.aanvoerder_id,punten:(xp(plan.aanvoerder_id)-xp(cap))*(plan.chip==="3xc"?2:1)});
  if(vice!==plan.vice_id) uit.push({soort:"reserve",naar:plan.vice_id});
  if(!nieuw&&plan.chip!=="bboost"&&bank.join()!==plan.bank_ids.join()) uit.push({soort:"bank",rij:plan.bank_ids.slice(1)});
  return uit;
}
