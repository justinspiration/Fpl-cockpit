import test from 'node:test';
import assert from 'node:assert/strict';
import {basisVan,archiefSom,leagueNu,invloed,fase,kandidaten,bandkeuze} from '../scripts/cockpit_reken.mjs';

const P=['GKP','DEF','DEF','DEF','MID','MID','MID','MID','FWD','FWD','FWD','GKP','DEF','DEF','FWD'];
const ploeg=(e,cap,straf=0,van=0)=>({e:String(e),chip:null,straf,w:[],p:P.map((_,i)=>[i+1+(i===10?van:0),i>10?0:i===cap?2:1,i===cap?1:0,i===9?1:0])});
const spelers=Object.fromEntries([...P,'x'].map((_,i)=>[i===15?111:i+1,{n:'S'+(i+1),t:'ARS',p:P[i]||'FWD',pt:i===8?10:i===15?6:2,min:90}]));
const feed=(st=2)=>({gw:3,klaar:false,ploegen:[ploeg(1,8),ploeg(2,0,4,100)],spelers,wedstrijden:[{id:1,h:'ARS',a:'CHE',st,min:45}]});
const rijen=[{entry:1,team:'Ik',ik:true,totaal:100,gw:0},{entry:2,team:'Hij',ik:false,totaal:110,gw:0}];

test('basis: totaal met of zonder de lopende week, met of zonder strafpunten',()=>{
  assert.equal(basisVan({totaal:100,gw:0},null,100),100);
  assert.equal(basisVan({totaal:140,gw:40},null,100),100);
  assert.equal(basisVan({totaal:136,gw:40},{straf:4},100),100);
  assert.equal(basisVan({totaal:140,gw:40},null,null),100);
  const A={gameweeks:{1:{managers:[{entry:1,punten:60}]},2:{managers:[{entry:1,punten:40}]}}};
  assert.equal(archiefSom(A,1,3),100); assert.equal(archiefSom(A,2,3),null);
});
test('de league nu: plek voor en na, strafpunten eraf',()=>{
  const s=leagueNu(feed(),rijen,null,null), ik=s.find(m=>m.ik), hij=s.find(m=>!m.ik);
  assert.equal(ik.nu,10*2+10*2); assert.equal(ik.totaal,140); assert.equal(hij.nu,2*2+8*2+10+6-4); assert.equal(hij.totaal,142-0);
  assert.equal(ik.was,2); assert.equal(s[0].team,'Hij');
});
test('invloed: band en unieke spelers, alleen waar het verschil maakt',()=>{
  const l=invloed(leagueNu(feed(),rijen,null,null)), van=id=>l.find(x=>x.id===id);
  assert.equal(van(9).d,10); assert.equal(van(111).d,-6); assert.equal(van(111).heeft,1); assert.equal(van(3),undefined);
});
test('fase van de speelronde',()=>{
  assert.equal(fase(feed(0)),'voor'); assert.equal(fase(feed(1)),'bezig'); assert.equal(fase(feed(2)),'klaar');
  assert.equal(fase({wedstrijden:[{st:2},{st:0}]}),'tussen'); assert.equal(fase({wedstrijden:[]}),'voor');
});
test('aanvoerder: beste, veilige en durfkeuze',()=>{
  const s=(n,xp,tien,extra={})=>({n,t:'X',p:'MID',status:'a',gw:{20:xp},kansen:{20:{tien}},...extra});
  const xi=[s('Gibbs',6.2,27),s('Haaland',5.5,14),s('Groß',5,20),s('Weg',9,50,{status:'i'}),s('Doel',7,0,{p:'GKP'})];
  const r=Array.from({length:4},(_,i)=>({ik:false,squad:[{n:'Haaland',t:'X'},i<1?{n:'Gibbs',t:'X'}:{n:'Doel',t:'X'}]}));
  const k=kandidaten(xi,20,[...r,{ik:true,squad:[{n:'Groß',t:'X'}]}],xi), b=bandkeuze(k);
  assert.deepEqual(k.map(x=>x.p.n),['Gibbs','Haaland','Groß']); assert.equal(k[1].band,3); assert.equal(k[2].heeft,0);
  assert.equal(b.beste.p.n,'Gibbs'); assert.equal(b.veilig.p.n,'Haaland'); assert.equal(b.inlopen.p.n,'Groß');
  assert.equal(bandkeuze([]),null);
});
