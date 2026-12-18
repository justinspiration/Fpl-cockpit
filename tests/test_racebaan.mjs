import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import html from './sjabloon.mjs';

// Rekenwerk van de racebaan (spec §16.2): Puntenrace en Vorm.
const js=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n');
const namen=['rbGetal','rbVerschil','rbRace','rbVorm','rbSchaal','rbPad','rbLabels','rbSamen','rbRaceZin','rbVormZin'];
const code=namen.map(naam=>{
  const start=js.indexOf('function '+naam+'(');
  assert.notEqual(start,-1,naam+' niet gevonden in de template');
  const regel=js.slice(start,js.indexOf('\n',start)).trimEnd();
  return regel.endsWith('}')?regel:js.slice(start,js.indexOf('\n}',start)+2);
}).join('\n');
const c=vm.createContext({}); vm.runInContext(code,c);
const gewoon=x=>JSON.parse(JSON.stringify(x));
const week=(p,extra={})=>({managers:Object.entries(p).map(([entry,v])=>({entry:+entry,team:'T'+entry,punten:Array.isArray(v)?v[0]:v,straf:Array.isArray(v)?v[1]:0})),...extra});
const G={}; for(let g=1;g<=7;g++) G[g]=week({1:50,2:g===7?[60,4]:40,3:50});

