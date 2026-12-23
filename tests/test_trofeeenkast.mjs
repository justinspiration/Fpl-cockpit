import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import html from './sjabloon.mjs';

// Rekenwerk van de trofeeënkast (PR 11, spec §11), los uit de template geladen.
const js = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n');
const code = ['awTrofeeStand','awHalf','awKastZin'].map(naam=>{
  const start = js.indexOf('function '+naam+'(');
  assert.notEqual(start,-1,naam+' niet gevonden in de template');
  const regel = js.slice(start,js.indexOf('\n',start)).trimEnd();
  return regel.endsWith('}') ? regel : js.slice(start,js.indexOf('\n}',start)+2);
}).join('\n');
const c = vm.createContext({AWTROFEE:{transfer:['Gouden Handel','Miskoop'],score:['Weekkoning','De Rode Lantaarn'],gok:['De Gouden Gok','Kuddedier'],bonus:['Bonusbaron','Bonusloos']}});
vm.runInContext(code,c);
const gewoon = x => JSON.parse(JSON.stringify(x));
test('profiel opent de gekozen plank, overzicht herstelt de vitrine', ()=>{
  const start = js.indexOf('k.querySelectorAll("[data-arnaarkast]")');
  const handler = js.slice(start,js.indexOf('\n  const wd=',start));
  const knop = {dataset:{arnaarkast:'7',tkprofiel:''}};
  const ctx = vm.createContext({
    k:{querySelectorAll:()=>[knop]}, AWALLEEN:true, AWBLAD:'arena', TKWEER:'vitrine',
    arHerteken(){}, zetBlad(){assert.fail('awards.html gaat via awNaar')}, awNaar(b,s){ctx.AWBLAD=b+'/'+s}, arRustig:()=>true,
    $:sel=>({scrollIntoView:opt=>{ctx.doel=sel; ctx.blok=opt.block}})
  });
  vm.runInContext(handler,ctx);
  knop.onclick({stopPropagation(){}});
  assert.equal(ctx.TKWEER,'galerij');
  assert.equal(ctx.ARKAST,'7');
  assert.equal(ctx.doel,'.tk-plank[aria-current]');
  delete knop.dataset.tkprofiel;
  assert.equal(ctx.AWBLAD,'seizoen/kast');
  ctx.AWBLAD='week';
  knop.onclick({stopPropagation(){}});
  assert.equal(ctx.AWBLAD,'seizoen/kast');
  assert.equal(ctx.TKWEER,'vitrine');
  assert.equal(ctx.doel,'#arkast');
  assert.equal(ctx.blok,'start');
});
const cat = (sleutel,w,v,extra={}) => ({sleutel,winnaar:{entries:w},verliezer:{entries:v},...extra});

test('houders naar rato, alleen definitieve gameweeks', ()=>{
  const G = {
    1:{categorieen:[cat('score',[1],[3]), cat('onbekend',[9],[9])]},
    2:{categorieen:[cat('score',['1','2'],[3]), cat('gok',[2],[3],{gelijk:true})]},
    3:{voorlopig:true,categorieen:[cat('score',[2],[3])]},
  };
  const s = gewoon(c.awTrofeeStand(G));
  assert.deepEqual(s.gws,[1,2]);
  assert.deepEqual(s.k.score.w,[{e:'1',n:1.5,gws:[1,2],laatst:2},{e:'2',n:0.5,gws:[2],laatst:2}]);
  assert.deepEqual(s.k.score.v,[{e:'3',n:2,gws:[1,2],laatst:2}]);
  assert.equal(s.k.onbekend,undefined);
  assert.deepEqual(s.k.gok,{w:[],v:[]});
});
test('gelijk aantal: wie hem het laatst pakte houdt hem', ()=>{
  const s = gewoon(c.awTrofeeStand({1:{categorieen:[cat('bonus',[5],[6])]},2:{categorieen:[cat('bonus',[4],[6])]}}));
  assert.deepEqual(s.k.bonus.w.map(r=>r.e),['4','5']);
});
test('aandelen per week blijven te onderscheiden', ()=>{
  assert.equal(c.awHalf(4.5),'4½'); assert.equal(c.awHalf(0.5),'½'); assert.equal(c.awHalf(3),'3');
  assert.equal(c.awHalf(1/3),'0,33'); assert.equal(c.awHalf(2.8),'2,8'); assert.equal(c.awHalf(1/9),'0,11');
});
test('verhaalzin', ()=>{
  const naam = e=>e, t = sl=>({score:'Weekkoning',bonus:'Bonusbaron',gok:'De Gouden Gok'})[sl];
  assert.equal(c.awKastZin({score:'A',bonus:'A',gok:'B'},'B',naam,t,12),'A houdt 2 van de 12 trofeeën vast. Jij hebt er 1: De Gouden Gok.');
  assert.equal(c.awKastZin({score:'A',bonus:'A',gok:'B'},'A',naam,t,12),'Jij houdt 2 van de 12 trofeeën vast: Weekkoning en Bonusbaron.');
  assert.equal(c.awKastZin({score:'A',gok:'B',bonus:null},'C',naam,t,12),'A en B houden er elk 1 van de 12 vast. Jij hebt er nog geen.');
  assert.equal(c.awKastZin({score:'A',bonus:'A',gok:'B'},null,naam,t,12),'A houdt 2 van de 12 trofeeën vast.');
  assert.equal(c.awKastZin({score:null},null,naam,t,12),'');
});

test('alleen winst voor Gouden Handel, alleen verlies voor Miskoop',()=>{
  const gw=(a,b)=>({categorieen:[{sleutel:'transfer',winnaar:{entries:[1],waarde:a},verliezer:{entries:[2],waarde:b}}]});
  const t=gewoon(c.awTrofeeStand({1:gw(6,2),2:gw(3,0),3:gw(0,-2),4:gw(-1,-3)})).k.transfer;
  assert.deepEqual(t.w[0].gws,[1,2]);
  assert.deepEqual(t.v[0].gws,[3,4]);
});
