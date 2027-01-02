/* De meter op de pagina hoort dezelfde uitkomsten te geven als naspelen.py en de regels van FPL. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {drempelkans,speel,teamscore,bandkans,maakMeter} from '../scripts/cockpit_meter.mjs';

const POS=['GKP','GKP','DEF','DEF','DEF','DEF','DEF','MID','MID','MID','MID','MID','FWD','FWD','FWD'];
const M={gw:20,fx:{A:[['B',1,1.6,1.1]],B:[['A',0,1.1,1.6]]},spelers:{},teams:[]};
for(let i=1;i<=30;i++){ const thuis=i%2; M.spelers[i]=[thuis?'A':'B',POS[(i-1)%15],[.2,.15,8,.3,3],84,1.4,2+i%5,[[thuis?'B':'A',thuis,.9,.8]]]; }
const team=(entry,ik,van,cap)=>({entry,ik,team:'T'+entry,elf:[1,3,4,5,6,8,9,10,11,13,14].map(i=>i+van),bank:[7,12,15,2].map(i=>i+van),cap:cap+van,vice:9+van});
M.teams=[team(1,true,0,8),team(2,false,15,8),team(3,false,0,9)];
M.rest={m:[1000,1030,1000],c:[[900,0,0],[0,900,0],[0,0,900]]};
const gem=a=>a.reduce((x,y)=>x+y,0)/a.length;

test('gemiddelde punten en speelkans zijn die van het rekenmodel',()=>{
  const S=speel(M,[1,3,8,13,20],6000); for(const i of [1,3,8,13,20]){ assert.ok(Math.abs(gem(S.P[i])-M.spelers[i][5])<.02); assert.ok(Math.abs(gem(S.K[i])-.9)<.02); }
});
test('zelfde drempelkans als model.py',()=>{ assert.ok(Math.abs(drempelkans(9,10)-0.40322)<1e-4); assert.equal(drempelkans(0,10),0); assert.ok(drempelkans(12,10)>drempelkans(8,10)); });
test('wissels, aanvoerder, reserve, chips en strafpunten',()=>{
  const S={n:1,P:{},K:{}}, t=M.teams[0]; [...t.elf,...t.bank].forEach(i=>{ S.P[i]=[i]; S.K[i]=[1]; });
  const som=t.elf.reduce((a,b)=>a+b,0), s=x=>teamscore(M,S,{...t,...x})[0];
  assert.equal(s({}),som+8); assert.equal(s({hits:2}),som); assert.equal(s({chip:'3xc'}),som+16); assert.equal(s({chip:'bboost'}),som+8+7+12+15+2);
  S.P[8]=[0]; S.K[8]=[0]; assert.equal(s({}),som-8+7+9);                 // eerste van de bank erin, reserve krijgt de band
  S.P[1]=[0]; S.K[1]=[0]; assert.equal(s({}),som-8+7+9-1+2);             // alleen een keeper voor een keeper
  S.P[13]=S.P[14]=[0]; S.K[13]=S.K[14]=[0]; S.K[15]=[0]; S.P[15]=[0];   // er moet een spits blijven staan
  assert.equal(s({}),som-8+7+9-1+2-13-14+12);
});
test('kansen: tellen op, een hogere achterstand en een verbruikte chip kosten kans',()=>{
  for(const t of M.teams) assert.ok(Math.abs([...bandkans(M,t).values()].reduce((a,b)=>a+b,0)-1)<1e-9);
  const m=maakMeter(M,[],5000), r=m.bereken(M.teams[0]), l=m.bereken(M.teams[0],{later:30}), als=m.bereken(M.teams[0],{als:(S,k)=>S.P[8][k]>=8});
  for(const k of ['win','laatst','een','onder']) assert.ok(r[k]>=0&&r[k]<=1);
  assert.ok(r.een<.34&&r.een>.05); assert.ok(l.een<r.een&&l.onder>r.onder); assert.equal(l.win,r.win); assert.ok(als.win>r.win&&als.deel<1);
  assert.deepEqual(maakMeter(M,[],5000).bereken(M.teams[0]),r);          // zelfde vraag, zelfde antwoord
});
