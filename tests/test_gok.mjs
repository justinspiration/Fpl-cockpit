import test from "node:test"; import assert from "node:assert/strict";
import {spelstand} from "../supabase/functions/arena-melding/spel.mjs";
import {vragen,gokMeldingen,kandidaten,dagpunten} from "../supabase/functions/arena-melding/gok.mjs";
import {gokStand,gokNu} from "../scripts/next_gok.mjs";
const T=s=>Date.parse(s), J="258669", R="718133", S={1:["Haaland",10,"FWD"],2:["Palmer",11,"MID"],3:["Saka",12,"MID"],4:["Doku",10,"MID"],5:["Foden",10,"MID"],6:["Raya",12,"GKP"],7:["Isak",13,"FWD"]};
const spelers=Object.fromEntries(Object.entries(S).map(([id,[n,t,p]])=>[id,{n,t,p}]));
const f=(id,h,a,k,x={})=>({id,team_h:h,team_a:a,kickoff_time:k,started:false,finished:false,finished_provisional:false,stats:[],...x}), AF={started:true,finished:true,finished_provisional:true};
const za="2027-01-02T12:30:00Z", zo="2027-01-03T14:00:00Z";
const ctx=(nu,fx,uitleg={})=>{ const c={nu:T(nu),leden:[J,R],ronde:{gw:19,deadline:"2027-01-01T18:30:00Z",duels:{}},g:{gw:19,spelers,kort:{10:"MCI",11:"CHE",12:"ARS",13:"NEW"},clubs:{},picks:{[J]:{straf:0,p:[[1,2,1,0],[4,1,0,0],[5,1,0,0],[6,1,0,0],[2,0,0,0]]},[R]:{straf:0,p:[[1,1,0,0],[3,2,1,0],[2,1,0,0],[7,1,0,0]]}}},
  live:{fixtures:fx,elementen:new Map(),uitleg:new Map(Object.entries(uitleg).map(([id,l])=>[+id,l.map(([fixture,points])=>({fixture,stats:[{points}]}))]))}}; return [c,spelstand(c)]; };
const dagen=(x={},y={})=>[f(1,10,11,za,x),f(2,12,13,za,x),f(3,11,10,zo,y)];

