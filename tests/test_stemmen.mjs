import {test} from 'node:test';
import assert from 'node:assert/strict';
import {maakStemmen} from '../scripts/arena_stemmen.mjs';

function maak(){
  return maakStemmen({D:{arena:{duels:{}}},AWMAN:{},esc:String,
    vsPaar:()=>'',vsLees:()=>({16:{'1-2':'g'}}),awardsPaneel(){},inArena:()=>true});
}
test("Lokale keuzes zijn geen bevestigde stemmen",()=>{
  const api=maak();
  assert.equal(api.stemKeuzes()[16]['1-2'],'g');
  assert.equal(api.stemRonde(16),undefined);
  assert.match(api.stemPaneel(),/inloglink/);
  assert.doesNotMatch(api.stemPaneel(),/stemgroep/);
});
test("Alleen bevestigde stemmen verschijnen per duel na serverdeadline",async t=>{
  t.mock.method(globalThis,'fetch',async()=>{});
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>JSON.stringify({access_token:'test'})}});
  globalThis.document={querySelectorAll:()=>[]};
  t.after(()=>{delete globalThis.document;delete globalThis.localStorage;});
  let dicht=false;
  globalThis.fetch=async url=>{
    if(url==='./index.html')return new Response('window.FPL_SYNC={url:"https://test.supabase.co",anon:"test"}');
    const eigen={entry:'1',paar:'1-2',keuze:'1'}, ander={entry:'2',paar:'1-2',keuze:'g'};
    return Response.json({entry:'1',nu:'2026-12-19T10:59:59Z',rondes:[{gw:16,deadline:'2026-12-19T11:00:00Z',
      duels:{'1-2':['1','2','g']},dicht,stemmen:dicht?[eigen,ander]:[eigen]}]});
  };
  const api=maak();
  await api.stemVraag();
  assert.equal(api.stemKeuzes()[16]['1-2'],'1');
  assert.doesNotMatch(api.stemPaneel(),/stemgroep/);
  dicht=true;
  await api.stemVraag();
  assert.equal(api.stemKeuzes()[16]['1-2'],'1');
  assert.match(api.stemPaneel(),/Gelijk \(1\)/);
});
