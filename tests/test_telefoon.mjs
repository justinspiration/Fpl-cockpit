import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import html from './sjabloon.mjs';

// Pure hulpjes van de telefoonbasis (PR 3), los uit de template geladen.
const js = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n');
const code = ['awBuurGw','awVeeg'].map(naam=>{
  const start = js.indexOf('function '+naam+'(');
  assert.notEqual(start,-1,naam+' niet gevonden in de template');
  const regel = js.slice(start,js.indexOf('\n',start)).trimEnd();
  return regel.endsWith('}') ? regel : js.slice(start,js.indexOf('\n}',start)+2);
}).join('\n');
const c = vm.createContext({});
vm.runInContext(code,c);

test('buur-gameweek: alleen weken die bestaan', ()=>{
  assert.equal(c.awBuurGw([13,14,15],15,1), null);
  assert.equal(c.awBuurGw([13,15],15,-1), 13);
  assert.equal(c.awBuurGw([13,14,15],14,1), 15);
  assert.equal(c.awBuurGw([15,13,14],13,-1), null);
});
test('veeg: duidelijk horizontaal en ver genoeg', ()=>{
  assert.equal(c.awVeeg(-60,10), 1);   // naar links = volgende week
  assert.equal(c.awVeeg(60,10), -1);
  assert.equal(c.awVeeg(-40,0), 0);    // te kort
  assert.equal(c.awVeeg(-60,50), 0);   // eigenlijk scrollen
});
