/* De meter op de pagina hoort dezelfde uitkomsten te geven als naspelen.py en de regels van FPL. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {drempelkans,speel,teamscore,bandkans,maakMeter,liveMeter,standVan,weekwaarde,waardeLater} from '../scripts/cockpit_meter.mjs';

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
test('een speler scoort altijd hele punten, anders klopt 10 of meer niet',()=>{
  const S=speel(M,[8,13,20],3000); for(const i of [8,13,20]) assert.ok(S.P[i].every(v=>Number.isInteger(v)));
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
  for(const k of ['win','laatst','een','drie','onder']) assert.ok(r[k]>=0&&r[k]<=1);
  assert.ok(r.een<.34&&r.een>.05); assert.ok(l.een<r.een&&l.onder>r.onder); assert.equal(l.win,r.win); assert.ok(als.win>r.win&&als.deel<1);
  assert.deepEqual(maakMeter(M,[],5000).bereken(M.teams[0]),r);          // zelfde vraag, zelfde antwoord
});

test('rivalen: elk mogelijk team telt even zwaar en een verbruikte chip kost later punten',()=>{
  const t=M.teams[1], zelf={elf:t.elf,bank:t.bank,vice:t.vice,chip:null,kost:0}, zet=scen=>maakMeter({...M,teams:[M.teams[0],{...t,scen},M.teams[2]]},[],6000);
  const een=zet([zelf]), gewoon=maakMeter(M,[],6000), bb=zet([zelf,{...zelf,chip:'bboost',kost:10}]), a=een.riv[0], b=bb.riv[0], d=b.score.map((v,k)=>v-a.score[k]);
  assert.deepEqual(een.bereken(M.teams[0]),gewoon.bereken(M.teams[0]));    // een scenario met zijn eigen team verandert niets
  assert.ok(Math.abs(gem([...d.slice(0,3000)]))<.6); assert.ok(gem([...d.slice(3000)])>8);
  assert.equal(b.score[10]-b.eind[10],0); assert.equal(b.score[5000]-b.eind[5000],10);
});

/* Tijdens de gameweek. */
const feed=(st,min,sh=0,sa=0,pt={})=>({gw:20,wedstrijden:[{h:'A',a:'B',st,min,sh,sa}],ploegen:M.teams.map(t=>({e:String(t.entry),chip:null,straf:0,w:[],p:[...t.elf,...t.bank].map((id,i)=>[id,i<11?1:0,id===t.cap?1:0,id===t.vice?1:0])})),
  spelers:Object.fromEntries(Object.entries(M.spelers).map(([id,s])=>[id,{n:'S'+id,t:s[0],p:s[1],pt:pt[id]??(st?1:0),min:st?min:0,op:[],vb:[]}]))});
test('live: voor de aftrap gelijk aan vooraf, na afloop ligt alles vast, daartussen loopt het mee',()=>{
  const ids=[1,3,8,13,20], a=speel(M,ids,4000,7), b=speel(M,ids,4000,7,standVan(feed(0,0))); ids.forEach(i=>assert.ok(Math.abs(gem(a.P[i])-gem(b.P[i]))<.05));
  const k=speel(M,ids,500,7,standVan(feed(2,90,1,0,{8:9}))); assert.ok(k.P[8].every(x=>x===9)); assert.ok(k.P[3].every(x=>x===1)); assert.ok(k.K[3].every(x=>x===1));
  const r=liveMeter(M,feed(2,90,0,0,{8:30}),500); assert.equal(r.win,1); assert.equal(r.laatst,0);
  const m=[10,45,80].map(min=>gem(speel(M,[8],4000,7,standVan(feed(1,min,0,0,{8:1}))).P[8])); assert.ok(m[0]>m[1]&&m[1]>m[2]&&m[2]>.7);
});
test('live: clean sheet kan nog weg, en wie gewisseld is scoort niets meer',()=>{
  const f=feed(1,70,0,0,{3:6}), S=speel(M,[3],6000,7,standVan(f)); assert.ok(S.P[3].some(x=>x===2||x===1)&&gem(S.P[3])<6.6);
  f.spelers[3].min=50; f.spelers[3].pt=1; assert.ok(speel(M,[3],500,7,standVan(f)).P[3].every(x=>x===1));
  const g=feed(1,70); g.ploegen.pop(); assert.equal(liveMeter(M,g,100),null);
});

