import test from "node:test"; import assert from "node:assert/strict"; import {readFileSync} from "node:fs";
import {wissel,speelstaat} from "../supabase/functions/arena-live/wissels.mjs";
import {metWissels,stand,ploegen,maakFeed} from "../supabase/functions/arena-live/feed.mjs";
import {reken} from "../scripts/next_teams.mjs";

/* 3-4-3. Bank: keeper 12, verdediger 13, middenvelder 14, aanvaller 15. Aanvoerder 9, vice 5. */
const P=["GKP","DEF","DEF","DEF","MID","MID","MID","MID","FWD","FWD","FWD","GKP","DEF","MID","FWD"];
const team=(x=2,bank=0)=>P.map((_,i)=>[i+1,i+1===9?x:i>10?bank:1,i+1===9?1:0,i+1===5?1:0]);
const doe=(weg=[],nog=[],t=team(),pos=P)=>wissel(t,id=>({p:pos[id-1],weg:weg.includes(id),speelde:!weg.includes(id)&&!nog.includes(id)}));

test("iedereen speelde: er verandert niets",()=>{ const r=doe(); assert.deepEqual(r.p,team()); assert.deepEqual(r.w,[]); assert.equal(r.open,false); });
test("de eerste bankspeler die past valt in, en neemt de plek over",()=>{
  const r=doe([6]); assert.deepEqual(r.w,[[6,13]]); assert.deepEqual(r.p[5],[13,1,0,0]); assert.deepEqual(r.p[12],[6,0,0,0]); assert.equal(r.open,false);
});
test("een keeper wisselt alleen met een keeper",()=>{ assert.deepEqual(doe([1]).w,[[1,12]]); assert.deepEqual(doe([1,12]).w,[]); assert.deepEqual(doe([12]).w,[]); });
test("altijd minstens drie verdedigers: de middenvelder wordt overgeslagen",()=>{
  assert.deepEqual(doe([2,13]).w,[],"geen verdediger over, dus geen wissel");
  const anders=[...P]; anders[12]="MID"; anders[13]="DEF"; assert.deepEqual(doe([2],[],team(),anders).w,[[2,14]]);
  assert.deepEqual(doe([2,6],[],team(),anders).w,[[6,13],[2,14]]);
});
test("bankspeler die nog moet spelen houdt de plek vast; wie niet speelde wordt overgeslagen",()=>{
  const r=doe([6],[13]); assert.deepEqual(r.w,[[6,13]]); assert.equal(r.open,true); assert.deepEqual(doe([6,13]).w,[[6,14]]);
});
test("de band gaat naar de vice, ook bij Triple Captain, en de invaller telt enkel",()=>{
  const r=doe([9]); assert.equal(r.p.find(q=>q[0]===5)[1],2); assert.equal(r.p.find(q=>q[0]===9)[1],0); assert.deepEqual(r.w,[[9,13]]); assert.equal(r.p.find(q=>q[0]===13)[1],1);
  assert.equal(doe([9],[],team(3)).p.find(q=>q[0]===5)[1],3);
  const geen=doe([9,5]); assert.ok(geen.p.every(q=>q[1]<2)); assert.equal(doe([9],[5]).open,true);
});
test("bij Bench Boost geen wissels, wel de band; twee keer rekenen verandert niets",()=>{
  const r=doe([6,9],[],team(2,1)); assert.deepEqual(r.w,[]); assert.equal(r.p.find(q=>q[0]===5)[1],2); assert.equal(r.p.reduce((n,q)=>n+q[1],0),16);
  const een=doe([6,9]); assert.deepEqual(doe([6,9],[],een.p).p,een.p);
});
test("weg is pas weg als alles gespeeld is, en een kaart telt als gespeeld",()=>{
  const af={finished:false,finished_provisional:true}, nog={finished:false,finished_provisional:false};
  assert.equal(speelstaat({minutes:0},[af]).weg,true); assert.equal(speelstaat({minutes:0},[af,nog]).weg,false); assert.equal(speelstaat({minutes:0},[]).weg,true,"geen wedstrijd deze week");
  assert.equal(speelstaat({minutes:0,yellow_cards:1},[af]).weg,false); assert.equal(speelstaat(undefined,[af]).weg,false);
});

