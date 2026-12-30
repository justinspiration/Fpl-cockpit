import test from 'node:test';
import assert from 'node:assert/strict';
import {uitArchief,meegenomen,reken,formatie,gelijk,profiel,laatsteWeken,telNaam,opVolgorde,haal,verschillen,daden,weekUit} from '../scripts/next_teams.mjs';

const P=['GKP','DEF','DEF','DEF','MID','MID','MID','MID','FWD','FWD','FWD','GKP','DEF','DEF','FWD'];
const man=(entry,o={})=>({entry,chip:null,straf:0,vice:5,picks:P.map((p,i)=>({id:i+1,n:'S'+(i+1),t:i%2?'ARS':'CHE',p,basis:i<11,cap:i===8,pt:i,min:90})),...o});
const som=t=>t.p.reduce((n,p)=>n+p[1],0);

test('archief: aanvoerder, Triple Captain en Bench Boost krijgen de juiste factor',()=>{
  assert.equal(som(uitArchief(man(1)).ploeg),12); assert.equal(som(uitArchief(man(1,{chip:'3xc'})).ploeg),13); assert.equal(som(uitArchief(man(1,{chip:'bboost'})).ploeg),16);
  const n=uitArchief(man(1,{chip:'3xc',straf:8}),true); assert.equal(som(n.ploeg),12); assert.equal(n.ploeg.straf,0); assert.equal(n.ploeg.chip,null); assert.equal(n.spelers[15].pt,0);
});
test('na een Free Hit neemt iemand het team van de week daarvoor mee',()=>{
  const G={gameweeks:{14:{managers:[man(1)]},15:{managers:[man(1,{chip:'freehit'})]}}};
  assert.equal(meegenomen(G,'1',16).gw,14); assert.equal(meegenomen(G,'2',16),null);
});
test('stand telt band en strafpunten mee; verwachte eindstand telt alleen de resterende speeltijd',()=>{
  const {ploeg,spelers}=uitArchief(man(1,{straf:4})), xp=Object.fromEntries(P.map((_,i)=>[i+1,3]));
  const fx=st=>[{id:1,h:'ARS',a:'CHE',st,min:st===1?45:st===2?90:0}], bron=st=>({spelers,wedstrijden:fx(st)});
  const k=reken(ploeg,bron(2),xp); assert.equal(k.nu,55+8-4); assert.equal(k.eind,k.nu); assert.equal(k.verwacht,36-4); assert.equal(k.speelt+k.straks,0);
  const n=reken(ploeg,bron(1),xp); assert.equal(n.speelt,11); assert.equal(n.eind,n.nu+18); assert.equal(formatie(n.xi),'3-4-3');
  const s=reken(ploeg,bron(0),null); assert.equal(s.straks,11); assert.equal(s.verwacht,null); assert.equal(s.eind,null);
  assert.equal(reken(ploeg,{spelers,wedstrijden:[]},xp).lijst[0].st,'geen');
});
test('voorlopige bonus telt mee in de verwachting, niet in de stand',()=>{
  const {ploeg,spelers}=uitArchief(man(1)); spelers[1].vb=[[1,3]];
  const t=reken(ploeg,{spelers,wedstrijden:[{id:1,h:'ARS',a:'CHE',st:2}]},{}); assert.equal(t.eind-t.nu,3);
});
test('verschillen: zelfde speler met een andere factor telt wel als verschil',()=>{
  const bron=x=>({spelers:x.spelers,wedstrijden:[]}), a=uitArchief(man(1)), b=uitArchief(man(2,{picks:man(2).picks.map(p=>({...p,cap:p.id===10}))}));
  const z=gelijk(reken(a.ploeg,bron(a),null),reken(b.ploeg,bron(b),null)); assert.equal(z.has(1),true); assert.equal(z.has(9),false); assert.equal(z.has(10),false); assert.equal(z.has(12),false);
});
test('profiel: aanvoerders, transfers en chips per seizoenshelft',()=>{
  const G={gameweeks:{1:{managers:[man(1,{chip:'bboost'})]},2:{managers:[man(1)]}}}, ploeg={chip:'3xc',p:uitArchief(man(1)).ploeg.p.map(p=>p[0]===1?[99,1,0,0]:p)};
  const q=profiel(G,'1',3,ploeg); assert.equal(q.caps[9],2); assert.deepEqual(q.erin,[99]); assert.deepEqual(q.eruit,['S1']); assert.deepEqual(q.over,['freehit','wildcard']);
  assert.equal(profiel(G,'1',20,null).over.length,4); assert.equal(profiel(G,'1',3,null).erin,null);
  assert.deepEqual(laatsteWeken(G,3,3),[{g:1,pt:2,min:90},{g:2,pt:2,min:90}]);
});
test('opbouw in vaste volgorde, met enkelvoud en meervoud',()=>{
  assert.equal(telNaam('goals_scored',1),'1 doelpunt'); assert.equal(telNaam('goals_scored',2),'2 doelpunten'); assert.equal(telNaam('clean_sheets',1),'Nul gehouden'); assert.equal(telNaam('iets',1),'Overig');
  assert.deepEqual(opVolgorde([['bonus',1,1],['iets',1,1],['minutes',90,2]]).map(x=>x[0]),['minutes','bonus','iets']);
});
test('een onvolledig antwoord van de server wordt geweigerd',async t=>{
  t.mock.method(globalThis,'fetch',async()=>Response.json({gw:17,ploegen:[{p:[[1,1,0,0]]}],wedstrijden:[],spelers:{}}));
  await assert.rejects(haal(0,async()=>({url:'x',sleutel:'y'})),/Onvolledig/);
});