test("na de deadline staat de vraag van de eerste dag klaar, met spelers uit de opgestelde teams",()=>{
  const l=vragen(...ctx("2027-01-01T18:35:00Z",dagen()),[]); assert.equal(l.length,1); assert.deepEqual([l[0].dag,l[0].gw,l[0].dicht],["2027-01-02",19,"2027-01-02T12:30:00.000Z"]);
  assert.deepEqual(l[0].opties,[{id:1,n:"Haaland",c:"MCI"},{id:3,n:"Saka",c:"ARS"},{id:2,n:"Palmer",c:"CHE"},{id:4,n:"Doku",c:"MCI"}],"hooguit twee per club, geen keeper en geen bank");
});
test("de volgende vraag wacht tot de vorige dag klaar is, en komt niet meer na de aftrap",()=>{
  const q=vragen(...ctx("2027-01-01T18:35:00Z",dagen()),[])[0];
  assert.deepEqual(vragen(...ctx("2027-01-02T13:00:00Z",dagen({started:true})),[{...q,punten:null}]).map(x=>[x.dag,x.uitslag]),[["2027-01-02",null]]);
  const na=vragen(...ctx("2027-01-02T17:00:00Z",dagen(AF),{1:[[1,9]],3:[[2,9]],2:[[1,2]],4:[[1,1]]}),[q]); assert.deepEqual(na.map(x=>[x.dag,x.uitslag]),[["2027-01-02",[1,3]],["2027-01-03",null]]);
  assert.deepEqual(na[1].opties.map(o=>o.n),["Haaland","Palmer","Doku"],"alleen wie die dag speelt");
  assert.equal(vragen(...ctx("2027-01-02T17:01:00Z",dagen(AF),{1:[[1,9]],3:[[2,9]],2:[[1,2]],4:[[1,1]]}),na.map(x=>x.punten?{...x,punten:Object.fromEntries(Object.entries(x.punten).reverse())}:x)).length,0,"niets nieuws, dan niets bewaren");
  assert.equal(vragen(...ctx("2027-01-03T14:01:00Z",dagen(AF)),[q]).filter(x=>x.dag==="2027-01-03").length,0);
});
test("alleen de punten van die dag tellen, ook in een dubbele gameweek",()=>{ const [c]=ctx(za,dagen(),{1:[[1,4],[3,13]]}); assert.equal(dagpunten(c.live.uitleg,1,[{id:1}]),4); assert.equal(dagpunten(c.live.uitleg,9,[{id:1}]),0); });
test("een verschoven aftrap schuift mee tot het sluiten, een afgelaste dag geeft niemand een punt",()=>{
  const q=vragen(...ctx("2027-01-01T18:35:00Z",dagen()),[])[0], laat="2027-01-02T15:00:00Z", [n]=vragen(...ctx("2027-01-02T09:00:00Z",[f(1,10,11,laat),f(2,12,13,laat),f(3,11,10,zo)]),[q]); assert.equal(n.dicht,"2027-01-02T15:00:00.000Z");
  assert.deepEqual(vragen(...ctx("2027-01-02T13:00:00Z",[f(3,11,10,zo)]),[{...q,keuzes:[]}]).find(x=>x.dag==="2027-01-02").uitslag,[]);
});
test("te weinig spelers of een onbekend team: geen vraag",()=>{ const [c,h]=ctx(za,dagen()); assert.equal(kandidaten(c,h,[f(9,98,99,za)]),null); delete c.g.picks[R]; c.nu=T("2027-01-01T18:35:00Z"); assert.equal(vragen(c,h,[]).length,0); });
test("een seintje als je nog niet koos, en als je het goed had",()=>{
  const q={dag:"2027-01-02",gw:19,dicht:za,opties:[{id:1,n:"Haaland"},{id:2,n:"Palmer"},{id:3,n:"Saka"}],keuzes:[[J,1]]}, m=(nu,x={})=>gokMeldingen({nu:T(nu),leden:[J,R]},[{...q,...x}]);
  assert.deepEqual(m("2027-01-02T10:00:00Z").map(b=>[b.e,b.tekst]),[[R,"Haaland, Palmer of Saka. Kiezen kan tot 13:30."]]); assert.equal(m("2027-01-02T07:00:00Z").length,0); assert.equal(m("2027-01-02T13:00:00Z").length,0);
  assert.deepEqual(m("2027-01-02T18:00:00Z",{uitslag:[1],punten:{1:13}}).map(b=>[b.e,b.titel,b.tekst]),[[J,"Goed gegokt: Haaland!","13 punten, de meeste van de vier. Jij was de enige die het goed had."]]);
});
test("de stand: een punt per goede gok, gelijk staat op dezelfde plek, wie nooit koos staat er niet in",()=>{
  const g=[{dag:"2027-01-03",uitslag:null,keuzes:[["a",1]]},{dag:"2027-01-02",uitslag:[1,2],keuzes:[["a",1],["b",3],["c",2]]},{dag:"2027-01-01",uitslag:[],keuzes:[["a",1]]}];
  assert.deepEqual(gokStand(g).map(r=>[r.e,r.plek,r.punten,r.gokken]),[["a",1,1,1],["c",1,1,1],["b",3,0,1]]);
  assert.equal(gokNu([],0),null); assert.equal(gokNu(g.map(x=>({...x,dicht:x.dag+"T12:00:00Z"})),T("2027-01-03T09:00:00Z")).fase,"open");
  assert.equal(gokNu([{...g[1],dicht:za}],T("2027-01-02T20:00:00Z")).fase,"klaar"); assert.equal(gokNu([{...g[1],dicht:za}],T("2027-01-06T20:00:00Z")),null,"na drie dagen weg van Week");
});
