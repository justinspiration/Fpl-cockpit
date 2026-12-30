import {test} from 'node:test';
import assert from 'node:assert/strict';
import {standNa,duelsVan,maakStand} from '../scripts/next_stand.mjs';
import {weekMoment} from '../scripts/next_regels.mjs';

const d=(a,b,sa,sb,x={})=>({a,b,sa,sb,gespeeld:true,winnaar:sa>sb?a:sb>sa?b:null,...x});
const A={start_gw:1,laatste_gw:3,tabel:[{entry:'1',plek:1,punten:7,w:2,g:1,v:0,gespeeld:3,vorm:['W','G','W']},{entry:'2',plek:2,punten:1,w:0,g:1,v:2,gespeeld:3,vorm:['V','G','V']}],
  plekken:{1:{1:2,2:1},2:{1:1,2:2}},duels:{1:[d('1','2',60,40)],2:[d('2','1',50,50)],3:[d('1','2',70,65),d('1','2',9,1,{voorlopig:true})]}};
test('de stand na een eerdere week telt alleen de duels tot dan',()=>{
  const l=standNa(A,2); assert.deepEqual(l.map(r=>[r.entry,r.punten,r.w,r.g,r.v,r.saldo,r.plek,r.plek_vorige]),[['1',4,1,1,0,20,1,2],['2',1,0,1,1,-20,2,1]]);
  assert.deepEqual(l[0].vorm,['W','G']); assert.equal(standNa(A,3)[0].punten,7); assert.equal(standNa(A,null).length,2);
});
test('uitschieters van één manager, zonder voorlopige duels',()=>{
  const p=duelsVan(A,'1'); assert.equal(p.duels.length,3); assert.deepEqual([p.zege.gw,p.zege.x,p.zege.y],[1,60,40]); assert.equal(p.verlies,null); assert.equal(p.gem,60);
  const q=duelsVan(A,'2',2); assert.deepEqual([q.verlies.gw,q.zege,q.duels[0].gw],[1,null,2]); assert.equal(duelsVan({},'1').gem,null);
});
const maak=()=>maakStand({A,knop:(a,h,k='',x='')=>`<button data-nx="${a}" class="${k}" ${x}>${h}</button>`,svg:()=>'',mini:()=>'',foto:(s,e)=>`[${s}${e}]`,N:e=>'M'+e,isIk:e=>e==='2',esc:String,rustig:()=>true,iconen:{}});
const rij=(e,plek,punten,x={})=>({e:String(e),team:'T'+e,plek,punten,verschil:null,...x});
test('de weekwinnaar juicht, ook als er twee zijn; in het totaal of voorlopig juicht niemand',()=>{
  const S=maak(), l=[rij(1,1,55),rij(2,1,55),rij(3,3,40),rij(4,4,20)], j=v=>[...S.league(()=>({gw:5,voorlopig:v,rijen:l})).matchAll(/\[(juich|staand)(\d)/g)].map(m=>m[1]+m[2]);
  assert.deepEqual(j(false),['staand1','staand2','staand3']); S.doe('sdweek','1'); assert.deepEqual(j(false),['juich1','juich2','staand3']); assert.deepEqual(j(true),['staand1','staand2','staand3']);
});
test('een manager zonder koppeling en een lege stand geven geen gaten',()=>{
  const S=maak(); for(const h of [S.league(()=>({gw:null,rijen:[]})),S.league(()=>({gw:5,rijen:[rij(1,1,50,{week:9}),{...rij(9,2,40),e:null},rij(3,3,30),rij(4,4,20,{verschil:-2,week:-3})]})),S.arena(),S.man('1')]) assert.doesNotMatch(h.replace(/<[^>]*>/g,' '),/undefined|NaN|\bnull\b|Infinity/);
});
test('Week kiest het moment: live gaat voor, een nieuwe Wrapped blijft staan tot je hem zag of de laatste dag',()=>{
  const m=x=>weekMoment({nieuwste:true,loopt:false,klaar:true,bekeken:false,uren:60,...x});
  assert.equal(m({nieuwste:false,loopt:true}),'terug'); assert.equal(m({loopt:true}),'live'); assert.equal(m({}),'klaar'); assert.equal(m({bekeken:true}),'deadline'); assert.equal(m({uren:20}),'deadline'); assert.equal(m({uren:null,bekeken:true}),'klaar'); assert.equal(m({klaar:false,uren:60}),'klaar');
});