/* Wat een wissel op de lange termijn doet. */
test('weekwaarde: beste elf binnen de regels, band en bank',()=>{
  const r=(p,...x)=>x.map(v=>({p,x:v})), ploeg=[...r('GKP',4,3),...r('DEF',5,4,3,2,1),...r('MID',8,7,6,5,1),...r('FWD',6,2,1)];
  // 4 | 5 4 3 | 8 7 6 5 | 6 en dan de beste twee van 2, 2, 1, 1; band 8; rest van de bank
  assert.ok(Math.abs(weekwaarde(ploeg)-(4+12+26+6+2+2+8+.03*3+.12*3))<1e-9);
});
test('de vuistregel volgt de volledige berekening van planner.py',()=>{
  const G=JSON.parse(readFileSync(new URL('./gegevens_later.json',import.meta.url))), ploeg=ids=>ids.map(i=>({p:G.spelers[i][0],gw:Object.fromEntries(G.weken.map((g,n)=>[g,G.spelers[i][1][n]]))}));
  const a=G.teams.map(([ids,geld,vrij])=>waardeLater(ploeg(ids),G.weken,geld,vrij)), b=G.teams.map(t=>t[3]), ga=gem(a), gb=gem(b);
  const s=(x,gx,y,gy)=>x.reduce((t,v,i)=>t+(v-gx)*(y[i]-gy),0), r=s(a,ga,b,gb)/Math.sqrt(s(a,ga,a,ga)*s(b,gb,b,gb)), fout=gem(a.map((v,i)=>Math.abs(v-ga-b[i]+gb)));
  assert.ok(r>.8,`samenhang ${r}`); assert.ok(fout<1.2,`gemiddeld ${fout} punt ernaast`);
  const [ids,geld,vrij]=G.teams[0], w=(g,v,k=G.weken)=>waardeLater(ploeg(ids),k,g,v);
  assert.ok(w(geld+1,vrij)>w(geld,vrij)); assert.ok(w(geld,4)>w(geld,3)&&w(geld,2)>w(geld,1)); assert.equal(w(geld,2,[]),0);
});
test('de kans bij het plan is die van de volledige naspeling',()=>{
  const m=maakMeter({...M,een:.1},[],5000); assert.ok(Math.abs(m.bereken(M.teams[0]).een-.1)<.006); assert.equal(m.bereken(M.teams[0]).win,maakMeter(M,[],5000).bereken(M.teams[0]).win);
});
test('wie niets verwacht speelt niet en wordt vervangen',()=>{
  const S={n:1,P:{},K:{}}, t=M.teams[0]; [...t.elf,...t.bank].forEach(i=>{ S.P[i]=[i]; S.K[i]=[1]; }); delete S.P[10]; delete S.K[10];
  assert.equal(teamscore(M,S,t)[0],t.elf.reduce((a,b)=>a+b,0)+8-10+7);
});

/* Alle teams naast elkaar, voor de pagina Data. */
test('kansen van iedereen: elke kolom telt op tot 100%, jij gelijk aan de balk, rivalen zoals de volledige naspeling',()=>{
  const T=M.teams.map((t,i)=>({...t,een:[.2,.5,.3][i]})), m=maakMeter({...M,teams:T,een:.2},[],5000), a=m.alle(T[0]), b=m.bereken(T[0]);
  for(const k of ['win','laatst','een','onder']) assert.ok(Math.abs(a.reduce((s,u)=>s+u[k],0)-1)<1e-6,k);
  for(const k of ['win','laatst','een','onder','gem']) assert.ok(Math.abs(a[0][k]-b[k])<.002*(k==='gem'?10:1),k);
  a.forEach((u,i)=>assert.ok(Math.abs(u.een-T[i].een)<.012,`${i}: ${u.een}`));
  const l=m.alle(T[0],{later:30}); assert.ok(l[0].een<a[0].een&&l[1].een>a[1].een&&l[1].win===a[1].win);
  const r=liveMeter({...M,teams:T,een:.2},feed(2,90,0,0,{8:30}),500,m.ijk); assert.ok(Math.abs(r.alle[0].win-1)<1e-9); assert.equal(r.alle.length,3); assert.ok(Math.abs(r.alle[0].een-r.een)<.002);
});

test('top 3: telt op tot drie plekken en is gelijk aan de volledige naspeling',()=>{
  const drie=[.35,.8,.75,.6,.5], T=[M.teams[0],...[1,2,1,2].map((j,i)=>({...M.teams[j],entry:10+i}))].map((t,i)=>({...t,een:[.08,.35,.3,.15,.12][i],drie:drie[i]}));
  const V={...M,teams:T,een:.08,rest:{m:[1000,1030,1025,1015,1010],c:T.map((_,i)=>T.map((_,j)=>i===j?900:0))}}, m=maakMeter(V,[],5000), a=m.alle(T[0]), b=m.bereken(T[0]);
  a.forEach((u,i)=>assert.ok(Math.abs(u.drie-drie[i])<.001,`${i}: ${u.drie}`)); assert.ok(Math.abs(b.drie-.35)<.001&&b.drie>b.een);
  const v=b.voor; assert.equal(Object.keys(v).length,4); assert.ok(v[10]<v[12]&&v[12]<v[13]&&Object.values(v).every(x=>x>b.een&&x<1));       // van een sterkere rivaal win je minder vaak
  assert.ok(m.bereken(T[0],{later:20}).drie<b.drie-.03); assert.ok(Math.abs(maakMeter({...V,een:null,teams:T.map(({drie,een,...t})=>t)},[],3000).alle(T[0]).reduce((s,u)=>s+u.drie,0)-3)<1e-6);
});
