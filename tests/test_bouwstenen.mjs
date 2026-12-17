import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import html from './sjabloon.mjs';

// Bouwstenen van het huisstijlblad (PR 9, spec §16.1), los uit de template geladen.
const js = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n');
const code = ['awKaartkop','awSchakelaar','awRij','awLeeg'].map(naam=>{
  const start = js.indexOf('function '+naam+'(');
  assert.notEqual(start,-1,naam+' niet gevonden in de template');
  const regel = js.slice(start,js.indexOf('\n',start)).trimEnd();
  return regel.endsWith('}') ? regel : js.slice(start,js.indexOf('\n}',start)+2);
}).join('\n');
const esc=s=>String(s==null?"":s).replace(/[&<>"]/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[m]));
const c = vm.createContext({esc, awAvatar:e=>'<av '+e+'>'});
vm.runInContext(code,c);

test('kaartkop: titel, subregel, VS-blok, escapen', ()=>{
  const k=c.awKaartkop('Vorm','laatste 5');
  assert.match(k,/class="aw-kk"/); assert.match(k,/<h3>Vorm<\/h3>/); assert.match(k,/<small>laatste 5<\/small>/);
  assert.match(c.awKaartkop('Onderling','',true),/<i class="aw-vs">VS<\/i>Onderling/);
  assert.doesNotMatch(c.awKaartkop('Onderling'),/<small>/);
  assert.match(c.awKaartkop('<b>'),/&lt;b&gt;/);
  assert.match(c.awKaartkop('Vorm','',false,'ar-h-vorm'),/<h3 id="ar-h-vorm">/);
});
test('schakelaar: groep met aria-pressed per knop', ()=>{
  const s=c.awSchakelaar('Periode',[['3','3'],['5','5']],'5','arvorm');
  assert.match(s,/role="group" aria-label="Periode"/);
  assert.match(s,/data-arvorm="5" aria-pressed="true"/);
  assert.match(s,/data-arvorm="3" aria-pressed="false"/);
  assert.match(s,/type="button"/);
});
test('lijstrij: plek, avatar, naam, getal, jij', ()=>{
  const r=c.awRij({plek:8,e:'1',naam:'Justin',sub:'Reijning',getal:884,eenheid:'−111',ik:true});
  assert.ok(r.startsWith('<li class="aw-rij ik">'));
  assert.match(r,/<av 1>/); assert.match(r,/884<small>−111<\/small>/); assert.match(r,/<b>Justin<\/b><small>Reijning<\/small>/);
  assert.ok(c.awRij({plek:1,e:'2',naam:'Roy',getal:9}).startsWith('<li class="aw-rij">'));
});
test('lege toestand: titel, zin, icoon verborgen', ()=>{
  const l=c.awLeeg('Nog niet uitgereikt','Wacht op de eerste winnaar.');
  assert.match(l,/Nog niet uitgereikt/); assert.match(l,/Wacht op de eerste winnaar\./); assert.match(l,/aria-hidden="true"/);
});
