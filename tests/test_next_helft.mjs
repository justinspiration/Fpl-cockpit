import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {maakRegels} from '../scripts/next_regels.mjs';
import {maakHelft,helftSchermen,oordeel,verdeel,CHIP,HELFT} from '../scripts/next_helft.mjs';
const D=JSON.parse(readFileSync(new URL('../data/awards.json',import.meta.url))), R=maakRegels(D), H=maakHelft(R);
const h={N:e=>'M'+e,foto:(s,e)=>`<img src="${s}/${e}">`,mini:e=>`<i>${e}</i>`,shirt:(n,g)=>`<svg>${n} ${g}</svg>`,esc:x=>String(x),lijstje:l=>l.join(', '),orden:l=>l};

test('de eerste helft loopt tot en met GW19',()=>{ assert.ok(H.L<=HELFT); assert.equal(H.klaar,H.L===HELFT); });
test('het verhaal klopt met de stand',()=>{ for(const e of H.E){ const v=H.verhaal(e), s=R.stand(H.L)[e]; assert.equal(v.tot,s.tot); assert.equal(v.route.at(-1).plek,s.plek); assert.equal(v.capWeken.reduce((t,w)=>t+w.v,0),v.cap.tot); } });
test('een aankoop telt pas vanaf de week waarin hij kwam',()=>{ for(const e of H.E){ const k=H.verhaal(e).koop; if(!k) continue; let t=0; for(const g of H.gws) if(g>=k.g){ const m=R.van(g,e), p=m.picks.find(p=>p.id===k.id&&(p.basis||m.chip==='bboost')); if(p) t+=p.pt*(p.cap?(m.chip==='3xc'?3:2):1); } assert.equal(k.pt,t); } });
test('iedereen krijgt een ander type',()=>{ const t=H.E.map(e=>H.verhaal(e).type); assert.equal(new Set(t).size,H.E.length); assert.deepEqual(verdeel(['a','b'],{muur:{a:2,b:1.9},klok:{a:1.5,b:0}}),{a:'klok',b:'muur'}); });
test('oordeel over een chip',()=>{ assert.equal(oordeel('3xc',9),'goed'); assert.equal(oordeel('3xc',5),'mis'); assert.equal(oordeel('bboost',10),'matig'); assert.equal(oordeel('freehit',-1),'mis'); assert.equal(oordeel('wildcard',0),'matig'); });
test('alle schermen zijn heel, voor iedereen en ook zonder gekozen manager',()=>{
  const c=(entry,chip,winst)=>({entry,chip,winst,gw:4,n:'X',bank:[['Y',5,'ARS']],nieuw:50,oud:40,weken:4,af:true});
  const helft={chips:H.E.slice(1).flatMap((e,i)=>Object.keys(CHIP).map((k,j)=>c(e,k,i*3-j*4))),ex:{}};
  for(const e of [...H.E,null]) for(const d of [{helft},{}]) for(const [bg,html] of helftSchermen(H,e,d,h)){ assert.match(bg,/^#/); assert.doesNotMatch(html,/undefined|NaN|null|\[object/); } });
