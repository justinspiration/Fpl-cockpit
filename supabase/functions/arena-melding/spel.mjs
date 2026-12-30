import {wissel,speelstaat} from "./wissels.mjs";
/* De stand van de speelronde, zoals de meldingen en de tijdlijn hem allebei gebruiken.
   live = {fixtures, elementen:Map(id→stats)}, g = het geheugen {gw, picks, spelers, clubs, voor}. */
export const MIN=60e3, UUR=60*MIN;
export const deel=(t,o)=>new Intl.DateTimeFormat("nl-NL",{timeZone:"Europe/Amsterdam",hourCycle:"h23",...o}).format(t);

/* FPL sluit een wedstrijd pas de volgende ochtend af. De punten staan al vast zodra de bonus erin zit, ongeveer een uur
   na het fluitsignaal: vanaf dan is hij voor ons klaar. dicht = ook door FPL afgesloten. */
export const gespeeld=f=>({...f,dicht:!!f.finished,finished:!!(f.finished||f.finished_provisional&&(f.stats||[]).some(s=>s.identifier==="bonus"&&(s.h?.length||s.a?.length)))});
export function spelstand({live,g}){
  const fx=live.fixtures, S=id=>g.spelers[id]||{n:"Je speler",t:0}, punten=id=>live.elementen.get(id)?.total_points, minuten=id=>live.elementen.get(id)?.minutes;
  const van=t=>fx.filter(f=>f.team_h===t||f.team_a===t), klaar=t=>van(t).length>0&&van(t).every(f=>f.finished);
  const cap=e=>g.picks[e]?.p.find(p=>p[2]), bezig=t=>van(t).some(f=>!f.finished&&!f.finished_provisional);
  /* De teams met automatische wissels en de band erin verwerkt, net als in de app. */
  const P=Object.fromEntries(Object.entries(g.picks).map(([e,t])=>[e,{...t,...wissel(t.p,id=>({p:S(id).p,...speelstaat(live.elementen.get(id),van(S(id).t))}))}]));
  const score=e=>{ if(!P[e]) return null; let n=-P[e].straf, over=0; for(const [id,x] of P[e].p){ const p=punten(id); if(p==null) return null; n+=p*x; if(x&&bezig(S(id).t)) over++; } return {n,over}; };
  return {fx,S,punten,minuten,van,klaar,cap,bezig,P,score,nul:id=>(live.elementen.get(id)?.clean_sheets||0)>0};
}

/* Clean sheets van keepers en verdedigers. FPL geeft hem na 60 minuten en haalt hem weer weg bij een tegengoal.
   Geeft terug wie hem net kwijt is, per club, en onthoudt in g.nul wie hem nu heeft. */
export const achterin=(S,id)=>["GKP","DEF"].includes(S(id).p);
export function nullen(c,h){
  const {g}=c, ids=[...new Set(Object.values(h.P).flatMap(t=>t.p.map(q=>q[0])))].filter(id=>achterin(h.S,id)), nu=ids.filter(h.nul);
  for(const id of (g.nul||[]).filter(id=>ids.includes(id)&&!nu.includes(id)&&h.minuten(id)!=null)) (g.nulweg||={})[id]=c.nu;
  for(const id of nu) if(g.nulweg) delete g.nulweg[id];
  g.nul=nu;
}

/* Een nieuwe leider telt pas als die 4 minuten later nog voorstaat, zodat een afgekeurde goal of een bonuspunt
   dat heen en weer springt geen nieuws is. De eerste voorsprong van de week ook niet.
   Per duel onthouden: l = leider, k = kandidaat, s = sinds wanneer, n = hoe vaak er al ingehaald is. */
function voorsprong(oud,nu,t){
  if(!nu||nu===oud.l) return [{l:oud.l,k:oud.l,n:oud.n}];
  if(!oud.l) return [{l:nu,k:nu,n:0}];
  if(oud.k!==nu) return [{...oud,k:nu,s:t}];
  if(t-(oud.s||0)<4*MIN) return [oud];
  return [{l:nu,k:nu,n:oud.n+1},oud.s||t];
}
/* Geeft terug wie er net is ingehaald, en werkt het geheugen bij. */
export function inhalen(c,h){
  const uit=[], {g,ronde:r}=c; if(!h.fx.some(f=>f.started)||h.fx.every(f=>f.finished)) return uit;
  const voor={...g.voor};
  for(const [paar,[a,b]] of Object.entries(r.duels)){
    if(!g.picks[a]||!g.picks[b]) continue; const x=h.score(a), y=h.score(b); if(!x||!y) continue;
    const nu=x.n>y.n?a:y.n>x.n?b:null, [na,sinds]=voorsprong(voor[paar]||{l:null,k:null,n:0},nu,c.nu); voor[paar]=na;
    if(sinds) uit.push({paar,n:na.n,t:sinds,wint:nu,verliest:nu===a?b:a,w:nu===a?x:y,v:nu===a?y:x});
  }
  g.voor=voor; return uit;
}
