import test from "node:test";
import assert from "node:assert/strict";
import {stand,maakFeed,voorlopigeBonus,ploegen} from "../supabase/functions/arena-live/feed.mjs";
import {kaart} from "../scripts/arena_live.mjs";

const spelers=Array.from({length:15},(_,id)=>({id,stats:{total_points:id===0?8:id===1?-2:id===14?12:0,team:id+1}}));
const team={entry:"1",entry_history:{event:16,event_transfers_cost:4},
  picks:spelers.map(({id})=>({element:id,multiplier:id===0?3:id<11?1:0}))};
const wedstrijden=[{started:true,team_h:1,team_a:2},{started:false,team_h:3,team_a:4}];

test("Triple Captain, hit, negatieve punten, bank en dubbel programma",()=>{
  const [m]=stand([team],spelers,[...wedstrijden,{started:false,team_h:1,team_a:12}]);
  assert.deepEqual(m,{entry:"1",punten:18,speelt:2,teGaan:3,hits:4});
  const boost=structuredClone(team);
  boost.picks[0].multiplier=2;
  for(const p of boost.picks.slice(11))p.multiplier=1;
  assert.equal(stand([boost],spelers,wedstrijden)[0].punten,22);
});

test("Geen gedeeltelijke score bij een ontbrekende bron",()=>{
  assert.throws(()=>stand([team],spelers.slice(1),wedstrijden));
  assert.throws(()=>stand([{...team,entry_history:{}}],spelers,wedstrijden));
});

test("Twee kijkers delen een feed en krijgen na een minuut nieuwe scores",async()=>{
  let nu=0,live=0,picks=0;
  const feed=maakFeed(async pad=>{
    if(pad==="bootstrap-static/")return {events:[{id:16,is_current:true}],teams:[{id:1,short_name:"ARS"}],elements:spelers.map(x=>({id:x.id,team:x.stats.team,web_name:"S"+x.id,element_type:3}))};
    if(pad.startsWith("fixtures/"))return wedstrijden;
    if(pad.startsWith("leagues-classic/"))return {standings:{results:[{entry:1}]}};
    if(pad.startsWith("entry/")){picks++;return team;}
    if(pad==="event/16/live/"){live++;return {elements:spelers};}
    throw Error(pad);
  },()=>nu);
  const [x,y]=await Promise.all([feed(),feed()]);
  assert.equal(x,y);
  assert.equal(live,1);
  nu=60000;
  await feed();
  assert.equal(live,2);
  assert.equal(picks,1);
});

test("Geen duels uit een andere GW en geen live label bij verouderde gegevens",()=>{
  const x={gw:16,actief:true,tijd:"2026-12-19T13:00:00Z",rijen:stand([team,{...team,entry:"2"}],spelers,wedstrijden)};
  const html=kaart(x,{volgende:{gw:17,paren:[{a:"1",b:"2"}]}},()=>"",String,"1",true);
  assert.doesNotMatch(html,/al-duels|>Live</);
  assert.match(html,/Verouderd/);
});

test("Live heeft een zichtbare weekstand en een lege staat voor de aftrap",()=>{
  const x={gw:16,actief:true,tijd:"2026-12-19T13:00:00Z",rijen:stand([team,{...team,entry:"2"}],spelers,wedstrijden)};
  const html=kaart(x,{volgende:{gw:16,paren:[{a:"1",b:"2"}]}},()=>"",String,"1");
  assert.match(html,/al-duels/);
  assert.match(html,/<details open>/);
  assert.match(kaart({...x,actief:false,rijen:[],start:x.tijd}),/Eerste aftrap/);
  assert.match(kaart(null,null,null,null,null,true),/tijdelijk niet beschikbaar/);
});

test("Kies ander duel en behoud de persoonlijke aanduiding in de stand",()=>{
  const x={gw:16,actief:true,tijd:"2026-12-19T13:00:00Z",rijen:stand(["1","2","3","4"].map(entry=>({...team,entry})),spelers,wedstrijden)};
  const arena={volgende:{gw:16,paren:[{a:"1",b:"2"},{a:"3",b:"4"}]}};
  const render=k=>kaart(x,arena,()=>"",String,"2",false,k);
  assert.match(render(),/img\/vs\/1-r/);
  assert.match(render("3"),/img\/vs\/3-r/);
  assert.match(render("3"),/aria-pressed="true" data-duel="3"/);
  assert.match(render("3"),/al-ik/);
});

