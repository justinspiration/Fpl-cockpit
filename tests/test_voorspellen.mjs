import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {voorspelScore} from '../scripts/next_regels.mjs';

// Zelfde aanpak als test_regels.mjs: alleen de pure functies uit de template laden.
import html from './sjabloon.mjs';
const js = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n');
const namen = ['vsPaar','vsOpSlot','vsAftel','awDeelWeg'];
const code = namen.map(naam=>{
  const start = js.indexOf('function '+naam+'(');
  assert.notEqual(start,-1,naam+' niet gevonden in de template');
  const regel = js.slice(start,js.indexOf('\n',start)).trimEnd();
  return regel.endsWith('}') ? regel : js.slice(start,js.indexOf('\n}',start)+2);
}).join('\n');
const c = vm.createContext({});
vm.runInContext(code,c);

const DL='2026-12-19T11:00:00+00:00', T=Date.parse(DL), U=3600e3;

test('paar is ongevoelig voor volgorde', ()=>{
  assert.equal(c.vsPaar('718133','217359'), c.vsPaar('217359','718133'));
  assert.notEqual(c.vsPaar('1','2'), c.vsPaar('1','3'));
});
test('op slot rond de deadline', ()=>{
  assert.equal(c.vsOpSlot(16,16,DL,T-1), false);
  assert.equal(c.vsOpSlot(16,16,DL,T), true);
  assert.equal(c.vsOpSlot(15,16,DL,T-1e9), true);
  assert.equal(c.vsOpSlot(17,16,DL,T+1e9), false);
});
test('score telt alleen gespeelde, definitieve duels', ()=>{
  const k={[c.vsPaar('1','2')]:'1',[c.vsPaar('3','4')]:'g',[c.vsPaar('5','6')]:'5',[c.vsPaar('7','8')]:'7',[c.vsPaar('9','10')]:'9'};
  const duels=[{a:'2',b:'1',winnaar:'1',gespeeld:true},               // omgekeerd, goed
               {a:'3',b:'4',winnaar:null,gespeeld:true},              // gelijk, goed
               {a:'5',b:'6',winnaar:'6',gespeeld:true},               // fout
               {a:'7',b:'8',winnaar:'7',gespeeld:true,voorlopig:true}, // loopt nog: telt niet
               {a:'9',b:'10',winnaar:null,gespeeld:false},            // niet gespeeld: telt niet
               {a:'11',b:'12',winnaar:'11',gespeeld:true}];           // geen keuze: telt niet
  assert.deepEqual(voorspelScore(k,duels), {goed:2,totaal:3,punten:2});
  assert.deepEqual(voorspelScore({},duels), {goed:0,totaal:0,punten:0});
  // joker: goed is 2 punten, fout is 2 punten eraf, en zonder uitslag telt hij niet
  assert.equal(voorspelScore(k,duels,c.vsPaar('1','2')).punten, 3);
  assert.equal(voorspelScore(k,duels,c.vsPaar('5','6')).punten, 0);
  assert.equal(voorspelScore(k,duels,c.vsPaar('7','8')).punten, 2);
});
test('aftellen', ()=>{
  assert.equal(c.vsAftel(DL,T-(52*U+5*60e3)), '2d 4u');
  assert.equal(c.vsAftel(DL,T-(5*U+12*60e3)), '5u 12m');
  assert.equal(c.vsAftel(DL,T-30e3), '1m');
  assert.equal(c.vsAftel(DL,T), null);
  assert.equal(c.vsAftel(DL,T+U), null);
});

test('deelplaatje laat knoppen en voorspellen weg', ()=>{
  const el=(cls,id='')=>({id,classList:{contains:k=>cls.split(' ').includes(k)}});
  for(const n of [el('ix-acties'),el('aw-win-deel'),el('md-deel'),el('nx-weg'),el('ar-kaart vs','arvoorsp')])
    assert.equal(c.awDeelWeg(n), true);
  assert.equal(c.awDeelWeg(el('ar-kaart')), false);
  assert.equal(c.awDeelWeg({nodeType:3}), false); // tekstknoop
});
