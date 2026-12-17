import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import html from './sjabloon.mjs';

// Pure hulpjes van de prijzenwand (PR 10, spec §10), los uit de template geladen.
const js = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n');
const code = ['awWandSoort','awWandWie','awWandGetal','awWandStap'].map(naam=>{
  const start = js.indexOf('function '+naam+'(');
  assert.notEqual(start,-1,naam+' niet gevonden in de template');
  const regel = js.slice(start,js.indexOf('\n',start)).trimEnd();
  return regel.endsWith('}') ? regel : js.slice(start,js.indexOf('\n}',start)+2);
}).join('\n');
const c = vm.createContext({});
vm.runInContext(code,c);
const gewoon = x => JSON.parse(JSON.stringify(x));

test('soort per prijs: echte pech, profiel of PL', ()=>{
  for(const k of ['bank','nullen']) assert.equal(c.awWandSoort(k),'pech');
  for(const k of ['club','meeloper','waarde']) assert.equal(c.awWandSoort(k),'profiel');
  for(const k of ['aanvoerder','gok','bonus','muur','bandfout','transfer']) assert.equal(c.awWandSoort(k),'pl');
});
test('wie de tegel toont', ()=>{
  const W={entries:[1,2],waarde:0}, V={entries:['3'],waarde:16};
  assert.deepEqual(gewoon(c.awWandWie({sleutel:'bank',winnaar:W,verliezer:V})),{entries:['3'],kant:'verliezer'});
  assert.deepEqual(gewoon(c.awWandWie({sleutel:'club',winnaar:W,verliezer:V})),{entries:['3'],kant:'verliezer'});
  assert.deepEqual(gewoon(c.awWandWie({sleutel:'gok',winnaar:W,verliezer:V})),{entries:['1','2'],kant:'winnaar'});
  assert.deepEqual(gewoon(c.awWandWie({sleutel:'transfer',winnaar:W,verliezer:V,beste_ruil:{entry:258669}})),{entries:['258669'],kant:'winnaar'});
  assert.deepEqual(gewoon(c.awWandWie({sleutel:'nullen',winnaar:W})),{entries:[],kant:'verliezer'});
  assert.deepEqual(gewoon(c.awWandWie({sleutel:'gok',gelijk:true,winnaar:null})),{entries:[],kant:'winnaar'});
});
test('getal en eenheid uit de opgemaakte waarde', ()=>{
  assert.deepEqual(gewoon(c.awWandGetal('aanvoerder','12 pt')),['12','punten']);
  assert.deepEqual(gewoon(c.awWandGetal('bank','16 pt')),['16','op de bank']);
  assert.deepEqual(gewoon(c.awWandGetal('meeloper','21%')),['21%','gedeeld']);
  assert.deepEqual(gewoon(c.awWandGetal('waarde','£105,7m')),['£105,7m','selectie']);
  assert.deepEqual(gewoon(c.awWandGetal('nullen','5 spelers')),['5','spelers']);
  assert.deepEqual(gewoon(c.awWandGetal('transfer','+3 pt')),['+3','punten']);
  assert.deepEqual(gewoon(c.awWandGetal('gok','')),['','']);
  assert.deepEqual(gewoon(c.awWandGetal('bandfout','2 pt')),['2','gemist']);
  assert.deepEqual(gewoon(c.awWandGetal('transfer','+1 pt')),['+1','punt']);
  assert.deepEqual(gewoon(c.awWandGetal('transfer','-5 pt')),['−5','punten']);
});
test('swipen tussen prijzen stopt aan de randen', ()=>{
  assert.equal(c.awWandStap(0,5,-1),0); assert.equal(c.awWandStap(0,5,1),1); assert.equal(c.awWandStap(4,5,1),4);
});
