import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {overzicht} from "../scripts/awards_extra.mjs";

const weken=JSON.parse(readFileSync(new URL("../data/awards.json",import.meta.url))).awards.gameweeks;
const toon=c=>overzicht([c],[["Test",[c.sleutel]]],{
  gw:1,esc:String,naam:String,avatar:()=>"",foto:()=>"",eenheid:{[c.sleutel]:v=>v+" pt"}
}).split("</button>")[0];

test("Overzicht volgt de uitslag per categorie in het archief",()=>{
  for(const w of Object.values(weken))for(const c of w.categorieen){
    if(c.sleutel==="score")continue;
    const html=toon(c);
    assert.doesNotMatch(html,/undefined|NaN/);
    if(c.gelijk){
      if(Object.keys(c.alles).length===1)assert.match(html,/enige deelnemer/);
      continue;
    }
    const kant=["club","bandfout","bank","nullen"].includes(c.sleutel)?c.verliezer:c.winnaar;
    for(const id of kant.entries){
      const a=c.alles[id],punten=c.sleutel==="gok"?a.speler?.pt:a.waarde;
      if(punten!=null)assert.ok(html.includes(punten+" pt"),c.sleutel);
    }
    if(c.sleutel==="aanvoerder"&&c.verliezer)assert.match(html,/Laatste/);
  }
});
test("Ontbrekende bankpunten worden geen nul",()=>{
  const html=toon({sleutel:"bank",titel:"Bankdrama",verliezer:{entries:["1"]},alles:{"1":{waarde:null}}});
  assert.match(html,/<strong>—<\/strong>/);
});
