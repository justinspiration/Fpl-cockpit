// Awards als app: herkennen, en alles waar iOS om vraagt.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {verouderd,alsApp,nieuweWeek} from '../scripts/next_toestel.mjs';

const pad=f=>new URL('../'+f,import.meta.url);
test('pas na een kwartier opnieuw laden',()=>{ assert.equal(verouderd(0,14*60e3),false); assert.equal(verouderd(0,16*60e3),true); assert.equal(alsApp(),false); });
test('manifest en pagina wijzen naar bestanden die er zijn',()=>{
  const m=JSON.parse(readFileSync(pad('awards.webmanifest'))), schil=readFileSync(pad('scripts/awards_schil.html'),'utf8');
  assert.equal(m.display,'standalone'); assert.equal(m.scope,'./awards.html');
  const l=[...m.icons.map(i=>i.src),...schil.matchAll(/href="(img\/app\/[^"]+)"/g)].map(x=>Array.isArray(x)?x[1]:x);
  assert.ok(l.length>14); for(const f of l) assert.ok(existsSync(pad(f)),f);
  assert.match(schil,/status-bar-style" content="black-translucent"/);
});

test("de sleutel voor meldingen wordt een ongecomprimeerd punt van 65 bytes",async()=>{
  const {sleutelBytes}=await import("../scripts/next_toestel.mjs"), x=Buffer.alloc(32,251), y=Buffer.alloc(32,7);
  const b=sleutelBytes(x.toString("base64url"),y.toString("base64url"));
  assert.equal(b.length,65); assert.equal(b[0],4); assert.deepEqual(Buffer.from(b.slice(1)),Buffer.concat([x,y]));
});

test("nieuwe awards: één keer verversen, niet blijven herladen",()=>{
  assert.equal(nieuweWeek(17,16,null),true); assert.equal(nieuweWeek(17,16,"16"),true);
  assert.equal(nieuweWeek(17,16,"17"),false); assert.equal(nieuweWeek(17,17,null),false); assert.equal(nieuweWeek(undefined,16,null),false); assert.equal(nieuweWeek(17,null,null),false);
});

test("Wrapped: balk, knoppen en titel beginnen onder de klok van de telefoon",()=>{
  const css=readFileSync(pad("scripts/next.css"),"utf8");
  assert.match(css,/--boven:calc\(env\(safe-area-inset-top\)/); assert.match(css,/\.nx \.wr\.vast\{--boven:0px\}/);
  for(const r of [/\.nx \.wr \.str\{position:absolute;top:calc\(var\(--boven\)/,/\.nx \.sl\{position:absolute;inset:var\(--boven\) 0 0/,/\.nx \.wr>\.x\{top:calc\(var\(--boven\)/]) assert.match(css,r);
});
