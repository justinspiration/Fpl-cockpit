import test from 'node:test'; import assert from 'node:assert/strict';
import {verhaal,inDuel,perTeken,tik,heel,rijtje,TEKENS,rijen,samen,stapel} from '../scripts/next_tijdlijn.mjs';
import {TEKENS as SERVER} from '../supabase/functions/arena-melding/tijdlijn.mjs';
const namen={1:'Justin',2:'Roy',3:'Max',4:'Aron'}, o={N:e=>namen[e],is:e=>e==='1',gw:17}, w={thuis:'NEW',uit:'MCI',st:[1,2]};
test('een goal vertelt wie hem heeft, op de bank had of verkocht, jij vooraan',()=>{
  const v=verhaal({k:'goal',n:'Haaland',c:'MCI',x:1,...w,w:[['3','h',1],['1','h',2],['4','b'],['2','v',16]],a:{p:9,n:'Doku'},aw:[['4','h',1]]},o);
  assert.deepEqual([v.kop,v.sub],['Haaland scoort','NEW 1-2 MCI, assist van Doku']);
  assert.deepEqual(v.wie,[['Goal voor',['1','3'],'goed'],['Op de bank bij',['4'],''],['Verkocht door',['2'],'pijn'],['Assist voor',['4'],'goed']]); assert.deepEqual([...v.cap],['1']);
  assert.equal(verhaal({k:'goal',n:'X',x:2,...w,w:[]},o).kop,'X scoort de 2e'); assert.equal(verhaal({k:'goal',n:'X',x:3,...w,w:[]},o).kop,'Hattrick van X');
  assert.deepEqual(verhaal({k:'goal',n:'X',x:1,...w,w:[],a:{n:'Doku'},aw:[['2','b']]},o).wie,[['Doku: op de bank bij',['2'],'']]);
});
test('de aanvoerder: met de band, met Triple Captain, of niet gespeeld',()=>{
  const v=verhaal({k:'cap',n:'Palmer',pt:9,nb:1,w:[['2','h',2],['1','h',3]]},o); assert.deepEqual([v.kop,v.sub],['Aanvoerder Palmer: 9 punten','De bonus moet nog komen']);
  assert.deepEqual(v.wie.map(x=>x.slice(0,2)),[['18 met de band voor',['2']],['27 met de Triple Captain voor',['1']]]);
  assert.deepEqual(verhaal({k:'cap',n:'Saka',pt:0,dnp:1,w:[['3','h',2,'Wirtz'],['2','h',2]]},o).wie.map(x=>x[0]),['De band gaat naar Wirtz bij','Geen dubbele punten voor']);
});
test('inhalen, uitslag en de stand van de dag, vanuit jou bekeken',()=>{
  const k=d=>verhaal(d,o).kop;
  assert.equal(k({k:'inhaal',e:'1',o:'2',st:[5,3]}),'Jij haalt Roy in'); assert.equal(k({k:'inhaal',e:'2',o:'1',st:[5,3]}),'Roy haalt jou in');
  assert.equal(k({k:'duel',e:'3',o:'4',st:[50,50]}),'Max en Aron spelen gelijk'); assert.equal(k({k:'duel',e:'3',o:'1',st:[51,50]}),'Max wint van jou');
  assert.equal(k({k:'dag',dag:'zaterdag',top:[['3',50],['1',50],['2',4]]}),'Jij en Max staan bovenaan na zaterdag'); assert.equal(k({k:'dag',dag:'zondag',einde:1,top:[['3',50],['1',49]]}),'Max wint GW17');
  assert.equal(k({k:'wis',e:'1',n:'Doku',voor:'Saka',pt:1}),'Doku valt in bij jou'); assert.equal(verhaal({k:'iets nieuws'},o),null);
});
test('het verloop van een duel laat weg wat voor allebei even zwaar telt',()=>{
  const d=(...l)=>({k:'goal',w:l});
  assert.ok(!inDuel(d(['1','h',1],['2','h',1]),'1','2')); assert.ok(inDuel(d(['1','h',2],['2','h',1]),'1','2')); assert.ok(inDuel(d(['1','v',16]),'1','2')); assert.ok(!inDuel(d(['3','h',1]),'1','2'));
  assert.ok(inDuel({k:'inhaal',e:'1',o:'2'},'2','1')); assert.ok(!inDuel({k:'duel',e:'1',o:'3'},'1','2')); assert.ok(inDuel({k:'wis',e:'2'},'1','2')); assert.ok(!inDuel({k:'dag',top:[]},'1','2'));
});
test('reageren: één per persoon, nog een tik haalt hem weg',()=>{
  const r=[['2','lach'],['1','vuur']]; assert.deepEqual(tik(r,'1','lach'),{nieuw:'lach',r:[['2','lach'],['1','lach']]}); assert.deepEqual(tik(r,'1','vuur'),{nieuw:null,r:[['2','lach']]});
  assert.deepEqual(perTeken([['1','klap'],['2','lach'],['3','lach']]),[['lach',['2','3']],['klap',['1']]]);
  assert.deepEqual(TEKENS.map(([k,t])=>[k,t]),Object.entries(SERVER),'app en meldingen kennen dezelfde zes');
});
test('onvolledige antwoorden worden geweigerd',()=>{ assert.ok(!heel({})); assert.ok(!heel({momenten:[{s:'a',d:{},t:'x',r:[]}],weken:[]})); assert.ok(heel({momenten:[],weken:[]})); assert.equal(rijtje(['A','B','C']),'A, B en C'); });
test('één rij per speler per wedstrijd, met alles wat hij deed',()=>{
  const m=(s,t,d,x={})=>({s,t:`2026-12-26T${t}:00Z`,d:{...w,...d},weg:false,r:[],...x}), W=[['1','h',2]];
  const l=rijen([
    m('cap','20:00',{k:'cap',p:9,n:'Haaland',c:'MCI',w:W}), m('g2','19:00',{k:'goal',f:1,p:9,n:'Haaland',c:'MCI',w:W,a:{p:8,n:'Doku'},aw:[['2','v',16]]}),
    m('g1','18:00',{k:'goal',f:1,p:9,n:'Haaland',c:'MCI',w:W}), m('gx','17:30',{k:'goal',f:1,p:9,n:'Haaland',c:'MCI',w:W},{weg:true}),
    m('inh','17:00',{k:'inhaal',e:'1',o:'2'}), m('a','16:00',{k:'goal',f:2,p:7,n:'Niemand',c:'HUL',w:[],a:{p:6,n:'Szoboszlai'},aw:[['1','h',1]]}),
    m('top','15:00',{k:'top',p:5,n:'Saka',c:'ARS',w:W}), m('los','14:00',{k:'top',p:4,n:'Palmer',c:'CHE',w:W})],c=>c==='ARS'&&{f:3,thuis:'ARS',uit:'LEE',st:[2,0]});
  assert.deepEqual(l.map(x=>x.los?.s||x.spelers.map(r=>r.n)),[['Haaland','Doku'],'inh',['Szoboszlai'],['Saka'],'los']);
  const [h,d]=l[0].spelers; assert.deepEqual([h.d,h.weg,h.ms.map(x=>x.s)],[{goals_scored:2},false,['gx','g1','g2','cap']]);
  assert.deepEqual([d.d,d.bij,d.ms.length,d.w],[{assists:1},true,0,[['2','v',16]]],'reageren doe je bij de maker van de goal');
  assert.equal(l[2].spelers[0].bij,false,'heeft niemand de maker, dan reageer je bij de assist');
  assert.equal(rijen([m('x','18:00',{k:'goal',f:1,p:9,n:'H',c:'MCI',w:W},{weg:true})])[0].spelers[0].weg,true);
  assert.deepEqual(samen([{r:[['1','lach'],['2','vuur']]},{r:[['1','klap']]}]),[['1','klap'],['2','vuur']]);
});
test('wissels: één blok bij de deadline, met naam, wildcard en straf',()=>{
  const m=(e,x)=>({s:'ruil:18:'+e,t:'2026-12-29T18:00:00Z',weg:false,r:[],d:{k:'ruil',e,...x}}), een=m('2',{l:[[1,'N.Jackson',2,'Calvert-Lewin']]}), twee=m('1',{l:[[1,'A',2,'B'],[3,'C',4,'D']],straf:4}), wc=m('3',{l:[[1,'A',2,'B'],[3,'C',4,'D']],chip:'wildcard'});
  assert.equal(verhaal(een.d,o).kop,'Roy haalde Calvert-Lewin voor N.Jackson'); const v=verhaal(twee.d,o); assert.deepEqual([v.kop,v.sub],['Jij wisselde 2 keer','B voor A, D voor C, 4 punten straf']);
  assert.deepEqual([verhaal(wc.d,o).kop,verhaal(wc.d,o).sub],['Max speelt de Wildcard','Nieuw: B en D']);
  const l=rijen([een,twee,wc]); assert.equal(l.length,1); assert.equal(l[0].ruil.length,3); assert.ok(inDuel(een.d,'1','2'));
});
test('een melding vindt het nieuwste moment van die speler, ook een assist die bij een goal staat',async()=>{
  const {zoekMoment}=await import('../scripts/next_tijdlijn.mjs'), l=[{s:'a',t:'2026-12-30T20:00:00Z',d:{k:'goal',p:7,a:{p:9}}},{s:'b',t:'2026-12-30T20:30:00Z',d:{k:'goal',p:7}},{s:'c',t:'2026-12-30T20:40:00Z',weg:true,d:{k:'goal',p:7}}];
  assert.equal(zoekMoment(l,'goal',7).s,'b'); assert.equal(zoekMoment(l,'assist',9).s,'a'); assert.equal(zoekMoment(l,'nul',7),null);
});
test('Week vraagt je mening: jouw duel eerst, één keer per speler, en niet opnieuw na een reactie',()=>{
  const m=(s,t,d,r=[],x={})=>({s,t:`2026-12-30T${t}:00Z`,d,r,weg:false,...x}), l=[
    m('dag1','17:00',{k:'dag',top:[['1',9]]}), m('dag2','22:00',{k:'dag',einde:1,top:[['1',9]]}), m('d1','22:01',{k:'duel',e:'2',o:'1',st:[1,0]}), m('d2','22:01',{k:'duel',e:'3',o:'4',st:[1,0]}),
    m('g1','18:00',{k:'goal',p:7,w:[['1','h',1]]}), m('g2','19:00',{k:'goal',p:7,w:[['1','h',1],['2','h',1]]}), m('g3','20:00',{k:'goal',p:8,w:[]},[['2','klap']]), m('weg','21:00',{k:'goal',p:9,w:[]},[],{weg:true}), m('wis','21:00',{k:'wis',e:'1'}), m('cap','21:30',{k:'cap',p:5,w:[['1','h',2]]})];
  const s=(k,w)=>stapel(l,k,w).map(x=>x.s); assert.deepEqual(s('1',false),['d1','dag2','cap','g3','g2']); assert.deepEqual(s('1',true),['d1','d2','dag2','cap','g3'],'tijdens de ronde het nieuwste eerst');
  l[4].r=[['1','lach']]; assert.ok(!s('1',false).includes('g2'),'op zijn andere goal reageerde je al'); assert.deepEqual(stapel(l.slice(4,6),'1',true).map(x=>x.s),['g2'],'live is een tweede goal nieuw'); assert.ok(!s('2',false).includes('g3')); assert.deepEqual(stapel([],'1',true),[]);
});
