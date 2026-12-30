import test from 'node:test';
import assert from 'node:assert/strict';
import {naad,rooster} from '../scripts/next_live.mjs';
import {naastElkaar,buur} from '../scripts/next_duel.mjs';

test('de naad schuift naar wie achterstaat, en niet verder dan 15',()=>{
  assert.equal(naad(40,40),50); assert.equal(naad(50,40),58); assert.equal(naad(90,10),65); assert.equal(naad(10,90),35);
});
test('rooster: eerst wat bezig is, dan per aftrap wat nog komt',()=>{
  const f=(id,st,k)=>({id,st,k,h:'A'+id,a:'B'}), r=rooster([f(1,2,'1'),f(2,0,'4'),f(3,1,'2'),f(4,0,'3'),f(5,0,'3')]);
  assert.deepEqual([r.nu.map(x=>x.id),r.straks.map(x=>x.l.map(y=>y.id)),r.klaar.map(x=>x.id)],[[3],[[4,5],[2]],[1]]);
});
test('lijst: wie ze allebei hebben staat op dezelfde regel en niemand valt weg',()=>{
  const p=(...l)=>l.map(id=>({id})), r=naastElkaar(p(1,2,3),p(4,2)); assert.deepEqual(r.map(([a,b])=>[a?.id,b?.id]),[[2,2],[1,4],[3,undefined]]);
});
test('volgend duel gaat rond',()=>{
  const l=[['1','2'],['3','4'],['5','6']]; assert.deepEqual(buur(l,'1','2',-1),['5','6']); assert.deepEqual(buur(l,'5','6',1),['1','2']); assert.equal(buur([['1','2']],'1','2',1),null); assert.equal(buur(l,'8','9',1),null);
});