test('verschil: alleen spelers die de ander niet of lichter heeft, samen precies het scoreverschil',()=>{
  const p=(id,x,pt,st='na')=>({id,x,pt,st});
  const a={lijst:[p(1,2,10),p(2,1,3),p(3,1,6),p(9,0,8)]}, b={lijst:[p(1,1,10),p(2,1,3),p(4,1,2),p(5,1,0,'straks')]};
  const v=verschillen(a,b), s=t=>t.lijst.reduce((n,q)=>n+q.x*q.pt,0);
  assert.deepEqual(v.a.map(q=>[q.id,q.netto,q.deels]),[[1,1,true],[3,1,false]]);
  assert.deepEqual(v.b.map(q=>q.id),[4,5]);
  assert.equal(v.pa-v.pb,s(a)-s(b));
});

test('daden: telt door over twee wedstrijden in één week',()=>{
  assert.deepEqual(daden({op:[[1,[['goals_scored',1,4],['minutes',90,2]]],[2,[['goals_scored',2,8],['yellow_cards',1,-1]]]]}),{goal:3,assist:0,rood:0,geel:1});
  assert.equal(daden({}).goal,0);
});

test('na de deadline nooit een oud team tonen zolang het echte onderweg is, wel als ophalen mislukt',async()=>{
  const {maakTeams}=await import('../scripts/next_teams.mjs'), {readFileSync}=await import('node:fs');
  const D=structuredClone(JSON.parse(readFileSync(new URL('../data/awards.json',import.meta.url)))), gw=Math.max(...Object.keys(D.archief.gameweeks).map(Number))+1;
  D.gw=gw; D.deadline_utc=new Date(Date.now()-36e5).toISOString();
  globalThis.scrollY=0; globalThis.document={addEventListener(){},hidden:false,getElementById:()=>null,querySelectorAll:q=>q==='[data-nxgw]'?[{dataset:{nxgw:String(gw)}}]:[],querySelector:()=>null}; globalThis.localStorage={};
  const [a,b]=D.archief.gameweeks[gw-1].managers.map(m=>String(m.entry)), klok=globalThis.setTimeout;
  const T=maakTeams({D,esc:String,knop:(d,h)=>`<button>${h}</button>`,N:String,isIk:()=>false,shirtKleur:()=>({hoofd:'',acc:'',tekst:''}),kruis:'',config:async()=>{ throw Error('stuk'); }});
  assert.equal(T.lees(a,b,gw),null); assert.equal(T.wacht(gw),true); globalThis.setTimeout=()=>0; try{ await T.ververs(); }finally{ globalThis.setTimeout=klok; }
  assert.equal(T.mislukt(gw),true); assert.equal(T.lees(a,b,gw).van,gw-1);
});

