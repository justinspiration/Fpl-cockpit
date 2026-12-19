import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

test('Gedeelde records groeperen per manager, met alle weken en zonder spelerslijst',()=>{
  const window={};
  runInNewContext(readFileSync(new URL('../scripts/awards_seizoen.js',import.meta.url),'utf8'),{window});
  const week=entries=>({categorieen:[{sleutel:'nullen',titel:'Nulliters',hoog_is_goed:false,verliezer:{entries,waarde:9},
    alles:{1:{detail:'Lijst A'},2:{detail:'Lijst B'}}}]});
  const record={categorie:'nullen',kant:'slechtste',waarde:9,houders:[{gw:1},{gw:11}]};
  const A={gameweeks:{1:week(['1']),11:week([1,2])},seizoen:{records:[record]}};
  const render=()=>window.awSeizoen(A,'records',{1:['Justin'],2:['Max']},e=>'foto'+e,String,null,{nullen:n=>n+' spelers'});
  const html=render();
  for(const s of ['Justin','Max','foto1','foto2','9 spelers','data-szweek="1"']) assert.equal(html.split(s).length,2,s);
  assert.doesNotMatch(html,/Lijst/);
  assert.match(html,/Geëvenaard/);
  A.gameweeks[1].categorieen[0].verliezer.waarde=7;
  assert.match(render(),/Nieuw record/);
  assert.match(render(),/Vorig record · 7 spelers/);
  A.gameweeks[1].categorieen[0].verliezer.waarde=9;
  record.houders=[{gw:11}];
  assert.doesNotMatch(render(),/Lijst/);
  record.houders=[{gw:1}];
  assert.match(render(),/Lijst A/);
});