test('verschil met het rondje: richting en getal, gelijk aan wat er staat',()=>{
  assert.deepEqual(gewoon(c.rbVerschil(-56,-76)),{op:true,tekst:'20'});
  assert.deepEqual(gewoon(c.rbVerschil(-173,-114)),{op:false,tekst:'59'});
  assert.deepEqual(gewoon(c.rbVerschil(57.04,59.16,1)),{op:false,tekst:'2,2'});
  assert.equal(c.rbVerschil(0,0),null);
  assert.equal(c.rbVerschil(-10,null),null);
  assert.equal(c.rbVerschil(51.84,51.8,1),null);
});
test('race: achterstand op de koploper, hits eraf, spook van 5 gameweeks eerder',()=>{
  const r=gewoon(c.rbRace(G,null));
  assert.deepEqual(r.rij.map(x=>[x.e,x.nu,x.vroeg,x.tot]),[['1',0,0,350],['3',0,0,350],['2',-54,-20,296]]);
  assert.equal(r.vroegGw,2);
  assert.deepEqual(r.per['2'][0],[1,-10]);
});
test('race: lopende gameweek telt als laatste punt; zonder 5 weken geschiedenis geen spook',()=>{
  const r=gewoon(c.rbRace(G,{g:8,tot:{1:360,2:390,3:350}}));
  assert.deepEqual(r.rij.map(x=>[x.e,x.nu]),[['2',0],['1',-30],['3',-40]]);
  assert.equal(r.vroegGw,3);
  const kort=gewoon(c.rbRace({1:G[1],2:G[2]},null));
  assert.equal(kort.vroegGw,null); assert.equal(kort.rij[0].vroeg,null);
});
test('race: een manager die later instapt heeft geen verzonnen spook',()=>{
  const K={...G}; for(const g of [6,7]) K[g]=week({1:50,2:40,3:50,9:80});
  const laat=gewoon(c.rbRace(K,null)).rij.find(x=>x.e==='9');
  assert.equal(laat.vroeg,null); assert.equal(laat.tot,160);
});
test('race: wie de league verliet telt niet mee en houdt de lopende week niet tegen',()=>{
  const r=gewoon(c.rbRace(G,{g:8,tot:{1:360,2:390}}));
  assert.deepEqual(r.rij.map(x=>[x.e,x.nu]),[['2',0],['1',-30]]);
});
test('race: een ontbrekende week kost geen punten; het officiële totaal telt',()=>{
  const K={...G,6:week({2:40,3:50})};
  const r=gewoon(c.rbRace(K,{g:7,tot:{1:350,2:296,3:350}})), een=r.rij.find(x=>x.e==='1');
  assert.deepEqual([een.nu,een.tot,een.vroeg],[0,350,null]);
  assert.deepEqual(r.per['1'],[[7,0]]);
});
test('vorm: gedeelde koppositie noemt iedereen',()=>{
  const naam=e=>({1:'Roy',2:'Max',3:'Aron'})[e], l=[{e:'1',nu:64.6667},{e:'2',nu:64.6667},{e:'3',nu:50}];
  assert.equal(c.rbVormZin(l,'3',naam),'Roy en Max zijn samen het best in vorm: gemiddeld 64,7 punten. Jij staat 3e met 50,0.');
  assert.equal(c.rbVormZin(l,'1',naam),'Jij en Max zijn samen het best in vorm: gemiddeld 64,7 punten.');
});
test('vorm: gemiddelde over de periode en de periode ervoor, voorlopige week telt niet',()=>{
  const V={}; for(let g=1;g<=6;g++) V[g]=week({1:g*10,2:[50,g===6?8:0]}); V[7]=week({1:99,2:99},{voorlopig:true});
  const r=gewoon(c.rbVorm(V,'3'));
  assert.deepEqual(r.gws,[4,5,6]);
  assert.deepEqual(r.rij.map(x=>[x.e,Math.round(x.nu*10)/10,x.vroeg,x.som]),[['1',50,20,150],['2',47.3,50,142]]);
  assert.equal(gewoon(c.rbVorm(V,'5')).rij[0].vroeg,null);
  assert.equal(gewoon(c.rbVorm(V,'alles')).gws.length,6);
  assert.equal(c.rbVorm({1:V[1]},'3'),null);
});
test('schaal: alles past, ronde stappen, gelijke waarden geven geen deling door nul',()=>{
  const s=c.rbSchaal([0,-39,-173],0);
  assert.equal(s.hi,0); assert.ok(s.lo<-173); assert.equal(s.pos(0),1); assert.ok(s.pos(-173)>0);
  assert.ok(s.stappen.length>=2&&s.stappen.length<=5); assert.ok([...s.stappen].every(v=>v%10===0&&v>=s.lo&&v<=0));
  for(const gelijk of [c.rbSchaal([0,0],0),c.rbSchaal([50,50])]) assert.ok(gelijk.pos(gelijk.hi)===1&&Number.isFinite(gelijk.pos(0)));
});
test('vloeiende lijn gaat door alle punten en schiet nergens voorbij',()=>{
  const p=c.rbPad([[0,10],[10,10],[20,50],[30,0]]);
  assert.match(p,/^M0,10C/);
  const n=p.match(/-?\d+(\.\d+)?/g).map(Number), ys=n.filter((_,i)=>i%2);
  assert.ok(Math.min(...ys)>=0&&Math.max(...ys)<=50);
  for(const eind of ['10,10','20,50','30,0']) assert.ok(p.includes(eind));
  assert.equal(c.rbPad([[1,2]]),'M1,2');
});
test('labels aan het lijneinde overlappen niet en blijven binnen beeld',()=>{
  for(const ys of [[50,52],[4,5],[118,119]]){ const [a,b]=c.rbLabels(ys,10,120,16); assert.ok(Math.abs(a-b)>=16&&Math.min(a,b)>=10&&Math.max(a,b)<=120); }
  assert.deepEqual(gewoon(c.rbLabels([20,90],10,120,16)),[20,90]);
});
test('getallen en zinnen',()=>{
  assert.equal(c.rbGetal(-111),'−111'); assert.equal(c.rbGetal(51.84,1),'51,8'); assert.equal(c.rbGetal(-0.01,1),'0,0');
  const naam=e=>({1:'Roy',2:'Max',3:'Aron'})[e];
  const r=[{e:'1',nu:0,vroeg:0},{e:'2',nu:-39,vroeg:-20},{e:'3',nu:-111,vroeg:-80}];
  assert.equal(c.rbRaceZin(r,'3',naam,10),'Roy leidt met 39 punten op Max. Jij staat 3e op 111 punten. Dat zijn er 31 meer dan na GW10.');
  assert.equal(c.rbRaceZin(r,null,naam,10),'Roy leidt met 39 punten op Max.');
  assert.equal(c.rbRaceZin(r,'1',naam,10),'Jij leidt met 39 punten op Max.');
  assert.equal(c.rbRaceZin([r[0],{e:'2',nu:0,vroeg:0},{e:'3',nu:-1,vroeg:-5}],'3',naam,10),'Roy en Max leiden samen. Jij staat 3e op 1 punt. Dat zijn er 4 minder dan na GW10.');
  assert.equal(c.rbVormZin([{e:'1',nu:57},{e:'3',nu:51.8}],'3',naam),'Roy is het best in vorm: gemiddeld 57,0 punten. Jij staat 2e met 51,8.');
  assert.equal(c.rbVormZin([{e:'1',nu:57},{e:'3',nu:51.8}],'1',naam),'Jij bent het best in vorm: gemiddeld 57,0 punten.');
});