test('de live stand van een duel staat ook buiten de duelpagina, en pas als er gespeeld is',async()=>{
  const {maakTeams}=await import('../scripts/next_teams.mjs'), nu=new Date().toISOString();
  const D={gw:18,deadline_utc:new Date(Date.now()+36e5).toISOString(),archief:{gameweeks:{}},verwacht:{}};
  const ids=[...Array(15).keys()].map(i=>i+1), pos=i=>i===1||i===12?'GKP':i<6?'DEF':i<11?'MID':'FWD';
  const maak=(st,live)=>{ globalThis.localStorage=live?{awTeams:JSON.stringify({op:Date.now(),gw:17,tijd:nu,actief:true,klaar:false,start:null,rijen:[],
    ploegen:[['1',2],['2',1]].map(([e,x])=>({e,chip:null,straf:e==='2'?4:0,p:ids.map((id,k)=>[id,k===0?x:k<11?1:0,k===0?1:0,0])})),
    spelers:Object.fromEntries(ids.map(i=>[i,{n:'S'+i,t:'ARS',p:pos(i),pt:st?2:0,min:st?90:0,op:[],vb:[]}])),wedstrijden:[{id:1,h:'ARS',a:'CHE',k:nu,sh:0,sa:0,min:90,st}]})}:{};
    globalThis.document={addEventListener(){},hidden:false,getElementById:()=>null,querySelectorAll:()=>[],querySelector:()=>null};
    return maakTeams({D,esc:String,knop:()=>'',N:String,isIk:()=>false,shirtKleur:()=>({}),kruis:'',config:async()=>({}),bij(){}}); };
  assert.match(maak(1,true).live('1','2',17,true),/>24-18</); assert.match(maak(1,true).live('1','2',17),/24<\/b><i><\/i><b class="ver"/);
  assert.match(maak(0,true).live('1','2',17,true),/>-</); assert.match(maak(1,false).live('1','2',17,true),/>-</); assert.match(maak(1,false).live('1','2',17),/><\/span>/);
});

test('een week met alle teams: van de server als die er is, anders uit het archief',()=>{
  const live={klaar:false,tijd:'t',actief:true,pt:{1:3,2:8},los:{2:{n:'Doku'}},spelers:{1:{n:'Saka'}},wedstrijden:[],ploegen:[{e:'1',p:[]}]}, archief={gameweeks:{5:{managers:[{entry:1,straf:0,picks:[{id:1,n:'Saka',t:'ARS',p:'MID',pt:4,min:90,cap:true}]}]}}};
  const a=weekUit(live,archief,5); assert.deepEqual([a.opbouw,a.klaar,a.pt[2],Object.keys(a.bron.spelers)],[true,false,8,['1','2']]);
  const b=weekUit(null,archief,5); assert.deepEqual([b.opbouw,b.klaar,b.bron.spelers[1].pt,b.rauw.length],[false,true,4,1]); assert.equal(weekUit(null,archief,6),null);
});
test("gebeurtenis: punten erbij, clean sheet eraf, en speelminuten tellen niet",async()=>{
  const {gebeurtenis,nieuwsZin}=await import("../scripts/next_teams.mjs");
  const b=(op1,op2)=>({gw:18,ploegen:[{e:"1",p:[[1,2,1,0],[2,1,0,0],[3,0,0,0]]}],spelers:{1:{n:"Haaland",t:"MCI",op:[[9,op1]]},2:{n:"Gabriel",t:"ARS",op:[[8,op2]]},3:{n:"Bank",t:"ARS",op:[[8,op2]]}}});
  const nul=[["minutes",60,2],["clean_sheets",1,4]];
  assert.equal(gebeurtenis(b([["minutes",50,1]],nul),b([["minutes",61,2]],nul),"1"),null);
  const g=gebeurtenis(b([],nul),b([["goals_scored",1,4]],nul),"1"); assert.equal(g.som,8); assert.equal(nieuwsZin(g.l[0]),"Haaland scoort");
  const w=gebeurtenis(b([],nul),b([],[["minutes",70,2]]),"1"); assert.equal(w.som,-4); assert.equal(w.l.length,1); assert.equal(nieuwsZin(w.l[0]),"Clean sheet weg: Gabriel");
});
