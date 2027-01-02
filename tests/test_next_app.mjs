// De awards-app: adressen, kleine rekenhulpjes, en alle schermen voor alle weken en managers zonder gaten in de tekst.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
globalThis.matchMedia=()=>({matches:false}); globalThis.document={addEventListener(){}}; globalThis.localStorage={getItem:()=>null,setItem(){}};
const app=await import('../scripts/next_app.mjs'), regels=await import('../scripts/next_regels.mjs');
const D=JSON.parse(readFileSync(new URL('../data/awards.json',import.meta.url)));

test('oude en nieuwe adressen',()=>{
  const l=h=>{ const {blad,sub}=app.leesAdres(h); return blad+'/'+(sub||''); };
  assert.equal(l(''),'week/'); assert.equal(l('#awblad=overzicht'),'week/'); assert.equal(l('#awblad=Pech%20en%20profiel'),'prijzen/');
  assert.equal(l('#awblad=arena'),'arena/'); assert.equal(l('#awblad=arena/voorspel'),'arena/ronde'); assert.equal(l('#awblad=live'),'live/'); assert.equal(l('#awblad=arena/live'),'live/lijn'); assert.equal(l('#awblad=arena/duel'),'live/nu'); assert.equal(l('#awblad=analyse/transfers'),'analyse/transfers');
  assert.equal(l('#awblad=seizoen/onzin'),'seizoen/');
});
test('rijtjes, plekken en stenen',()=>{
  assert.equal(app.lijstje(['A']),'A'); assert.equal(app.lijstje(['A','B','C']),'A, B en C');
  for(let n=1;n<6;n++) assert.equal(app.plaatsen(n).length,n);
  assert.equal(app.stenen([{pt:5},{pt:3},{pt:-4}],4).length,4); assert.equal(app.stenen([{pt:2}],-3).length,0);
});
const tijdlijn=await import('../scripts/next_tijdlijn.mjs'), teams=await import('../scripts/next_teams.mjs'), ploeg=await import('../scripts/next_ploeg.mjs'), inlog=await import('../scripts/next_inlog.mjs'), toestel=await import('../scripts/next_toestel.mjs'), live=await import('../scripts/next_live.mjs'), duel=await import('../scripts/next_duel.mjs'), hm=await import('../scripts/next_helft.mjs'), stand=await import('../scripts/next_stand.mjs');
/* Doe alsof de eerste helft klaar is, zodat ook die kaart wordt nagelopen. */
const helft={...hm,maakHelft:R=>{ const h=hm.maakHelft(R); return h&&{...h,klaar:true}; }};
const doorloop=(D,ik,dicht=false,extra={})=>{
  let blad='week', sub=null, n=0;
  const a=app.maakApp({D,AWMAN:{},esc:s=>String(s??''),regels,awVs:()=>'',shirtKleur:()=>({hoofd:'#000',acc:'#fff',tekst:'#fff'}),vsAftel:()=>'1d 2u',vsOpSlot:()=>dicht,
    stemRonde:()=>null,stemEigen:k=>k.split('-').includes(ik),stemKeuzes:()=>({}),gw:()=>1,ik:()=>ik,plek:()=>({blad,sub}),posterKlasse:()=>'',stemWacht:()=>false,stemLaadt:()=>false,stemBezig:()=>false,stemJoker:()=>null,meld:()=>null,inlog,toestel,teams,tijdlijn,ploeg,live,duel,helft,stand,stemMod:async()=>({config:async()=>({})}),...extra});
  const niets=()=>'', delen={live:()=>true,league:()=>({gw:1,rijen:[]}),stemPaneel:niets,vorm:niets,kast:niets,szStand:niets,szRecords:niets};
  const kijk=(h,w)=>{ n++; const m=h.match(/.{0,40}(undefined|NaN|\bnull\b|Infinity|\[object).{0,30}/); assert.equal(m&&m[0],null,w); };
  for(const g of a.R.alle){ for(blad of ['week','prijzen']) kijk(a.pagina(g,delen),`${blad} GW${g}`);
    if(a.R.gws.includes(g)) a.schermen(g).forEach(([,h],i)=>kijk(typeof h==='function'?h():h,`Wrapped GW${g} scherm ${i+1}`)); }
  for(const [b,l] of Object.entries(app.SUBS)) for(const [k] of l){ blad=b; sub=k; kijk(a.pagina(a.R.alle.at(-1),delen),b+'/'+k); }
  return n;
};

const ES=regels.maakRegels(D).es(Object.keys(D.archief.gameweeks).map(Number).sort((a,b)=>b-a)[0]);
test('alle schermen kloppen voor elke manager en zonder gekozen team',()=>{ for(const e of [null,...ES]) assert.ok(doorloop(D,e)>20); });
test('ook tijdens een lopende week, na één week en zonder Arena',()=>{
  const lopend=structuredClone(D), g=String(Math.max(...Object.keys(D.archief.gameweeks).map(Number)));
  lopend.archief.gameweeks[g].voorlopig=true; (lopend.arena.duels?.[g]||[]).forEach(d=>d.voorlopig=true); doorloop(lopend,ES[0]);
  const eerste=structuredClone(D); for(const o of [eerste.archief.gameweeks,eerste.awards.gameweeks]) for(const k of Object.keys(o)) if(k!=='1') delete o[k];
  eerste.arena.duels={}; eerste.arena.volgende=null; doorloop(eerste,ES[0]);
  doorloop({...D,arena:{}},ES[0]);
});

test('voorspellingen na de deadline: wie heeft er nu gelijk, met joker en zonder je eigen duel',()=>{
  const st=(entry,paar,keuze,joker=false)=>({entry,paar,keuze,joker}), r={duels:{'1-2':['1','2','g'],'3-4':['3','4','g'],'5-6':['5','6','g']},stemmen:[st('9','1-2','1',true),st('9','3-4','g'),st('9','5-6','5'),st('8','1-2','2',true),st(8,'3-4','3'),st('1','1-2','1'),st('7','1-2','x')]};
  const X=regels.voorspelNu(r,(a)=>({1:[50,40],3:[30,30]})[a]||null);
  assert.deepEqual(X.duels.map(d=>d.uit),['1','g',null]); assert.deepEqual(X.duels[0].wie['1'],[{e:'9',j:true}]);
  assert.deepEqual(X.rij,[{e:'9',p:3,goed:2,van:2,joker:true},{e:'8',p:-2,goed:0,van:2,joker:false}]);
  assert.deepEqual(regels.voorspelNu(null,()=>null),{duels:[],rij:[]});
});
test('de pagina Voorspel na de deadline heeft geen gaten',()=>{ const p=D.arena.volgende?.paren?.filter(x=>x.b); if(p?.length) for(const ik of [null,...ES.slice(0,2)]) assert.ok(doorloop(D,ik,true)>20); });

test('de Arena-stand als het nu afgelopen was',()=>{
  const t=(entry,plek,punten,saldo,voor)=>({entry,plek,punten,saldo,voor,team:'T'+entry}), tab=[t('1',1,6,20,120),t('2',2,3,5,100),t('3',3,3,-5,90),t('4',4,0,-20,80)], paren=[{a:'1',b:'4'},{a:'2',b:'3'}];
  const l=regels.arenaNu(tab,paren,a=>a==='1'?[40,60]:[50,50]); assert.deepEqual(l.map(r=>[r.e,r.plek,r.was,r.punten,r.erbij]),[['1',1,1,6,0],['2',2,2,4,1],['3',3,3,4,1],['4',4,4,3,3]]);
  assert.equal(regels.arenaNu(tab,paren,()=>null),null);
  const g=regels.arenaNu([t('1',1,3,0,50),t('2',2,3,0,50)],[{a:'1',b:'9'}],()=>[1,1]); assert.equal(g,null);
  const h=regels.arenaNu([t('1',1,3,0,50),t('2',2,3,0,50),t('5',3,0,0,10),t('6',4,0,0,10)],[{a:'5',b:'6'}],()=>[1,1],{'2':{'1':{w:1,g:0,v:0}},'1':{'2':{w:0,g:0,v:1}}}); assert.deepEqual(h.slice(0,2).map(r=>r.e),['2','1']);
});

test("twijfels: basis eerst, kleinste kans eerst, geen verzonnen percentage",async()=>{
  const {twijfels}=await import("../scripts/next_regels.mjs");
  const p=(id,basis=true,cap=false)=>({id,n:"S"+id,t:"ARS",basis,cap}), tw={1:["d",75],2:["i",0],3:["d",100],4:["s",0],5:["d",0]};
  const l=twijfels([p(1,true,true),p(2,false),p(3),p(4),p(5),p(6)],tw);
  assert.deepEqual(l.map(x=>[x.id,x.t]),[[4,"geschorst"],[3,"staat op de blessurelijst"],[5,"staat op de blessurelijst"],[1,"75% kans"],[2,"geblesseerd"]]);
  assert.equal(l[3].cap,true); assert.equal(l[4].bank,true); assert.deepEqual(twijfels(undefined,undefined),[]);
});

test("manager: vorm, aanvoerder en onderlinge weken tellen alleen afgeronde weken",async()=>{
  const {maakRegels}=await import("../scripts/next_regels.mjs");
  const p=(id,pt)=>({id,n:"S"+id,t:"ARS",p:"MID",basis:true,pt,min:90}), m=(entry,punten,cap,straf=0)=>({entry,team:"T"+entry,punten,straf,cap,picks:[p(1,10),p(2,4)]});
  const R=maakRegels({archief:{gameweeks:{1:{managers:[m(7,50,1),m(8,40,2)]},2:{managers:[m(7,60,1,8),m(8,55,1)]},3:{voorlopig:true,managers:[m(7,99,2),m(8,1,2)]}}},awards:{gameweeks:{}},arena:{}});
  const x=R.manager("7","8");
  assert.deepEqual(x.vorm.map(v=>[v.g,v.v,v.gem]),[[1,50,45],[2,52,53.5]]); assert.deepEqual([x.cap.n,x.cap.keer,x.cap.pt],["S1",2,20]);
  assert.deepEqual(x.samen,{ik:1,ander:1,gelijk:0}); assert.equal(R.manager("7","7").samen,null); assert.equal(R.manager("9"),null);
});

test('wie keek de Wrapped: alleen de beheerder ziet de strook, en de lijst heeft geen gaten',async()=>{
  const g=regels.maakRegels(D).gws.at(-1), e=ES[0], w=String(g), nu=new Date().toISOString();
  const data={nu,leden:ES,bekeken:{[w]:[{e,eerst:nu,laatst:nu,keer:2,uit:nu},{e:ES[1],eerst:nu,laatst:nu,keer:1,uit:null}],helft:[{e,eerst:nu,laatst:nu,keer:1,uit:nu}]}};
  let gevraagd=0; const zag=[];
  const extra={beheer:()=>true,wrappedLees:async()=>{ gevraagd++; return data; },wrappedZag:(x,k)=>{ zag.push([x,k]); }};
  assert.ok(doorloop(D,e,false,extra)>20); await new Promise(r=>setTimeout(r,0)); assert.equal(gevraagd,1,'één keer ophalen, niet bij elke tekenronde');
  assert.ok(doorloop(D,e,false,extra)>20);
  assert.ok(doorloop(D,e,false,{beheer:()=>false,wrappedLees:async()=>{ throw Error('mag niet'); }})>20);
});
