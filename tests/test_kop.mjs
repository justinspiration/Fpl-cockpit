import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import html from './sjabloon.mjs';

// Wat niet meegaat in een gedeeld plaatje, los uit de template geladen.
const js = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n');
const code = ['awDeelWeg'].map(naam=>{
  const start = js.indexOf('function '+naam+'(');
  assert.notEqual(start,-1,naam+' niet gevonden in de template');
  const regel = js.slice(start,js.indexOf('\n',start)).trimEnd();
  return regel.endsWith('}') ? regel : js.slice(start,js.indexOf('\n}',start)+2);
}).join('\n');
const c = vm.createContext({});
vm.runInContext(code,c);

test('de kop gaat niet mee in een gedeeld plaatje', ()=>{
  const el=k=>({classList:{contains:x=>x===k}});
  assert.equal(c.awDeelWeg(el('aw-kop')), true);
  assert.equal(c.awDeelWeg(el('nx-weg')), true);
});
