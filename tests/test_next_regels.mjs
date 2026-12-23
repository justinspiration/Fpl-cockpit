// De cijfers achter de awards-app, met een kleine verzonnen league en de vastgelegde GW16.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {maakRegels,besteElftal,paarsleutel,netto} from '../scripts/next_regels.mjs';

const D=JSON.parse(readFileSync(new URL('../data/awards.json',import.meta.url)));
const JUSTIN='258669', ROY='718133';

test('beste elftal houdt zich aan een geldige formatie',()=>{
  const sp=(p,pt,i)=>({id:p+i,n:p+i,p,pt,basis:true});
  const l=[sp('GKP',2,1),sp('GKP',9,2),...[8,7,6,5,1].map((v,i)=>sp('DEF',v,i)),...[9,9,2,2,2].map((v,i)=>sp('MID',v,i)),...[1,1,1].map((v,i)=>sp('FWD',v,i))];
  const {xi,pt}=besteElftal(l), n=k=>xi.filter(p=>p.p===k).length;
  assert.equal(xi.length,11); assert.equal(n('GKP'),1); assert.ok(n('DEF')>=3&&n('MID')>=2&&n('FWD')>=1);
  assert.equal(pt,xi.reduce((t,p)=>t+p.pt,0)); assert.equal(pt,9+(8+7+6+5)+(9+9+2+2+2)+1);
});
test('sleutel en netto score',()=>{
  assert.equal(paarsleutel(2,'1'),'1-2'); assert.equal(netto({punten:60,straf:8}),52); assert.equal(netto({punten:60}),60);
});
test('GW16: prijzen uit de echte picks',{skip:!D.archief.gameweeks['16']},()=>{
  const P=maakRegels(D).prijzen(16);
  assert.deepEqual(P.coach.win,[JUSTIN]); assert.equal(P.coach.rij[0].v,0);
  assert.equal(P.elftal.pt,113); assert.equal(P.elftal.rij.find(r=>r.e===ROY).v,7);
  assert.equal(P.muur.rij[0].v,39); assert.equal(P.gok.win.length,2); assert.equal(P.transfer.rij[0].v,9);
});
test('beker: 10 managers, voorronde en een vaste tegenstander in de kwartfinale',{skip:maakRegels(D).es(16).length!==10},()=>{
  const B=maakRegels(D).beker(), [vr]=B.rondes, e=vr[0].a, weg=B.weg(e);
  assert.deepEqual(B.rondes.map(r=>r.length),[2,4,2,1]);
  assert.equal(weg.length,4); assert.equal(weg[1].wie.length,1);
  assert.ok(![vr[0].a,vr[0].b].includes(weg[1].wie[0]),'je speelt niet nog eens tegen je voorronde');
});
test('voorlopige gameweek telt niet mee in records en seizoen',()=>{
  const V=structuredClone(D), g=String(Math.max(...Object.keys(V.archief.gameweeks).map(Number)));
  V.archief.gameweeks[g].voorlopig=true; const R=maakRegels(V);
  assert.ok(!R.gws.includes(+g)); assert.ok(R.records().every(r=>r.wie.every(w=>w.g!==+g)));
});
test('bijna-record noemt managers, geen rijen',()=>{
  for(const r of maakRegels(D).records()) if(r.bijna) for(const e of r.bijna.wie) assert.equal(typeof e,'string');
});
