// De Puntenrace hoort alleen bij de tab Overzicht van de week.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import sjabloon from './sjabloon.mjs';
test('Puntenrace alleen op Overzicht',()=>{
  const regel=sjabloon.split('\n').find(r=>r.startsWith('function raceZichtbaar(')); assert.ok(regel,'raceZichtbaar ontbreekt');
  const f=vm.runInNewContext('('+regel+')');
  assert.equal(f('overzicht','week'),true);
  for(const blad of ['Uitblinkers','Keuzes','Pech','arena']) assert.equal(f(blad,'week'),false);
  assert.equal(f('overzicht','stand'),false);
  assert.equal(f('overzicht','records'),false);
});
