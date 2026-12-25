import test from "node:test"; import assert from "node:assert/strict"; import {readFileSync} from "node:fs";
import {momenten,kies,kort,bezigeRonde,wakker} from "../supabase/functions/arena-melding/momenten.mjs";
import {maak} from "../scripts/meldingen_data.mjs";

const J="258669", R="718133", W="474518", M="423890", T=s=>Date.parse(s), DL="2026-12-26T11:00:00+00:00";
const ronde=(stemmen=[])=>({gw:17,deadline:DL,duels:{a:[J,R,"g"],b:[W,M,"g"]},stemmen});
const ctx=(nu,o={})=>({nu:T(nu),leden:[J,R,W,M],rondes:[ronde(o.stemmen)],ronde:ronde(),week:null,live:null,g:null,...o});
const soort=(l,s,e=J)=>l.filter(b=>b.soort===s&&b.e===e);
/* Twee teams: Justin heeft Haaland (1, club 10) als aanvoerder, Roy Palmer (2, club 11). 3 en 4 zitten er ook in. */
const spel=(fx,pt,o={})=>({live:{fixtures:fx,elementen:new Map(Object.entries(pt).map(([id,x])=>[+id,{total_points:x[0],minutes:x[1]??90}]))},
  g:{gw:17,voor:o.voor||{},spelers:{1:{n:"Haaland",t:10},2:{n:"Palmer",t:11},3:{n:"Saka",t:12},4:{n:"Rice",t:12}},clubs:{10:"Man City",11:"Chelsea",12:"Arsenal",13:"Everton"},
    picks:{[J]:{straf:0,p:[[1,2,1,0],[3,1,0,1],[4,0,0,0]]},[R]:{straf:4,p:[[2,2,1,0],[3,1,0,0]]}}}});
const F=(id,h,a,k,s={})=>({id,team_h:h,team_a:a,kickoff_time:k,started:false,finished:false,finished_provisional:false,...s});

