import test from "node:test";
import assert from "node:assert/strict";
import {stand,maakFeed} from "../supabase/functions/arena-live/feed.mjs";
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
    if(pad==="bootstrap-static/")return {events:[{id:16,is_current:true}],elements:spelers.map(x=>({id:x.id,team:x.stats.team}))};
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
