import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import html from './sjabloon.mjs';

// Pure hulpjes van de versus-poster (PR 6), los uit de template geladen.
const js = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n');
const code = ['mdVorigeGw','mdNaamTekens','mdPose'].map(naam=>{
  const start = js.indexOf('function '+naam+'(');
  assert.notEqual(start,-1,naam+' niet gevonden in de template');
  const regel = js.slice(start,js.indexOf('\n',start)).trimEnd();
  return regel.endsWith('}') ? regel : js.slice(start,js.indexOf('\n}',start)+2);
}).join('\n');
const c = vm.createContext({});
vm.runInContext(code,c);

test('vorige gameweek: laatste in het archief, punten min hits', ()=>{
  const A={gameweeks:{"14":{managers:[{entry:1,punten:50,straf:4}]},"15":{managers:[{entry:1,punten:60,straf:0},{entry:2,punten:40,straf:8}]}}};
  assert.deepEqual(JSON.parse(JSON.stringify(c.mdVorigeGw(A))), {gw:15, sc:{"1":60,"2":32}});
  assert.equal(c.mdVorigeGw({gameweeks:{}}), null);
  assert.equal(c.mdVorigeGw(undefined), null);
});
test('naamlengte voor de lettergrootte', ()=>{
  assert.equal(c.mdNaamTekens('Wessel','Rafael'), 12);
  assert.equal(c.mdNaamTekens('Sem',''), 3);
});
test('pose: winnaar juicht, verliezer verliest, alleen na een afgerond duel', ()=>{
  const d={a:'1',b:'2',sa:60,sb:40,winnaar:'1'};
  assert.equal(c.mdPose(d,'1'),'juich');
  assert.equal(c.mdPose(d,'2'),'verlies');
  assert.equal(c.mdPose({...d,voorlopig:true},'1'),null);
  assert.equal(c.mdPose({...d,winnaar:null},'1'),null);
  assert.equal(c.mdPose({a:'1',b:'2'},'1'),null);
});