test("stemherinnering: alleen wie nog moet, vanaf 3 uur ervoor, nooit over je eigen duel",()=>{
  assert.equal(momenten(ctx("2026-12-26T07:55:00Z")).length,0);
  const l=momenten(ctx("2026-12-26T08:05:00Z",{stemmen:[[J,"b",true]]}));
  assert.equal(soort(l,"stem").length,0); assert.equal(soort(l,"stem",R)[0].titel,"Nog 1 duel te voorspellen"); assert.match(soort(l,"stem",R)[0].tekst,/tot 12:00/);
  assert.equal(soort(l,"deadline").length,0);
});
test("deadline een uur ervoor, met de bekerweek erbij",()=>{
  const l=momenten(ctx("2026-12-26T10:15:00Z",{week:{gw:16,per:{},beker:{gw:17,ronde:"Kwartfinale",paren:[[J,W]]}}}));
  assert.match(soort(l,"deadline")[0].tekst,/45 minuten/); assert.equal(soort(l,"beker")[0].titel,"Kwartfinale tegen Wessel"); assert.equal(soort(l,"beker",R).length,0);
});
test("jokers liggen open na de deadline",()=>{ assert.match(soort(momenten(ctx("2026-12-26T11:03:00Z",{stemmen:[[J,"b",true],[R,"b",false]]})),"jokers",W)[0].tekst,/^1 joker ingezet/); });
test("jouw duel en de aftrap van je aanvoerder",()=>{
  const fx=[F(1,10,13,"2026-12-26T12:30:00Z"),F(2,11,12,"2026-12-26T15:00:00Z")], l=momenten(ctx("2026-12-26T12:12:00Z",spel(fx,{})));
  assert.deepEqual([soort(l,"duel")[0].titel,soort(l,"duel")[0].tekst],["Jij tegen Roy","Jij gaf Haaland de band, Roy koos Palmer."]);
  assert.equal(soort(l,"kapitein")[0].tekst,"Je aanvoerder speelt om 13:30 thuis tegen Everton."); assert.equal(soort(l,"kapitein",R).length,0);
});
test("punten van je aanvoerder pas na de definitieve wedstrijd, en ook als die niet speelde",()=>{
  const kl={started:true,finished_provisional:true}, bijna=[F(1,10,13,"2026-12-26T12:30:00Z",kl),F(2,11,12,"2026-12-26T15:00:00Z")];
  assert.equal(soort(momenten(ctx("2026-12-26T14:40:00Z",spel(bijna,{1:[13]}))),"kapitein").length,0);
  const af=[{...bijna[0],finished:true},bijna[1]];
  assert.equal(soort(momenten(ctx("2026-12-26T16:00:00Z",spel(af,{1:[13]}))),"kapitein")[0].titel,"Haaland: 26 punten met de band");
  const nul=soort(momenten(ctx("2026-12-26T16:00:00Z",spel(af,{1:[0,0]}))),"kapitein")[0]; assert.equal(nul.titel,"Haaland kwam niet in actie"); assert.match(nul.tekst,/Saka/);
});
test("uitschieters: hooguit één per keer, ook van de bank",()=>{
  const af=[F(1,10,13,"2026-12-26T12:30:00Z",{started:true,finished:true}),F(2,11,12,"2026-12-26T15:00:00Z",{started:true,finished:true})];
  const l=momenten(ctx("2026-12-26T18:00:00Z",spel(af,{1:[2],2:[2],3:[14],4:[11]}))), s=soort(l,"spelers"); assert.equal(s.length,2);
  assert.equal(s[0].titel,"Saka pakt 14 punten"); assert.match(s[0].tekst,/^Eén andere/); assert.equal(s[1].titel,"11 punten op je bank");
  assert.deepEqual(kies(s,new Set(s.map(b=>b.sleutel))).map(b=>b.titel),["Saka pakt 14 punten"]); assert.equal(kies(s,new Set([s[1].sleutel])).length,1);
});
test("een voorsprong die heen en weer springt is geen nieuws",()=>{
  const fx=[F(1,10,13,"2026-12-26T12:30:00Z",{started:true}),F(2,11,12,"2026-12-26T12:30:00Z",{started:true})]; let voor={}; const gemeld=[];
  const meet=(a,b)=>{ const c=ctx("2026-12-26T13:30:00Z",spel(fx,{1:[a],2:[b],3:[1],4:[1]},{voor})); const l=momenten(c).filter(x=>x.sleutel.startsWith("inhaal")); voor=c.g.voor; gemeld.push(l.length); return l; };
  meet(1,1); meet(1,4); meet(4,1); meet(1,4);
  assert.deepEqual(gemeld,[0,0,0,0]);
});
test("wie er twee metingen op rij voorstaat, haalt in",()=>{
  const fx=[F(1,10,13,"2026-12-26T12:30:00Z",{started:true}),F(2,11,12,"2026-12-26T12:30:00Z",{started:true})]; let voor={};
  const meet=(a,b)=>{ const c=ctx("2026-12-26T13:30:00Z",spel(fx,{1:[a],2:[b],3:[1],4:[1]},{voor})); const l=momenten(c).filter(x=>x.sleutel.startsWith("inhaal")); voor=c.g.voor; return l; };
  assert.equal(meet(5,1).length,0); assert.equal(meet(5,9).length,0); const l=meet(5,9);
  assert.deepEqual(l.map(b=>[b.e,b.titel,b.tekst]),[[J,"Roy haalt je in","11 tegen 15. Jij hebt nog 2 spelers, Roy nog 2."],[R,"Je haalt Justin in!","15 tegen 11. Jij hebt nog 2 spelers, Justin nog 2."]]);
  assert.equal(meet(5,9).length,0); meet(20,9); assert.equal(meet(20,9)[0].sleutel,`inhaal:17:2:${J}`);
});
test("'s nachts stil, en GW16 levert niets achteraf op",()=>{
  assert.ok(!wakker(T("2026-12-26T22:00:00Z"))); assert.ok(wakker(T("2026-12-26T21:20:00Z"))); assert.ok(!wakker(T("2026-12-27T07:30:00Z")));
  assert.equal(momenten({...ctx("2026-12-25T15:00:00Z"),rondes:[{...ronde(),gw:16,deadline:"2026-12-19T11:00:00Z"}],week:{gw:16,per:{[J]:{gewonnen:[],pijnlijk:[],records:[]}}}}).length,0);
});
test("na de week: uitslag en prijzen uit de echte data",()=>{
  const D=JSON.parse(readFileSync(new URL("../data/awards.json",import.meta.url))), w=maak(D), gw=w.gw, alle=Object.keys(w.per);
  assert.equal(alle.length,10); for(const e of alle) assert.equal(w.per[e].punten,w.per[e].duel?.ik??w.per[e].punten);
  const week={...w,gw:17}, l=momenten({nu:T("2026-12-29T10:00:00Z"),leden:alle,rondes:[ronde()],ronde:null,week,live:null,g:null});
  assert.equal(soort(l,"prijzen").length,1); assert.equal(l.filter(b=>b.soort==="uitslag").length,alle.filter(e=>w.per[e].duel).length);
  for(const b of l){ assert.ok(b.titel.length<=42,b.titel); assert.ok(b.tekst.length<=140,b.tekst); assert.doesNotMatch(b.titel+b.tekst,/undefined|null|NaN/); }
});
test("beker en records",()=>{
  const x={gewonnen:["De Muur"],pijnlijk:[],records:["Beste band"],duel:null,arena:null,beker:{ronde:"Voorronde",door:true,tegen:R,ik:70,ander:60,volgende:["Kwartfinale",23]}};
  const l=momenten({...ctx("2026-12-29T10:00:00Z"),ronde:null,week:{gw:17,per:{[J]:x,[R]:{...x,records:[],beker:{...x.beker,door:false,volgende:null}}}}});
  assert.equal(soort(l,"beker")[0].tekst,"70 tegen 60, langs Roy. De kwartfinale is in GW23."); assert.equal(soort(l,"beker",R)[0].titel,"Finale verloren");
  assert.equal(soort(l,"prijzen")[0].titel,"Je staat op de Recordmuur!"); assert.equal(soort(l,"prijzen",R)[0].titel,"Prijs voor jou: De Muur");
});
test("selectie compact en de bezige ronde",()=>{
  assert.deepEqual(kort({picks:[{element:5,multiplier:3,is_captain:true}],entry_history:{event_transfers_cost:8}}),{p:[[5,3,1,0]],straf:8});
  assert.equal(bezigeRonde([ronde()],T("2026-12-26T10:59:00Z")),null); assert.equal(bezigeRonde([ronde()],T("2026-12-26T11:01:00Z")).gw,17);
});
