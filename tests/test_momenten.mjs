import test from "node:test"; import assert from "node:assert/strict"; import {readFileSync} from "node:fs";
import {momenten,kies,kort,bezigeRonde,wakker,wil,meet,uitleg,APART} from "../supabase/functions/arena-melding/momenten.mjs";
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
test("tweede stemherinnering 2 uur ervoor, alleen als er nog duels open staan",()=>{
  const l=momenten(ctx("2026-12-26T09:02:00Z",{stemmen:[[J,"b",true],[W,"a",false]]}));
  assert.equal(soort(l,"stem").length,0); assert.equal(soort(l,"stem",W).length,0);
  const r=soort(l,"stem",R); assert.equal(r.length,1); assert.equal(r[0].sleutel,"stem2:17:"+R); assert.equal(r[0].titel,"Je hebt nog niet gestemd"); assert.match(r[0].tekst,/^Over 2 uur gaat de stembus dicht, om 12:00/);
  assert.equal(soort(momenten(ctx("2026-12-26T09:20:00Z",{stemmen:[]})),"stem",R)[0].tekst.slice(0,16),"Over 100 minuten");
  /* Tussen 3 en 2 uur ervoor alleen de eerste, daarna alleen de tweede: nooit allebei in één ronde van de klok. */
  assert.deepEqual(soort(momenten(ctx("2026-12-26T08:30:00Z")),"stem",R).map(b=>b.sleutel),["stem:17:"+R]);
  assert.deepEqual(soort(momenten(ctx("2026-12-26T10:50:00Z")),"stem",R).map(b=>b.sleutel),["stem2:17:"+R]);
  assert.equal(soort(momenten(ctx("2026-12-26T11:01:00Z")),"stem",R).length,0);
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
test("wie na vier minuten nog voorstaat, haalt in",()=>{
  const fx=[F(1,10,13,"2026-12-26T12:30:00Z",{started:true}),F(2,11,12,"2026-12-26T12:30:00Z",{started:true})]; let voor={}, min=10;
  const meet=(a,b,na=5)=>{ min+=na; const c=ctx(`2026-12-26T13:${min}:00Z`,spel(fx,{1:[a],2:[b],3:[1],4:[1]},{voor})); const l=momenten(c).filter(x=>x.sleutel.startsWith("inhaal")); voor=c.g.voor; return l; };
  assert.equal(meet(5,1).length,0); assert.equal(meet(5,9).length,0); assert.equal(meet(5,9,1).length,0,"na één minuut telt het nog niet"); const l=meet(5,9);
  assert.deepEqual(l.map(b=>[b.e,b.titel,b.tekst]),[[R,"Je haalt Justin in!","15 tegen 11. Jij hebt nog 2 spelers, Justin nog 2."],[J,"Roy haalt je in","11 tegen 15. Jij hebt nog 2 spelers, Roy nog 2."]]);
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
  assert.deepEqual(kort({picks:[{element:5,multiplier:3,is_captain:true}],entry_history:{event_transfers_cost:8}}),{p:[[5,3,1,0]],straf:8,chip:null});
  assert.equal(bezigeRonde([ronde()],T("2026-12-26T10:59:00Z")),null); assert.equal(bezigeRonde([ronde()],T("2026-12-26T11:01:00Z")).gw,17);
});

/* ── Zeven meldingen erbij ── */
const elf=(cap,x=[],o={})=>({straf:0,...o,p:[90,...x,cap].concat(Array(15).fill(0).map((_,i)=>60+i)).slice(0,15).map((id,i)=>[id,i>10?0:id===cap?2:1,id===cap?1:0,0])});
/* Alleen de spelers uit nr hebben een eigen club; de rest speelde al bij club 20. */
const groot=(fx,pt,picks,o={})=>({live:{fixtures:[F(9,20,21,"2026-12-26T12:30:00Z",{started:true,finished:true}),...fx],elementen:new Map([90,...Array(15).fill(0).map((_,i)=>60+i)].map(id=>[id,{total_points:2,minutes:90}]).concat(Object.entries(pt).map(([id,x])=>[+id,{total_points:x[0],minutes:x[1]??90,...x[2]}])))},
  g:{gw:17,voor:{},clubs:{},spelers:{...Object.fromEntries([90,...Array(15).fill(0).map((_,i)=>60+i)].map(id=>[id,{n:"X"+id,t:20,p:id===90?"GKP":id<64?"DEF":"MID"}])),1:{n:"Haaland",t:10,p:"FWD"},2:{n:"Palmer",t:11,p:"MID"},3:{n:"Saka",t:12,p:"MID"}},picks,...o}});
test("spannend slot: precies één speler kan het nog beslissen",()=>{
  const fx=(s={})=>[F(1,10,13,"2026-12-27T14:00:00Z",{started:true,finished:true}),F(2,12,14,"2026-12-27T19:00:00Z",s)], nu="2026-12-27T18:40:00Z";
  const picks={[J]:elf(1),[R]:elf(1,[3])}, l=(pt,s,p=picks)=>momenten(ctx(nu,groot(fx(s),pt,p))).filter(b=>b.soort==="slot");
  /* Roy heeft Saka waar Justin X69 (2 punten) heeft: Roy staat 2 achter en heeft er 3 nodig. */
  const a=l({1:[5],3:[0,0]}); assert.equal(a.length,2);
  assert.equal(soort(a,"slot",R)[0].tekst,"Met 3 punten van Saka win je van Justin. Het staat 28 tegen 30."); assert.equal(soort(a,"slot")[0].titel,"Alleen Saka kan je nog inhalen");
  assert.equal(soort(a,"slot")[0].tekst,"Roy wint met 3 punten van Saka. Het staat 30 tegen 28.");
  assert.match(soort(l({1:[5],3:[1,40]},{started:true}),"slot",R)[0].tekst,/^Met 2 punten erbij van Saka/);
  assert.equal(l({1:[5],3:[3,60]},{started:true}).length,0,"wie al voorstaat heeft niets meer nodig");
  /* X60 speelde niet. De bank valt in en telt al mee, dus de stand blijft gelijk aan die in de app. */
  assert.equal(soort(l({1:[5],3:[0,0],60:[0,0]}),"slot",R)[0].tekst,"Met 3 punten van Saka win je van Justin. Het staat 28 tegen 30.");
  const later=groot(fx(),{1:[5],3:[0,0],60:[0,0],69:[0,0]},picks); later.g.spelers[69]={n:"Invaller",t:14,p:"DEF"};
  assert.equal(momenten(ctx(nu,later)).filter(b=>b.soort==="slot").length,0,"de invaller moet zelf nog spelen");
  assert.equal(l({1:[5],3:[5]},{started:true,finished:true}).length,0);
  assert.equal(l({1:[5],3:[0,0]},{},{[J]:elf(1,[3]),[R]:elf(1,[3])}).length,0,"allebei Saka maakt geen verschil");
});
test("doelpunt en assist: één keer, met je duel erbij, en nooit van gisteren",()=>{
  const fx=[F(1,10,13,"2026-12-26T15:00:00Z",{started:true}),F(2,11,12,"2026-12-26T15:00:00Z",{started:true})], o=()=>spel(fx,{1:[12,60,{}],2:[2],3:[8],4:[2]});
  const c=o(); c.live.elementen.get(1).goals_scored=2; c.live.elementen.get(3).assists=1; c.live.elementen.get(4).goals_scored=1;
  const l=soort(momenten(ctx("2026-12-26T16:00:00Z",c)),"goal");
  assert.deepEqual(kies(l,new Set(l.map(b=>b.sleutel))).map(b=>b.titel),["Haaland scoort de 2e!","Assist van Saka","Rice scoort!"]);
  assert.equal(l[0].tekst,"Je aanvoerder! Roy heeft hem niet. Jij staat voor, 32 tegen 8."); assert.match(l[2].tekst,/^Roy heeft hem ook\./); assert.match(l[3].tekst,/^Maar hij zit bij jou op de bank/);
  assert.equal(soort(momenten(ctx("2026-12-27T08:05:00Z",c)),"goal").length,0);
  assert.ok(!wil([],"goal")&&wil(["goalaan"],"goal")&&wil([],"slot")&&!wil(["slot"],"slot"));
});
test("de aanvoerder van je tegenstander, alleen als die een andere koos",()=>{
  const af=[F(1,10,13,"2026-12-26T12:30:00Z",{started:true,finished:true}),F(2,11,12,"2026-12-27T15:00:00Z")], c=spel(af,{1:[13],2:[0,0],3:[0,0],4:[0,0]}), l=momenten(ctx("2026-12-26T16:00:00Z",c));
  assert.deepEqual([soort(l,"rivaal",R)[0].titel,soort(l,"rivaal",R)[0].tekst],["Haaland: 26 punten voor Justin","De aanvoerder van Justin is klaar. Jij staat achter, -4 tegen 26."]); assert.equal(soort(l,"rivaal").length,0);
  const z=spel(af,{1:[13],2:[0],3:[0],4:[0]}); z.g.picks[R].p[0]=[1,2,1,0]; assert.equal(momenten(ctx("2026-12-26T16:00:00Z",z)).filter(b=>b.soort==="rivaal").length,0);
});
test("dagstand: na een volle speeldag, niet zodra de volgende begint en niet op de laatste dag",()=>{
  const p={[J]:elf(1),[R]:elf(2),[W]:elf(1),[M]:elf(3)}, pt={1:[10],2:[4],3:[1]}, l=(s,nu="2026-12-27T08:05:00Z",t={})=>momenten(ctx(nu,groot([F(1,10,11,"2026-12-26T20:00:00Z",{started:true,finished:true}),F(2,12,14,"2026-12-27T14:00:00Z",s)],pt,p))).filter(b=>b.soort==="dag");
  const a=l({}); assert.equal(soort(a,"dag")[0].titel,"Na zaterdag sta je bovenaan!"); assert.equal(soort(a,"dag")[0].tekst,"Samen met Wessel, met 40 punten."); assert.equal(soort(a,"dag",R)[0].titel,"Na zaterdag sta je 3e"); assert.equal(soort(a,"dag",R)[0].tekst,"28 punten in GW17, 12 achter Justin en Wessel.");
  assert.equal(l({started:true}).length,0); assert.equal(l({started:true,finished:true}).length,0);
});
test("joker op jou komt in plaats van de algemene jokermelding",()=>{
  const l=soort(momenten(ctx("2026-12-26T11:03:00Z",{stemmen:[[W,"a",true,J],[M,"a",true,J],[R,"b",true,"g"]]})),"jokerop"); assert.equal(l[0].titel,"2 jokers op jou!"); assert.equal(l[0].tekst,"Wessel en Max rekenen op jou tegen Roy.");
  const x=momenten(ctx("2026-12-26T11:03:00Z",{stemmen:[[W,"a",true,J]]})).filter(b=>b.e===J); assert.equal(kies(x,new Set(x.map(b=>b.sleutel))).length,1); assert.match(x[0].tekst,/Win je van Roy, dan krijgt Wessel/);
  assert.equal(momenten(ctx("2026-12-26T10:30:00Z",{stemmen:[[W,"a",true]]})).filter(b=>b.soort==="jokerop").length,0);
});
test("blessures en prijzen: alleen wat veranderde, en de eerste keer niets",()=>{
  const el=(id,o)=>({id,web_name:{1:"Haaland",2:"Palmer",3:"Saka",4:"Rice"}[id],status:"a",chance_of_playing_next_round:null,now_cost:100,news:"",...o}), bron=(...l)=>new Map(l.map(p=>[p.id,meet(p)]));
  const c=(b,nieuws)=>{ const s=spel([],{}); s.live=null; s.g.nieuws=nieuws; return ctx("2026-12-28T10:00:00Z",{...s,bron:b,rondes:[ronde(),{...ronde(),gw:18,deadline:"2026-12-29T17:30:00Z"}]}); };
  const een=c(bron(el(1),el(3),el(4,{status:"i",chance_of_playing_next_round:0}))); assert.equal(momenten(een).length,0);
  const twee=c(bron(el(1,{status:"d",chance_of_playing_next_round:75,news:"Knee injury - 75% chance of playing"}),el(3,{now_cost:101}),el(4,{now_cost:99})),een.g.nieuws), l=momenten(twee);
  assert.deepEqual(soort(l,"nieuws").map(b=>[b.titel,b.tekst]),[["Haaland is een twijfelgeval","75% kans om te spelen. Blessure: knie. GW18 sluit dinsdag om 18:30."],["Rice is weer fit","Er is geen twijfel meer over meedoen. GW18 sluit dinsdag om 18:30."]]);
  assert.equal(soort(l,"prijs")[0].tekst,"Saka omhoog naar £10,1m, Rice omlaag naar £9,9m."); assert.equal(soort(l,"prijs",R)[0].titel,"Saka is duurder geworden"); assert.equal(momenten(c(twee.bron,twee.g.nieuws)).length,0);
  assert.equal(uitleg({status:"s",news:"Suspended until 30 Dec"}),"Geschorst tot 30 december."); assert.equal(uitleg({status:"i",news:"Achilles injury - Expected back 10 Jan"}),"Blessure: achillespees. Terug verwacht op 10 januari."); assert.equal(uitleg({status:"i",news:"Unspecified injury - Unknown return date"}),"");
});
test("elke schakelaar in de app hoort bij een melding, en andersom",()=>{
  const app=readFileSync(new URL("../scripts/next_app.mjs",import.meta.url),"utf8"), srv=["momenten","tijdlijn"].map(n=>readFileSync(new URL(`../supabase/functions/arena-melding/${n}.mjs`,import.meta.url),"utf8")).join("\n");
  const blok=app.slice(app.indexOf("const MELDINGEN="),app.indexOf("const inlog=")), hier=[...blok.matchAll(/\["([a-z]+)","[A-Z]/g)].map(m=>m[1]).sort(), daar=[...new Set([...srv.matchAll(/soort:"([a-z]+)"/g)].map(m=>APART.includes(m[1])?m[1]+"aan":m[1]))].sort();
  assert.deepEqual(hier,daar); assert.equal(hier.length,18);
});

test("een wedstrijd is klaar zodra de bonus erin zit, maar pas dicht als FPL hem afsluit",async()=>{
  const {gespeeld}=await import("../supabase/functions/arena-melding/spel.mjs"), b=l=>[{identifier:"bonus",h:l,a:[]}], uit=f=>(({finished,dicht})=>[finished,dicht])(gespeeld(f));
  assert.deepEqual(uit({finished:false,finished_provisional:true,stats:b([{element:1,value:3}])}),[true,false]);
  assert.deepEqual(uit({finished:false,finished_provisional:true,stats:b([])}),[false,false]);
  assert.deepEqual(uit({finished:false,finished_provisional:false,stats:b([{element:1,value:3}])}),[false,false]);
  assert.deepEqual(uit({finished:true,finished_provisional:true,stats:[]}),[true,true]);
});
test("clean sheet: na afloop voor keeper en verdediger in de basis, en meteen als hij alsnog weg is",()=>{
  const s=spel([F(1,12,13,"2026-12-26T15:00:00Z",{started:true})],{3:[6],4:[6],1:[0,0],2:[0,0]}); s.g.spelers[3].p="DEF"; s.g.spelers[4].p="GKP"; s.g.spelers[1].p="FWD"; s.g.spelers[2].p="MID";
  const zet=v=>s.live.elementen.forEach((x,id)=>{ x.clean_sheets=v&&id>2?1:0; });
  zet(1); assert.equal(soort(momenten(ctx("2026-12-26T16:10:00Z",s)),"nul").length,0,"nog bezig");
  zet(0); const weg=soort(momenten(ctx("2026-12-26T16:20:00Z",s)),"nul"); assert.deepEqual(weg.map(b=>[b.sleutel,b.titel]),[["nulweg:17:12:"+J,"Clean sheet weg voor Saka"]]); assert.match(weg[0].tekst,/^Arsenal kreeg toch een goal tegen/);
  zet(1); s.g.nulweg={}; s.live.fixtures[0].finished_provisional=true;
  const l=momenten(ctx("2026-12-26T16:55:00Z",s)); assert.equal(soort(l,"nul")[0].titel,"Clean sheet voor Saka!","Rice zit op de bank"); assert.equal(soort(l,"nul",R)[0].titel,"Clean sheet voor Saka!");
});
test("elke melding brengt je naar een plek die de app kent",async()=>{
  const {readFileSync}=await import("node:fs"), {isPlek}=await import("../scripts/next_toestel.mjs"), {leesAdres}=await import("../scripts/next_app.mjs"), bron=f=>readFileSync(new URL("../"+f,import.meta.url),"utf8");
  const app=bron("scripts/next_app.mjs"), code=bron("supabase/functions/arena-melding/momenten.mjs")+bron("supabase/functions/arena-melding/tijdlijn.mjs");
  const doelen=new Set([...code.matchAll(/&doel=([a-z]+)\|/g)].map(m=>m[1])); assert.deepEqual([...doelen].sort(),["duel","man","moment","ruil","speler"]);
  for(const d of doelen) assert.match(app,new RegExp(`\\n    ${d}:`),d);
  for(const [,n] of code.matchAll(/["`]((?:week|arena|live|analyse)\/[a-z]+)["`&]/g)){ const {blad,sub}=leesAdres("#awblad="+n); assert.equal(`${blad}/${sub}`,n); }
  const fx=[F(1,10,13,"2026-12-26T12:30:00Z"),F(2,11,12,"2026-12-26T15:00:00Z")], l=momenten(ctx("2026-12-26T12:12:00Z",spel(fx,{})));
  for(const b of l) assert.ok(isPlek(b.naar),b.naar); assert.match(soort(l,"duel")[0].naar,/^live\/nu&doel=duel\|\d+,\d+\|17$/); assert.match(soort(l,"kapitein")[0].naar,/^live\/nu&doel=speler\|\d+\|17$/);
});
test("na GW19 komt er een melding bij voor de Wrapped van de eerste helft",()=>{
  const l=gw=>momenten({...ctx("2026-12-29T10:00:00Z"),ronde:null,week:{gw,per:{[J]:{gewonnen:[],pijnlijk:[],records:[]}}},rondes:[{...ronde(),gw}]}).filter(b=>b.naar==="helft");
  assert.equal(l(17).length,0); assert.deepEqual(l(19).map(b=>[b.soort,b.sleutel]),[["prijzen","helft:"+J]]);
});