/* Van FPL-gegevens tot scherm: stand op de Live-pagina en op het duel moeten gelijk zijn. */
const bs={teams:[{id:1,short_name:"ARS"},{id:2,short_name:"CHE"}],elements:P.map((p,i)=>({id:i+1,web_name:"S"+(i+1),team:1,element_type:["GKP","DEF","MID","FWD"].indexOf(p)+1})),events:[{id:17,is_current:true}]};
const fx=[{id:1,team_h:1,team_a:2,started:true,finished:false,finished_provisional:true,kickoff_time:"2026-12-26T15:00:00Z",stats:[]}];
const live=P.map((_,i)=>({id:i+1,stats:{total_points:[6,9].includes(i+1)?0:i+1,minutes:[6,9].includes(i+1)?0:90,yellow_cards:0,red_cards:0},explain:[]}));
const ruw={entry:"1",active_chip:null,entry_history:{event:17,event_transfers_cost:4},automatic_subs:[],picks:team().map(([element,multiplier,c,v],i)=>({element,multiplier,position:i+1,is_captain:!!c,is_vice_captain:!!v}))};
test("Live-stand en duel geven dezelfde score, met wissels en band",()=>{
  const [t]=metWissels([ruw],live,fx,bs), [rij]=stand([t],live.map(p=>({...p,stats:{...p.stats,team:1}})),fx), x=ploegen([t],live,fx,bs);
  /* 1+2+3+4 + 5 dubbel + 7+8 + 10+11 + invallers 13 en 14, min 4. */
  assert.equal(rij.punten,1+2+3+4+10+7+8+10+11+13+14-4); assert.deepEqual(x.ploegen[0].w,[[6,13],[9,14]]);
  const s=reken(x.ploegen[0],x,Object.fromEntries(P.map((_,i)=>[i+1,1]))); assert.equal(s.nu,rij.punten);
  assert.equal(s.verwacht,12-4,"de verwachting van vooraf blijft die van het oude team");
  assert.deepEqual([s.lijst.find(p=>p.band).id,s.cap.id],[5,9]); assert.ok(s.lijst.find(p=>p.id===13).erin&&s.lijst.find(p=>p.id===6).eruit&&s.lijst.find(p=>p.id===6).bank);
  assert.equal(ruw.picks[5].element,6,"het origineel blijft heel, want dat wordt bewaard");
});
test("heeft FPL zelf gewisseld, dan geldt dat",()=>{
  const f={...ruw,automatic_subs:[{element_out:6,element_in:14}]}; assert.equal(metWissels([f],live,fx,bs)[0],f); assert.deepEqual(ploegen([f],live,fx,bs).ploegen[0].w,[[6,14]]);
});
test("de feed wisselt tijdens de ronde, en niet voor de eerste aftrap",async()=>{
  const feed=s=>maakFeed(async p=>p==="bootstrap-static/"?bs:p.startsWith("fixtures/")?[{...fx[0],started:s,finished_provisional:s}]:p.startsWith("leagues")?{standings:{results:[{entry:1}]}}:p.startsWith("entry/")?ruw:{elements:live})();
  assert.equal((await feed(true)).ploegen[0].w.length,2); assert.deepEqual((await feed(false)).ploegen[0].w,[]);
});
test("app en meldingen gebruiken dezelfde regels",()=>{
  const lees=f=>readFileSync(new URL(`../supabase/functions/${f}/wissels.mjs`,import.meta.url),"utf8"); assert.equal(lees("arena-live"),lees("arena-melding"));
});