test("Voorlopige bonus: gelijken delen de plek, en niets meer zodra de echte bonus er is",()=>{
  const f=(h,a,bonus=[])=>({started:true,stats:[{identifier:"bps",h,a},{identifier:"bonus",h:bonus,a:[]}]}), x=(element,value)=>({element,value});
  assert.deepEqual(voorlopigeBonus(f([x(1,30),x(2,20)],[x(3,25),x(4,10)])),{1:3,3:2,2:1});
  assert.deepEqual(voorlopigeBonus(f([x(1,30),x(2,30)],[x(3,25)])),{1:3,2:3,3:1});
  assert.deepEqual(voorlopigeBonus(f([x(1,30)],[],[x(1,3)])),{});
  assert.deepEqual(voorlopigeBonus({started:false,stats:[]}),{});
});

test("Teamsheets: volgorde, band, chip en de opbouw van de punten",()=>{
  const bs={teams:[{id:1,short_name:"ARS"},{id:2,short_name:"CHE"}],elements:[{id:7,web_name:"Saka",team:1,element_type:3},{id:8,web_name:"Palmer",team:2,element_type:3}]};
  const t=[{entry:"1",active_chip:"3xc",entry_history:{event_transfers_cost:4},picks:[{element:8,position:2,multiplier:0},{element:7,position:1,multiplier:3,is_captain:true}]}];
  const live=[{id:7,stats:{total_points:7,minutes:90},explain:[{fixture:5,stats:[{identifier:"minutes",value:90,points:2},{identifier:"goals_scored",value:1,points:5},{identifier:"saves",value:0,points:0}]}]}];
  const x=ploegen(t,live,[{id:5,team_h:1,team_a:2,started:true,finished_provisional:true,team_h_score:1,team_a_score:0,minutes:90,stats:[]}],bs);
  assert.deepEqual(x.ploegen,[{e:"1",chip:"3xc",straf:4,w:[],p:[[7,3,1,0],[8,0,0,0]]}]);
  assert.deepEqual(x.spelers[7],{n:"Saka",t:"ARS",p:"MID",pt:7,min:90,op:[[5,[["minutes",90,2],["goals_scored",1,5]]]],vb:[]});
  assert.equal(x.spelers[8].pt,0); assert.equal(x.wedstrijden[0].st,2);
});

test("Een eerdere gameweek mag, een toekomstige niet; zonder selecties blijft het programma staan",async()=>{
  const feed=maakFeed(async pad=>{
    if(pad==="bootstrap-static/")return {events:[{id:17,is_current:true}],teams:[],elements:spelers.map(x=>({id:x.id,team:1,web_name:"S",element_type:3}))};
    if(pad.startsWith("fixtures/"))return [{id:1,started:pad.endsWith("16"),finished:pad.endsWith("16"),team_h:1,team_a:2,stats:[]}];
    if(pad.startsWith("leagues-classic/"))return {standings:{results:[{entry:1}]}};
    if(pad==="entry/1/event/16/picks/")return team;
    if(pad==="event/16/live/")return {elements:spelers.map(x=>({...x,explain:[]}))};
    throw Error(pad);
  });
  assert.equal((await feed(16)).ploegen.length,1);
  const nu=await feed(); assert.deepEqual([nu.gw,nu.ploegen.length,nu.wedstrijden.length,nu.rijen.length],[17,0,1,0]);
  await assert.rejects(feed(18),e=>e.status===400); await assert.rejects(feed(NaN),e=>e.status===400);
});

test("Ook van spelers die niemand heeft de punten, en de opbouw als ze iets deden",()=>{
  const bs={teams:[{id:1,short_name:"ARS"}],elements:[7,8,9,10].map(id=>({id,web_name:"S"+id,team:1,element_type:3}))}, s=(id,x)=>({id,stats:{total_points:0,minutes:0,...x},explain:[]});
  const x=ploegen([{entry:"1",entry_history:{event_transfers_cost:0},picks:[{element:7,position:1,multiplier:1}]}],[s(7,{total_points:2,minutes:90}),s(8,{total_points:6,minutes:70,goals_scored:1}),s(9,{total_points:1,minutes:20}),s(10)],[],bs);
  assert.deepEqual(x.pt,{7:2,8:6,9:1}); assert.deepEqual([Object.keys(x.spelers),Object.keys(x.los)],[["7"],["8"]]);
});
