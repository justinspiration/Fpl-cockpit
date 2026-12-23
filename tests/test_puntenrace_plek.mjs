// De Puntenrace hoort alleen bij Seizoen, subtab Race.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import sjabloon from './sjabloon.mjs';
test('Puntenrace alleen op Seizoen, Race',()=>{
  const regel=sjabloon.split('\n').find(r=>r.startsWith('function raceZichtbaar(')); assert.ok(regel,'raceZichtbaar ontbreekt');
  const f=vm.runInNewContext('('+regel+')');
  assert.equal(f('seizoen','race'),true);
  for(const sub of ['stand','vorm','records','kast',undefined]) assert.equal(f('seizoen',sub),false);
  for(const blad of ['week','prijzen','arena']) assert.equal(f(blad,'race'),false);
});
