// Onderlinge vergelijking (awards.html): twee managers naast elkaar, uit het weekarchief.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import sjabloon from './sjabloon.mjs';
const c={};
for(const n of ['rbGetal','ohCijfers','ohZin']){
  const i=sjabloon.indexOf('function '+n+'('); assert.ok(i>=0,n+' niet gevonden in de template');
  const eind=sjabloon.indexOf('\n}',i), regel=sjabloon.indexOf('\n',i);
  const stuk=sjabloon.slice(i,regel).trimEnd().endsWith('}')?sjabloon.slice(i,regel):sjabloon.slice(i,eind+2);
  c[n]=vm.runInNewContext('('+stuk+')',c);
}
const gewoon=o=>JSON.parse(JSON.stringify(o));
const week=(p,voorlopig)=>({voorlopig,managers:Object.entries(p).map(([e,v])=>({entry:+e,punten:Array.isArray(v)?v[0]:v,straf:Array.isArray(v)?v[1]:0}))});
const G={1:week({1:50,2:40}),2:week({1:[60,8],2:52}),3:week({1:30,2:70}),4:week({1:90,2:10},true)};

test('weekscore min hits, voorlopige week telt niet',()=>{
  const r=gewoon(c.ohCijfers(G,'1','2'));
  assert.deepEqual(r.weken,[{g:1,a:50,b:40},{g:2,a:52,b:52},{g:3,a:30,b:70}]);
  assert.deepEqual([r.hoger.a,r.hoger.gelijk,r.hoger.b],[1,1,1]);
  assert.equal(r.deels,false);
  assert.deepEqual(r.a,{tot:132,gem:44,beste:52});
  assert.deepEqual(r.b,{tot:162,gem:54,beste:70});
});
test('alleen weken waarin ze allebei een score hebben',()=>{
  const r=gewoon(c.ohCijfers({...G,2:week({1:60})},'1','2'));
  assert.deepEqual(r.weken.map(w=>w.g),[1,3]); assert.equal(r.deels,true);
});
test('zonder gedeelde week is er niets te vergelijken',()=>{
  assert.equal(c.ohCijfers({},'1','2'),null);
  assert.equal(c.ohCijfers(undefined,'1','2'),null);
  assert.equal(c.ohCijfers(G,'1','9'),null);
});
test('zin noemt wie vaker hoger scoorde',()=>{
  const w=(a,gelijk,b)=>({hoger:{a,gelijk,b},weken:Array(a+gelijk+b)});
  assert.equal(c.ohZin(w(9,1,5),'Roy','Max'),'Roy scoorde in 9 van de 15 gameweeks hoger dan Max.');
  assert.equal(c.ohZin(w(5,0,9),'jij','Max'),'Max scoorde in 9 van de 14 gameweeks hoger dan jij.');
  assert.equal(c.ohZin(w(9,0,5),'jij','Max'),'Jij scoorde in 9 van de 14 gameweeks hoger dan Max.');
  assert.equal(c.ohZin(w(1,0,0),'Roy','Max'),'Roy scoorde in de enige gameweek hoger dan Max.');
  assert.equal(c.ohZin(w(2,1,2),'Roy','jij'),'Het staat gelijk: jij en Roy scoorden allebei in 2 van de 5 gameweeks hoger.');
  assert.equal(c.ohZin(w(0,3,0),'Roy','Max'),'Roy en Max scoorden elke gameweek gelijk.');
});

test('eigen cijfers komen uit alle eigen weken, niet alleen de gedeelde',()=>{
  const r=gewoon(c.ohCijfers({1:week({1:50,2:40}),2:week({1:113}),3:week({1:30,2:70})},'1','2'));
  assert.deepEqual([r.a.tot,r.a.beste,r.b.tot,r.deels],[193,113,110,true]);
  assert.equal(c.ohZin({...r,weken:[1],hoger:{a:1,b:0,gelijk:0}},'Roy','Max'),'Roy scoorde in de enige gedeelde gameweek hoger dan Max.');
  assert.equal(c.ohZin({...r,weken:Array(4),hoger:{a:3,b:1,gelijk:0}},'Roy','Max'),'Roy scoorde in 3 van de 4 gedeelde gameweeks hoger dan Max.');
});

/* De kaart zelf, met de echte functies en alleen stompjes voor de opmaak. */
function kaart({league,gws=G,duels=[],ik='1',...rest}){
  const pak=n=>{ const i=sjabloon.search(new RegExp('^(function '+n+'\\(|const '+n+'=)','m')); assert.ok(i>=0,n+' ontbreekt'); const r=sjabloon.slice(i,sjabloon.indexOf('\n',i)).trimEnd(); return /[};]$/.test(r)&&!r.endsWith('){')?r:sjabloon.slice(i,sjabloon.indexOf('\n}',i)+2); };
  const x=vm.createContext({D:{archief:{gameweeks:gws},league,arena:{namen:{9:'Oud Team'}}},AWMAN:{1:['Roy'],2:['Max']},AWWIE:ik,ARANIM:null,
    esc:t=>String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;'),awKaartkop:(t,s)=>`<h3>${t}</h3><small>${s}</small>`,awVs:()=>'',awLeeg:t=>t});
  vm.runInContext(['rbGetal','rbNaam','leagueTot','ohCijfers','ohZin','onderlingKaart'].map(pak).join('\n')+'\nglobalThis.f=onderlingKaart;',x);
  return x.f({a:'1',b:'2',alle:['1','2','9'],duels,volgendeGw:null,...rest});
}
const stand=(g,o)=>({eo_gw:g,rijen:Object.entries(o).map(([entry,totaal])=>({entry:+entry,team:'T',totaal}))});
const totaal=h=>[...h.match(/>Totaal<[\s\S]*?<\/div>/)[0].matchAll(/<dd[^>]*>([^<]*)/g)].map(m=>m[1]);
test('kaart: totaal loopt gelijk met de laatste definitieve week',()=>{
  assert.deepEqual(totaal(kaart({league:stand(3,{1:140,2:170})})),['140','170']);
  assert.deepEqual(totaal(kaart({league:stand(4,{1:222,2:172})})),['132','162']);
  assert.deepEqual(totaal(kaart({league:stand(3,{2:170})})),['132','162']);
});
test('kaart: gespeeld, gelijk en lopend duel',()=>{
  const h=kaart({duels:[{g:18,a:40,b:72,wint:'b',voorlopig:true},{g:17,a:55,b:55,wint:null},{g:16,a:61,b:48,wint:'a',vm:{n:'O<b>',pt:9}}],plekA:1,plekB:2});
  assert.match(h,/2 duels in de Arena/); assert.match(h,/Max staat voor/); assert.match(h,/Gelijk</); assert.match(h,/Roy wint<small>O&lt;b>, 9 pt/);
  assert.match(h,/Duelzeges<\/dt><dd class="mp-w">1<\/dd><dd class="mp-w r dim">0</);
  assert.doesNotMatch(h,/undefined|NaN/);
});
test('kaart: weekcijfers zijn ook leesbaar zonder tikken, vertrokken team houdt zijn naam',()=>{
  const h=kaart({}); assert.match(h,/GW1: 50–40/); assert.match(h,/>Oud Team</); assert.doesNotMatch(h,/Onbekend/);
});
