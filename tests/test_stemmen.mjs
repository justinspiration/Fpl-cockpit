import {test} from 'node:test';
import assert from 'node:assert/strict';
import {maakStemmen,peiling,voorspellers} from '../scripts/arena_stemmen.mjs';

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
    const eigen={entry:'3',paar:'1-2',keuze:'1'}, ander={entry:'4',paar:'1-2',keuze:'g'};
    return Response.json({entry:'3',nu:'2026-12-19T10:59:59Z',rondes:[{gw:16,deadline:'2026-12-19T11:00:00Z',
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

test("Percentage per duel telt de laatste keuze van elke stemmer en ook gelijk",()=>{
  const r={duels:{"1-2":["1","2","g"]},stemmen:[
    {entry:"1",paar:"1-2",keuze:"g"},{entry:"2",paar:"1-2",keuze:"1"},{entry:"a",paar:"1-2",keuze:"2"},{entry:"a",paar:"1-2",keuze:"1"},
    {entry:"b",paar:"1-2",keuze:"g"},{entry:"c",paar:"3-4",keuze:"3"},
    {entry:"d",paar:"1-2",keuze:"1"},{entry:"e",paar:"1-2",keuze:"3"}]};
  assert.equal(peiling(r,"1-2"),null);
  const poll=peiling({...r,dicht:true},"1-2");
  assert.equal(poll.totaal,3);
  assert.deepEqual(poll.groepen.map(g=>g.ids),[["a","d"],["b"],[]]);
  assert.deepEqual(poll.groepen.map(g=>g.percentage),[200/3,100/3,0]);
  assert.deepEqual(peiling({...r,stemmen:[],dicht:true},"1-2"),{totaal:0,groepen:[]});
});

test('Seizoen telt alleen gesloten rondes met definitieve uitslag, ook gelijk',()=>{
  const ronde={gw:16,dicht:true,duels:{ab:['a','b','g']},stemmen:[{entry:'c',paar:'ab',keuze:'g'},{entry:'d',paar:'ab',keuze:'a'}]};
  const duel={a:'a',b:'b',gespeeld:true,voorlopig:true};
  const stand=()=>voorspellers([ronde,{...ronde,dicht:false}],{16:[duel]},()=> 'ab');
  assert.equal(stand()[0].klaar,0);
  duel.voorlopig=false;
  assert.deepEqual(stand().map(m=>[m.e,m.goed,m.klaar]),[['c',1,1],['d',0,1]]);
  duel.winnaar='a';
  assert.equal(stand()[0].e,'d');
});

test('Volgorde, hoogste reeks, meerderheid en een gecorrigeerde winnaar',async()=>{
  const {pollStand}=await import('../scripts/arena_stemmen.mjs');
  const ronde=gw=>({gw,dicht:true,duels:{ab:['a','b','g']},stemmen:['a','b','b'].map((keuze,i)=>({entry:String(i),paar:'ab',keuze}))});
  const rondes=[4,2,3,1,1].map(ronde);
  const duels=Object.fromEntries(['a','a','b','a'].map((winnaar,i)=>[i+1,[{a:'a',b:'b',winnaar,gespeeld:true,voorlopig:false}]]));
  const stand=()=>pollStand(rondes,duels,()=> 'ab');
  const m=stand().bord[0];
  assert.deepEqual([m.goed,m.klaar,m.langste,m.tegendraads,stand().verrast.get('a')],[3,4,2,3,3]);
  duels[3][0].winnaar='a';
  assert.equal(stand().bord[0].langste,4);
  for(const r of rondes)r.stemmen[2].keuze='g';
  assert.equal(stand().verrast.size,0);
  assert.equal(stand().bord[0].tegendraads,0);
});
