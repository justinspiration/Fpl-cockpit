import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import html from './sjabloon.mjs';

// Pure hulpjes van de compacte kop en de paginaopbouw (PR 5), los uit de template geladen.
const js = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n');
const code = ['awLeaguePlek','awDeelWeg','awBovenblok'].map(naam=>{
  const start = js.indexOf('function '+naam+'(');
  assert.notEqual(start,-1,naam+' niet gevonden in de template');
  const regel = js.slice(start,js.indexOf('\n',start)).trimEnd();
  return regel.endsWith('}') ? regel : js.slice(start,js.indexOf('\n}',start)+2);
}).join('\n');
const c = vm.createContext({});
vm.runInContext(code,c);

const R=[{rank:1,team:'A'},{rank:2,team:'B'},{rank:2,team:'C'}];
test('plek in de league', ()=>{ assert.deepEqual({...c.awLeaguePlek(R,'C')}, {plek:2,van:3}); });
test('geen team of onbekend team', ()=>{
  assert.equal(c.awLeaguePlek(R,''), null);
  assert.equal(c.awLeaguePlek(R,'X'), null);
  assert.equal(c.awLeaguePlek(null,'A'), null);
});
test('de kop gaat niet mee in een gedeeld plaatje', ()=>{
  const el=k=>({classList:{contains:x=>x===k}});
  assert.equal(c.awDeelWeg(el('aw-kop')), true);
});
test('bovenblok alleen op Overzicht van de awardspagina', ()=>{
  assert.equal(c.awBovenblok('overzicht',true), true);
  assert.equal(c.awBovenblok('arena',true), false);
  assert.equal(c.awBovenblok('Keuzes',true), false);
  assert.equal(c.awBovenblok('arena',false), true);   // cockpit ongewijzigd
});
