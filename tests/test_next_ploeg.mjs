// De teams van iedereen: wissels, plek, opvallende spelers en de vaste keuzes van een seizoen.
import test from 'node:test'; import assert from 'node:assert/strict'; import {readFileSync} from 'node:fs';
import {wissels,plekVan,opvallend,vaste,wisselweken,wisselTotaal,maakPloeg} from '../scripts/next_ploeg.mjs';
import * as teams from '../scripts/next_teams.mjs'; import {maakRegels} from '../scripts/next_regels.mjs';
const p=(id,pos,pt=0,x=1)=>({id,n:'S'+id,t:'ARS',p:pos,pt,x}), t=(e,nu,lijst,cap)=>({e,nu,lijst,cap:lijst.find(q=>q.id===cap)||null});
test('wissels: per positie wie wie verving',()=>{
  assert.deepEqual(wissels([p(1,'FWD'),p(2,'DEF'),p(3,'MID')],[p(3,'MID'),p(4,'DEF'),p(5,'FWD')]).map(x=>x.map(q=>q.id)),[[2,4],[1,5]]); assert.deepEqual(wissels([p(1,'MID')],[p(1,'MID')]),[]);
});
test('plek en wat opvalt',()=>{
  const l=[t('1',60,[p(1,'MID',12,2),p(2,'DEF',9),p(3,'DEF',6,0),p(4,'FWD',1)],1),t('2',60,[p(1,'MID',12,2)],1),t('3',40,[p(1,'MID',12),p(2,'DEF',9,2)],2)];
  assert.deepEqual(['1','2','3'].map(e=>plekVan(l,e)),[1,1,3]);
  const x=opvallend(l,'1'); assert.deepEqual(x.map(q=>[q.k,q.p.id]),[['cap',1],['beste',2],['bank',3],['alleen',4]].filter(q=>q[0]!=='beste')); assert.deepEqual([x[0].n,x[0].van],[2,3]);
});
test('vaste aanvoerders tellen dubbel, opgesteld telt gewoon',()=>{
  const w=[1,2].map(g=>({gw:g,teams:[t('1',0,[p(1,'MID',5,2),p(2,'DEF',1),p(3,'DEF',9,0)],1)]})), v=vaste(w,'1');
  assert.deepEqual([v.caps[0].keer,v.caps[0].pt,v.trouw.map(q=>[q.p.id,q.keer,q.pt])],[2,20,[[1,2,10],[2,2,2]]]); assert.deepEqual(vaste(w,'9'),{caps:[],trouw:[]});
});
const D=JSON.parse(readFileSync(new URL('../data/awards.json',import.meta.url)));
const maak=(D,ik,ronde)=>{ globalThis.document={addEventListener(){},hidden:false,getElementById:()=>null,querySelectorAll:()=>[],querySelector:()=>null,activeElement:null}; globalThis.localStorage={};
  const esc=String, knop=(a,h,k='',x='')=>`<button class="${k}" data-nx="${a}" ${x}>${h}</button>`, N=e=>'M'+e, isIk=e=>e===ik, mini=()=>'';
  const T=teams.maakTeams({D,esc,knop,N,isIk,mini,shirtKleur:()=>({hoofd:'',acc:'',tekst:''}),kruis:'',config:async()=>{ throw Error('stuk'); },bij(){}});
  return {T,P:maakPloeg({D,R:maakRegels(D),T,teams,esc,knop,N,isIk,ik:()=>ik,mini,foto:mini,ronde:()=>ronde,iconen:{kruis:'',links:'',rechts:''}})}; };
test('elk team van elke week en elk tabblad heeft geen gaten',()=>{
  const G=Object.keys(D.archief.gameweeks).map(Number), E=D.archief.gameweeks[G.at(-1)].managers.map(m=>String(m.entry)), {P}=maak(D,E[0],null), heel=(h,w)=>assert.equal(h.match(/.{0,40}(undefined|NaN|\bnull\b|Infinity|\[object).{0,30}/)?.[0]??null,null,w);
  heel(P.lijst(),'lijst'); assert.equal(P.lijst().match(/data-nx="man:/g).length,E.length);
  for(const e of E){ P.kies(e); for(const tab of ['team','wissels','seizoen']){ P.tab(tab); for(const g of tab==='team'?G:[G.at(-1)]){ P.kies(e,g); heel(P.vel(),`${e} ${tab} GW${g}`); } } }
});
test('na de deadline geen oud team alsof het nieuw is: eerst laden, daarna met uitleg',async()=>{
  const X=structuredClone(D), g=Math.max(...Object.keys(X.archief.gameweeks).map(Number))+1; X.gw=g; X.deadline_utc=new Date(Date.now()-36e5).toISOString();
  const {P,T}=maak(X,null,g), e=String(X.archief.gameweeks[g-1].managers[0].entry); P.kies(e); assert.match(P.lijst(),/pl-laad/); assert.match(P.pagina(false),/pl-laad/); assert.match(P.pagina(false),new RegExp(`GW${g}<`));
  document.querySelectorAll=s=>s==='[data-nxgw]'?[{dataset:{nxgw:String(g)}}]:[]; const echt=globalThis.setTimeout; globalThis.setTimeout=()=>0; await T.ververs(); globalThis.setTimeout=echt;
  assert.match(P.lijst(),new RegExp(`niet op te halen. Dit is GW${g-1}`)); assert.doesNotMatch(P.pagina(false),/pl-laad/);
});
test('wissels per week: saldo, wachten op wie nog speelt, en wildcards buiten het totaal',()=>{
  const q=(id,pt,club)=>({...p(id,'MID',pt),t:club}), T={1:[q(1,2,'A')],2:[q(2,9,'B')],3:[q(3,5,'A')],4:[q(4,1,'C')],5:[q(5,0,'D')]}, chip={3:'wildcard',4:'freehit'}, wed=[{h:'D',a:'E',st:0}];
  const week=g=>({klaar:g<5,bron:{wedstrijden:g<5?[]:wed},teams:[{e:'1',chip:chip[g]||null,straf:g===2?4:0,lijst:T[g]}]}), vorig=(e,g)=>g>1?{lijst:T[g===5?3:g-1]}:null;
  const l=wisselweken([1,2,3,4,5],'1',{week,vorig,uitPt:(g,id)=>({2:{1:3},3:{2:8},5:{3:6}})[g]?.[id]});
  assert.deepEqual(l.map(x=>[x.g,x.rijen.map(r=>[r.uit.pt,r.erin.pt,r.saldo])]),[[5,[[6,null,null]]],[4,[]],[3,[[8,5,-3]]],[2,[[3,9,6]]]]);
  const t=wisselTotaal(l); assert.deepEqual([t.aantal,t.saldo,t.straf,t.beste.g,t.slechtste],[2,6,4,2,null]);
});
