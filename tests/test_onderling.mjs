// Onderlinge vergelijking (awards.html): twee managers naast elkaar, uit het weekarchief.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import sjabloon from './sjabloon.mjs';
const c={};
for(const n of ['rbGetal','ohCijfers','ohZin']){
  const i=sjabloon.indexOf('function '+n+'('); assert.ok(i>=0,n+' niet gevonden in de template');
  const eind=sjabloon.indexOf('\n}',i), regel=sjabloon.indexOf('\n',i);
  const stuk=sjabloon.slice(i,regel).trimEnd().endsWith('}')?sjabloon.slice(i,regel):sjabloon.slice(i,eind+2);
  c[n]=vm.runInNewContext('('+stuk+')',c);
}
const gewoon=o=>JSON.parse(JSON.stringify(o));
const week=(p,voorlopig)=>({voorlopig,managers:Object.entries(p).map(([e,v])=>({entry:+e,punten:Array.isArray(v)?v[0]:v,straf:Array.isArray(v)?v[1]:0}))});
const G={1:week({1:50,2:40}),2:week({1:[60,8],2:52}),3:week({1:30,2:70}),4:week({1:90,2:10},true)};

test('weekscore min hits, voorlopige week telt niet',()=>{
  const r=gewoon(c.ohCijfers(G,'1','2'));
  assert.deepEqual(r.weken,[{g:1,a:50,b:40},{g:2,a:52,b:52},{g:3,a:30,b:70}]);
  assert.deepEqual([r.hoger.a,r.hoger.gelijk,r.hoger.b],[1,1,1]);
  assert.deepEqual(r.a,{tot:132,gem:44,beste:52});
  assert.deepEqual(r.b,{tot:162,gem:54,beste:70});
});
test('alleen weken waarin ze allebei een score hebben',()=>{
  const r=gewoon(c.ohCijfers({...G,2:week({1:60})},'1','2'));
  assert.deepEqual(r.weken.map(w=>w.g),[1,3]);
});
test('zonder gedeelde week is er niets te vergelijken',()=>{
  assert.equal(c.ohCijfers({},'1','2'),null);
  assert.equal(c.ohCijfers(undefined,'1','2'),null);
  assert.equal(c.ohCijfers(G,'1','9'),null);
});
test('zin noemt wie vaker hoger scoorde',()=>{
  const w=(a,gelijk,b)=>({hoger:{a,gelijk,b},weken:Array(a+gelijk+b)});
  assert.equal(c.ohZin(w(9,1,5),'Roy','Max'),'Roy scoorde in 9 van de 15 gameweeks hoger dan Max.');
  assert.equal(c.ohZin(w(5,0,9),'jij','Max'),'Max scoorde in 9 van de 14 gameweeks hoger dan jij.');
  assert.equal(c.ohZin(w(9,0,5),'jij','Max'),'Jij scoorde in 9 van de 14 gameweeks hoger dan Max.');
  assert.equal(c.ohZin(w(1,0,0),'Roy','Max'),'Roy scoorde in de enige gameweek hoger dan Max.');
  assert.equal(c.ohZin(w(2,1,2),'Roy','jij'),'Het staat gelijk: jij en Roy scoorden allebei in 2 van de 5 gameweeks hoger.');
  assert.equal(c.ohZin(w(0,3,0),'Roy','Max'),'Roy en Max scoorden elke gameweek gelijk.');
});
