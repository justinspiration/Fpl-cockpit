import test from "node:test";
import assert from "node:assert/strict";
import {houders} from "../scripts/awards_extra.mjs";

const ronde=(entries,voorlopig=false,gelijk=false)=>({voorlopig,categorieen:[
  {sleutel:"score",winnaar:{entries},verliezer:{entries:[4]},gelijk}
]});
const titels={score:["Beste","Laatste"]};
test("Gedeelde prijzen wegen naar rato, voorlopige en gelijke rondes tellen niet",()=>{
  const {prijzen,gws}=houders({1:ronde([1,2]),2:ronde([1,2]),3:ronde([3],true),4:ronde([3],false,true)},titels);
  assert.deepEqual(gws,[1,2,4]);
  assert.deepEqual(prijzen[0].top.map(r=>[r.e,r.som]),[["1",1],["2",1]]);
  assert.equal(prijzen[1].top[0].som,2);
});
test("Recentste winst beslist bij gelijke totaalscore",()=>{
  assert.equal(houders({1:ronde([1]),2:ronde([2])},titels).prijzen[0].top[0].e,"2");
  assert.deepEqual(houders({},titels).prijzen[0].top,[]);
});
