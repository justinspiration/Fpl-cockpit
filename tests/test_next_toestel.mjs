// Awards als app: herkennen, verhuizen van de inlog met een code, en alles waar iOS om vraagt.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {verouderd,alsApp} from '../scripts/next_toestel.mjs';
import {pakCode,logInMetCode} from '../scripts/arena_stemmen.mjs';

const KEY='fplcockpit_sessie_v1', OUD='fplcockpit_sessie_oud', pad=f=>new URL('../'+f,import.meta.url);
const opslag=()=>{ const m=new Map(); return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)}; };
const metOpslag=t=>{ globalThis.localStorage=opslag(); t.after(()=>{ delete globalThis.localStorage; }); };

test('pas na een kwartier opnieuw laden',()=>{ assert.equal(verouderd(0,14*60e3),false); assert.equal(verouderd(0,16*60e3),true); assert.equal(alsApp(),false); });
test('code kopiëren: Safari houdt hem niet, een eerdere inlog komt terug',async t=>{
  metOpslag(t); let bord; const k={writeText:async v=>{ bord=v; }};
  localStorage.setItem(KEY,JSON.stringify({access_token:'a',refresh_token:'nieuwecode1'}));
  await pakCode(k); assert.equal(bord,'nieuwecode1'); assert.equal(localStorage.getItem(KEY),null);
  localStorage.setItem(KEY,JSON.stringify({access_token:'a',refresh_token:'nieuwecode2'})); localStorage.setItem(OUD,'{"refresh_token":"cockpit"}');
  await pakCode(k); assert.equal(localStorage.getItem(KEY),'{"refresh_token":"cockpit"}'); assert.equal(localStorage.getItem(OUD),null);
});
test('mislukt het kopiëren, dan blijf je ingelogd',async t=>{
  metOpslag(t); localStorage.setItem(KEY,JSON.stringify({access_token:'a',refresh_token:'nieuwecode1'}));
  await assert.rejects(pakCode({writeText:async()=>{ throw Error('dicht'); }})); assert.match(localStorage.getItem(KEY),/nieuwecode1/);
});
test('inloggen met de code; onzin gaat niet naar de server en een gebruikte code geeft uitleg',async t=>{
  metOpslag(t); let n=0, goed=true;
  t.mock.method(globalThis,'fetch',async(url,o)=>{
    if(url==='./index.html') return new Response('window.FPL_SYNC={url:"https://test.supabase.co",anon:"test"}');
    n++; assert.equal(url,'https://test.supabase.co/auth/v1/token?grant_type=refresh_token'); assert.equal(JSON.parse(o.body).refresh_token,'nieuwecode1');
    return goed?Response.json({access_token:'x',refresh_token:'y',expires_in:3600}):Response.json({},{status:400});
  });
  await assert.rejects(logInMetCode('https://voorbeeld.nl/?a=b'),/geen inlogcode/); assert.equal(n,0);
  await logInMetCode(' nieuwecode1\n'); assert.equal(JSON.parse(localStorage.getItem(KEY)).refresh_token,'y');
  goed=false; await assert.rejects(logInMetCode('nieuwecode1'),/verlopen of al gebruikt/);
});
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
