import test from "node:test"; import assert from "node:assert/strict";
import {spelstand,inhalen} from "../supabase/functions/arena-melding/spel.mjs";
import {tijdlijn,reacties,geruild} from "../supabase/functions/arena-melding/tijdlijn.mjs";
import {N} from "../supabase/functions/arena-melding/momenten.mjs";
const J="258669", R="718133", M="423890", K="2026-12-27T14:00:00Z", K2="2026-12-28T14:00:00Z", T=s=>Date.parse(s);
const spelers={1:{n:"Haaland",t:10,p:"FWD"},2:{n:"Palmer",t:11,p:"MID"},3:{n:"Saka",t:12,p:"MID"},4:{n:"Doku",t:10,p:"MID"},5:{n:"Foden",t:10,p:"MID"},6:{n:"Vreemd",t:10,p:"MID"}};
/* Justin: Haaland aanvoerder, Palmer op de bank. Roy: Palmer aanvoerder, verkocht Haaland in GW16. Max: Doku. */
const geheugen=()=>({gw:17,voor:{},spelers,clubs:{},kort:{10:"MCI",11:"CHE",12:"ARS"},verkocht:{[R]:[[1,16]]},picks:{[J]:{straf:0,p:[[1,2,1,0],[3,1,0,1],[2,0,0,0]]},[R]:{straf:0,p:[[2,2,1,0],[3,1,0,1]]},[M]:{straf:0,p:[[4,2,1,0],[3,1,0,1]]}}});
const st=o=>["goals_scored","assists","own_goals","penalties_missed","penalties_saved","red_cards"].map(i=>({identifier:i,h:Object.entries(o[i]?.h||{}).map(([e,v])=>({element:+e,value:v})),a:Object.entries(o[i]?.a||{}).map(([e,v])=>({element:+e,value:v}))}));
const F=(o={},x={})=>({id:1,team_h:10,team_a:11,kickoff_time:K,started:true,finished:false,finished_provisional:false,team_h_score:1,team_a_score:0,stats:st(o),...x});
const later={id:2,team_h:12,team_a:13,kickoff_time:K2,started:false,finished:false,finished_provisional:false,stats:[]};
/* Bewaart de momenten zoals de database dat doet: een bestaand moment houdt zijn tijd. */
const film=()=>{ const g=geheugen(), db=new Map(); g.doel={goals:[],as:{},los:[],nu:T(K)};
  return {g,db,stap(nu,fx,pt={}){ const c={nu:T(nu),leden:[J,R,M],ronde:{gw:17,deadline:"2026-12-26T11:00:00Z",duels:{a:[J,R,"g"]}},g,live:{fixtures:fx,elementen:new Map([1,2,3,4,5,6].map(id=>[id,{total_points:0,minutes:90,...pt[id]}]))}};
    const h=spelstand(c); c.ingehaald=inhalen(c,h); const uit=tijdlijn(c,h,JSON.parse(JSON.stringify([...db.values()])));
    for(const m of uit) db.set(m.s,{...m,t:db.get(m.s)?.t||m.t}); return uit; }}; };

