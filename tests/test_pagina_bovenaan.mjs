// Wissel je van pagina, dan begin je bovenaan. Alleen op awards.html: in de cockpit is awards een blok verderop.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import sjabloon from './sjabloon.mjs';
const s=sjabloon.replace(/\r/g,'');
function wissel(alleen,naar){
  const i=s.indexOf('  const zetBlad='), code=s.slice(i,s.indexOf('\n  [...k.querySelectorAll("[data-awblad]")',i)), log=[];
  assert.ok(i>0&&code.length<1500,'zetBlad niet gevonden');
  const r=s.split('\n').find(x=>x.startsWith('function naarBoven(')); assert.ok(r,'naarBoven ontbreekt');
  const el={focus:o=>log.push(o?.preventScroll?'focus-stil':'focus'),scrollIntoView:()=>log.push('naar award')};
  const x=vm.createContext({AWALLEEN:alleen,AWBLAD:'overzicht',AWOPEN:null,ARANIM:null,arStop(){},history:{replaceState(){}},awardsPaneel:()=>log.push('teken'),
    $:()=>({querySelector:()=>el}),scrollTo:o=>log.push('boven '+o.top+' '+o.behavior)});
  vm.runInContext(r+'\n'+code+'\nzetBlad("arena"'+(naar?',"pech"':'')+');',x);
  return log;
}
test('awardspagina: andere tab begint bovenaan',()=>assert.deepEqual(wissel(true),['teken','boven 0 instant','focus-stil']));
test('link naar één award scrolt naar die award',()=>assert.deepEqual(wissel(true,true),['teken','naar award']));
test('cockpit springt niet naar boven',()=>assert.deepEqual(wissel(false),['teken','focus-stil']));
