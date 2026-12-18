import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import html from './sjabloon.mjs';

const start=html.indexOf('function tvRijen(');
assert.notEqual(start,-1);
const ctx=vm.createContext({});
vm.runInContext(html.slice(start,html.indexOf('\n}',start)+2),ctx);
const managers=[{entry:1,team:'A',punten:31},{entry:2,team:'B',punten:40},
  {entry:3,team:'C',punten:40},{entry:4,team:'D',punten:null}];
const archief={gameweeks:{5:{managers}}};

test('weekstand geeft gelijke scores dezelfde plek en mist geen nulscore',()=>{
  const arch={gameweeks:{5:{managers:[...managers,{entry:5,team:'E',punten:0}]}}};
  const r=ctx.tvRijen({},arch,5,true);
  assert.deepEqual(Array.from(r,x=>x.plek),[1,1,3,4]);
  assert.equal(r.at(-1).punten,0);
  assert.equal(ctx.tvRijen({},arch,6,true).length,0);
});

test('totaal gebruikt de officiële rang, positieverschil en GW-score',()=>{
  const league={rijen:[{team:'A',totaal:100,rank:1,gw:31}],
    deelnemers:[{team:'A',vorige_rang:3}]};
  const [r]=ctx.tvRijen(league,archief,5,false);
  assert.equal(r.e,'1');
  assert.equal(r.verschil,2);
  assert.equal(r.punten,100);
  assert.equal(r.week,31);
});

test('geen foto of pijl bij onzekere koppeling',()=>{
  const league={rijen:[{team:'A',totaal:99,rank:2}],deelnemers:[{team:'A',vorige_rang:1}]};
  const dubbel={gameweeks:{5:{managers:[...managers,{entry:6,team:'A'}]}}};
  const [r]=ctx.tvRijen(league,dubbel,5,false);
  assert.equal(r.e,null);
  assert.equal(r.verschil,null);
});

/* De echte stand, met stompjes voor opmaak die hier niet telt. */
function juichers(keuze,voorlopig=false){
  const pak=n=>{ const i=html.indexOf('function '+n+'('); assert.notEqual(i,-1,n+' ontbreekt'); return html.slice(i,html.indexOf('\n}',i)+2); };
  const lid=(entry,punten)=>({entry,team:'T'+entry,punten}), m=[lid(1,40),lid(2,55),lid(3,55),lid(4,20)];
  const x=vm.createContext({TVKEUZE:keuze,TVOPEN:null,AWCHIP:{},esc:String,tvKop:()=>'',tvNaam:r=>r.team,tvTeam:r=>r.team,tvPlus:String,awAvatar:()=>'',tvDetails:()=>'',
    D:{archief:{gameweeks:{5:{managers:m,voorlopig}}},league:{awards_gw:5,rijen:m.map((r,i)=>({...r,totaal:100-i,rank:i+1,gw:1}))}}});
  vm.runInContext(['tvRijen','tvFoto','tvLeague'].map(pak).join('\n'),x);
  return [...x.tvLeague(5,null).matchAll(/img\/(juich|staand)\/(\d+)/g)].map(t=>t[1]+t[2]);
}
test('deze week: de weekwinnaar juicht, ook als er twee zijn',()=>{
  assert.deepEqual(juichers('week'),['juich2','juich3','staand1']);
});
test('voorlopige week en totaalstand: niemand juicht',()=>{
  assert.deepEqual(juichers('week',true),['staand2','staand3','staand1']);
  assert.deepEqual(juichers('totaal'),['staand1','staand2','staand3']);
});
test('weekscore is na aftrek van transferhits, net als bij de Weekkoning',()=>{
  const lid=(entry,punten,straf)=>({entry,team:'T'+entry,punten,straf}), arch={gameweeks:{5:{managers:[lid(1,60,4),lid(2,58,0),lid(3,60,2)]}}};
  const r=ctx.tvRijen({},arch,5,true);
  assert.deepEqual(Array.from(r,x=>[x.e,x.punten,x.plek].join()),['2,58,1','3,58,1','1,56,3']);
  const [t]=ctx.tvRijen({rijen:[{entry:1,team:'T1',totaal:99,rank:1,gw:60}]},arch,5,false);
  assert.equal(t.week,56);
  assert.equal(t.punten,99);
});
