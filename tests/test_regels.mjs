import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

import html from './sjabloon.mjs';
const js = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n');
// Alleen de productie-functies laden, zonder browseropstart en netwerk.
const namen = ['vrijeTransfers','hitKosten','squadInGW','transferSaldo','herordenBank',
  'geplandeTransfers','transferRoutes','inzet','somGW','verkoopPrijsVan'];
const code = namen.map(naam=>{
  const start = js.indexOf('function '+naam+'(');
  assert.notEqual(start,-1,naam);
  const regel = js.slice(start,js.indexOf('\n',start)).trimEnd();
  return regel.endsWith('}') ? regel : js.slice(start,js.indexOf('\n}',start)+2);
}).join('\n')+'\n'+js.match(/const blijftVast=.*\n/)[0].replace('const','var')
  +js.match(/const teVeelAchter=[\s\S]*?;\n/)[0].replace('const','var');

function team(){
  const pos='GKP DEF DEF DEF DEF MID MID MID MID FWD FWD GKP DEF MID FWD'.split(' ');
  const spelers=pos.map((p,i)=>({id:i+1,n:'P'+i,p,t:i<2?'A':'C'+i,c:5,slot:i+1,
    cpmin:90,status:'a',gw:{4:i===1?10:3}}));
  const doel={...spelers[2],id:16,t:'A',gw:{4:9},c:5.8};
  const ctx=vm.createContext({
    D:{gw:4,alle_gws:[4,5,6,7,8,9],entry:{vrij:2},db:[...spelers,doel]},
    PLAN:{transfers:{},chips:{}},WISSELS:{},BAND:{},PLANGW:4,ENKEL:true,
    basisSelectie:()=>spelers,projVanaf:p=>p.gw[4],budgetIn:()=>2,
    posDrempel:()=>1,voldoetVloer:()=>true,VASTE_SPELERS:[]
  });
  vm.runInContext(code,ctx);
  return ctx;
}
const zet={uit:3,in:16,c_uit:5,c_in:5.5};
for(const chip of ['Free Hit','Wildcard']){
  test(chip+' geeft geen hit en houdt het aantal vrije transfers gelijk',()=>{
    const c=team();
    c.PLAN.chips[4]=chip;
    c.PLAN.transfers[4]=[zet,{uit:4,in:17},{uit:5,in:18}];
    assert.equal(c.hitKosten(4),0);
    assert.equal(c.vrijeTransfers(5),2);
    assert.equal(c.squadInGW(4)[2].id,16);
    assert.equal(c.transferSaldo(4),-.5);
    assert.equal(c.squadInGW(5)[2].id,chip==='Free Hit'?3:16);
    assert.equal(c.transferSaldo(5),chip==='Free Hit'?0:-.5);
  });
}
test('maximaal vijf, vier punten per extra transfer',()=>{
  const c=team();
  assert.equal(c.vrijeTransfers(9),5);
  c.PLAN.transfers[4]=[zet,zet,zet,zet];
  assert.equal(c.hitKosten(4),8);
  assert.equal(c.vrijeTransfers(5),1);
});
test('Free Hit herstelt eerder gekochte speler en zijn bank',()=>{
  const c=team();
  c.PLAN.transfers[4]=[zet];
  c.PLAN.chips[5]='Free Hit';
  c.PLAN.transfers[5]=[{uit:16,in:3,c_uit:5.6,c_in:5}];
  assert.equal(c.squadInGW(5)[2].id,3);
  assert.equal(c.squadInGW(6)[2].id,16);
  assert.equal(c.transferSaldo(6),-.5);
});
test('transferRoutes telt keeper en verdedigers van dezelfde club samen',()=>{
  const c=team();
  assert.equal(c.transferRoutes(4,1).enkel.length,0);
  c.D.db[0].t='B';
  const opties=c.transferRoutes(4,1).enkel;
  assert.ok(opties.length>0);
  assert.equal(opties[0].in.id,16);
});
test('transferRoutes verkoopt een vaste speler niet, tenzij hij uitvalt',()=>{
  const c=team(); c.D.db[0].t='B'; c.VASTE_SPELERS.push('p2');
  assert.ok(c.transferRoutes(4,1).enkel.every(r=>r.uit.id!==3));
  c.D.db[2].status='i';
  assert.ok(c.transferRoutes(4,1).enkel.some(r=>r.uit.id===3));
});