test("een goal met de assist erbij, en wie hem heeft, op de bank heeft of verkocht",()=>{
  const f=film(), [g]=f.stap("2026-12-27T14:10:00Z",[F({goals_scored:{h:{1:1}}}),later]);
  assert.deepEqual([g.s,g.d.k,g.d.n,g.d.c,g.d.thuis,g.d.uit,g.d.st,g.d.x,g.d.w],["goal:17:1:1:1","goal","Haaland","MCI","MCI","CHE",[1,0],1,[[J,"h",2],[R,"v",16]]]);
  assert.equal(f.stap("2026-12-27T14:11:00Z",[F({goals_scored:{h:{1:1}}}),later]).length,0,"niets nieuws, dan ook niets te bewaren");
  const [m]=f.stap("2026-12-27T14:12:00Z",[F({goals_scored:{h:{1:1}},assists:{h:{4:1}}}),later]);
  assert.equal(m.s,g.s); assert.deepEqual([m.d.a,m.d.aw],[{p:4,n:"Doku"},[[M,"h",2]]]); assert.equal(f.db.size,1); assert.equal(f.db.get(g.s).t,g.t);
  assert.deepEqual(f.stap("2026-12-27T14:40:00Z",[F({goals_scored:{a:{2:1},h:{1:1}},assists:{h:{4:1}}}),later]).map(x=>x.d.w),[[[J,"b"],[R,"h",2]]]);
});
test("een goal van iemand die niemand heeft komt er niet op, behalve met een assist die telt",()=>{
  const f=film(); assert.equal(f.stap("2026-12-27T14:10:00Z",[F({goals_scored:{h:{6:1}}}),later]).length,0);
  const [m]=f.stap("2026-12-27T14:11:00Z",[F({goals_scored:{h:{6:1}},assists:{h:{4:1}}}),later]); assert.deepEqual([m.d.n,m.d.a.n,m.d.w,m.d.aw],["Vreemd","Doku",[],[[M,"h",2]]]);
});
test("bij twijfel geen assist verzinnen: die krijgt een eigen regel",()=>{
  const f=film(); const l=f.stap("2026-12-27T14:10:00Z",[F({goals_scored:{h:{1:1,6:1}},assists:{h:{4:1}}},{team_h_score:2}),later]);
  assert.deepEqual(l.map(m=>[m.d.k,m.d.n,!!m.d.a]),[["goal","Haaland",false],["assist","Doku",false]]);
});
test("afgekeurd blijft staan met weg, en een nieuwe goal daarna is een nieuw moment",()=>{
  const f=film(), een={goals_scored:{h:{1:1}}}; f.stap("2026-12-27T14:10:00Z",[F(een),later]);
  const [w]=f.stap("2026-12-27T14:12:00Z",[F({},{team_h_score:0}),later]); assert.ok(w.weg);
  const [h]=f.stap("2026-12-27T14:14:00Z",[F(een),later]); assert.equal(h.s,w.s); assert.ok(!h.weg,"kort weg telt als hersteld");
  f.stap("2026-12-27T14:16:00Z",[F({},{team_h_score:0}),later]); const [n]=f.stap("2026-12-27T14:50:00Z",[F(een),later]);
  assert.equal(n.s,"goal:17:1:1:2"); assert.equal(n.d.x,1); assert.ok(f.db.get("goal:17:1:1:1").weg);
});
test("lege gegevens van FPL halen niets weg",()=>{
  const f=film(); f.stap("2026-12-27T14:10:00Z",[F({goals_scored:{h:{1:1}},red_cards:{h:{4:1}}}),later]);
  assert.equal(f.stap("2026-12-27T14:11:00Z",[F({},{stats:[]}),later]).length,0);
  assert.deepEqual(f.stap("2026-12-27T14:12:00Z",[F({goals_scored:{h:{1:1}}}),later]).map(m=>[m.s,m.weg]),[["rood:17:1:4:1",true]]);
});
test("gemiste penalty, rode kaart en eigen doelpunt, alleen van spelers in de league",()=>{
  const f=film(); assert.deepEqual(f.stap("2026-12-27T14:10:00Z",[F({penalties_missed:{h:{1:1}},red_cards:{h:{6:1}},own_goals:{a:{2:1}}}),later]).map(m=>m.s),["penmis:17:1:1:1","eigen:17:1:2:1"]);
});
test("aanvoerder klaar: eerst zonder bonus, daarna bijgewerkt; niet gespeeld noemt de nieuwe aanvoerder",()=>{
  const f=film(), na=F({goals_scored:{h:{1:1}}},{finished_provisional:true}), pt={1:{total_points:6},4:{total_points:0,minutes:0},2:{total_points:2}};
  f.stap("2026-12-27T14:10:00Z",[F(),later]); f.stap("2026-12-27T15:55:00Z",[na,later],pt);
  const h=f.db.get("cap:17:1"), d=f.db.get("cap:17:4"); assert.deepEqual([h.d.pt,h.d.nb,h.d.w],[6,1,[[J,"h",2]]]); assert.deepEqual([d.d.dnp,d.d.w],[1,[[M,"h",2,"Saka"]]]);
  f.stap("2026-12-27T21:00:00Z",[{...na,finished:true},later],{...pt,1:{total_points:9}}); assert.deepEqual([f.db.get("cap:17:1").d.pt,f.db.get("cap:17:1").d.nb],[9,undefined]);
});
test("wie na vier minuten nog voorstaat heeft ingehaald; de stand van de dag blijft zoals hij was",()=>{
  const f=film(), s=(nu,a,b)=>f.stap(nu,[F(),later],{1:{total_points:a},2:{total_points:b}});
  s("2026-12-27T14:10:00Z",5,1); assert.equal(s("2026-12-27T14:12:00Z",5,8).length,0); assert.equal(s("2026-12-27T14:13:00Z",5,8).length,0);
  const [m]=s("2026-12-27T14:16:00Z",5,8); assert.deepEqual([m.s,m.t,m.d],["inhaal:17:a:1","2026-12-27T14:12:00.000Z",{k:"inhaal",e:R,o:J,st:[16,10]}]);
  const af=F({},{finished:true}); f.stap("2026-12-27T21:00:00Z",[af,later],{1:{total_points:5},2:{total_points:8}});
  const d=f.db.get("dag:17:1").d; assert.deepEqual([d.dag,d.top],["zondag",[[R,16],[J,10],[M,0]]]);
  const eind=f.stap("2026-12-28T21:00:00Z",[af,{...later,started:true,finished:true}],{1:{total_points:5},2:{total_points:8},3:{total_points:4}});
  assert.deepEqual(f.db.get("dag:17:1").d.top[0],[R,16]); assert.deepEqual(eind.find(m=>m.d.k==="duel").d,{k:"duel",e:R,o:J,st:[20,14],z:1}); assert.equal(eind.find(m=>m.s==="dag:17:2").d.einde,1);
});
test("wat we pas achteraf zien krijgt geen verzonnen tijd",()=>{
  const f=film(); delete f.g.doel; const l=f.stap("2026-12-27T20:00:00Z",[F({goals_scored:{h:{1:1}},assists:{h:{4:1}}},{finished_provisional:true}),later],{1:{total_points:13},3:{minutes:0}});
  const g=l.find(m=>m.d.k==="goal"); assert.deepEqual([g.t,g.d.z,g.d.a.n],["2026-12-27T14:00:00.000Z",1,"Doku"]); assert.ok(l.every(m=>m.d.z===1));
  assert.equal(f.stap("2026-12-27T20:01:00Z",[F({goals_scored:{h:{1:1}},assists:{h:{4:1}}},{finished_provisional:true}),later],{1:{total_points:13},3:{minutes:0}}).length,0);
});
test("melding bij reacties: gebundeld, alleen voor wie het raakt, hooguit twee",()=>{
  const m=[{s:"x",weg:false,d:{k:"goal",n:"Haaland",w:[[J,"h",2],[R,"v",16]]}}], nu=T("2026-12-27T14:20:00Z"), r=(e,k,t="14:15")=>({s:"x",e,k,t:`2026-12-27T${t}:00Z`});
  const l=reacties(m,[r(M,"lach"),r(J,"lach")],nu,N);
  assert.deepEqual(l.filter(b=>b.e===R).map(b=>[b.titel,b.tekst,b.sleutel]),[["😂 Max en Justin","Lachen om je verkoop van Haaland.",`reactie:x:${R}:1`]]);
  assert.deepEqual(l.filter(b=>b.e===J).map(b=>[b.titel,b.tekst]),[["😂 Max","Lacht om je goal van Haaland."]]); assert.equal(l.length,2);
  assert.equal(reacties(m,[r(M,"vuur","14:19")],nu,N).length,0,"even wachten of er meer komen");
  assert.equal(reacties(m,[r(R,"vuur")],nu,N).filter(b=>b.e===R).length,0,"niet over je eigen reactie");
  assert.deepEqual(reacties(m,["1","2","3","4","5"].map(e=>r(e,"clown")),nu,()=>"X").filter(b=>b.e===R).map(b=>b.sleutel.slice(-1)),["2","1"]);
  assert.equal(reacties([{...m[0],weg:true}],[r(M,"lach")],nu,N).length,0);
});
test("wissels: alleen het verschil met het oude team, op de tijd van de deadline",()=>{
  const x=(event,uur,element_out,element_in)=>({event,time:`2026-12-24T${uur}:00:00Z`,element_out,element_in});
  /* 5 voor 1, 1 weer weg voor 4, 2 voor 3 en teruggedraaid, en eentje van een andere week. */
  assert.deepEqual(geruild([x(17,"14",3,2),x(17,"13",2,3),x(17,"12",1,4),x(17,"11",5,1),x(16,"10",6,5)],17),[[5,4]]);
  assert.deepEqual(geruild([x(17,"11",1,2),x(17,"12",3,1)],17),[[3,2]],"wie terugkomt is niet gewisseld"); assert.deepEqual(geruild([],17),[]);
  const f=film(); f.g.ruil={[J]:[[5,3]],[R]:[],[M]:[[1,4],[2,3]]}; f.g.picks[M].chip="wildcard"; f.g.picks[J].straf=4;
  const l=f.stap("2026-12-27T13:00:00Z",[{...F(),started:false,stats:[],kickoff_time:"2026-12-27T14:00:00Z"},later]);
  assert.deepEqual(l.map(m=>[m.s,m.d]),[[`ruil:17:${J}`,{k:"ruil",e:J,l:[[5,"Foden",3,"Saka"]],straf:4}],[`ruil:17:${M}`,{k:"ruil",e:M,l:[[1,"Haaland",4,"Doku"],[2,"Palmer",3,"Saka"]],chip:"wildcard"}]]);
  assert.equal(l[0].t,"2026-12-26T11:00:00.000Z"); assert.equal(f.stap("2026-12-27T13:05:00Z",[{...F(),started:false,stats:[]},later]).length,0);
  const [b]=reacties([{...l[0],r:[]}],[{s:l[0].s,e:R,k:"lach",t:"2026-12-27T13:00:00Z"}],T("2026-12-27T13:10:00Z"),N); assert.equal(b.e,J); assert.equal(b.tekst,"Lacht om je wissel Saka voor Foden.");
});
test("de stand bij een goal klopt ook als de uitslag van FPL nog achterloopt",()=>{
  const f=film(), [m]=f.stap("2026-12-27T14:10:00Z",[F({goals_scored:{h:{1:2}},own_goals:{h:{4:1}}},{team_h_score:1}),later]).filter(x=>x.d.k==="goal"); assert.deepEqual(m.d.st,[2,1]);
});
