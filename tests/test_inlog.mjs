// De inloglink van de awards komt op awards.html uit, in elke browser; nooit in de cockpit.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {mail,stemmen,maakStemmen} from '../scripts/arena_stemmen.mjs';

const lees=f=>readFileSync(new URL('../scripts/'+f,import.meta.url),'utf8').replace(/\r\n/g,'\n');
const tussen=(bron,naam)=>{
  const m=bron.match(new RegExp(`/\\*@@${naam}@@\\*/([\\s\\S]*?)/\\*@@/${naam}@@\\*/`));
  assert.ok(m,naam+' ontbreekt'); return m[1];
};
function opslag(){ const m=new Map(); return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)}; }
function land(hash,search=''){
  const c={localStorage:opslag(),URLSearchParams,Date,location:{hash,search,pathname:'/Fpl-cockpit/awards.html'},history:{replaceState(a,b,u){c.adres=u;c.location.hash=u.slice(u.indexOf('#'));}}};
  c.window=c; vm.runInNewContext(tussen(lees('awards_schil.html'),'INLOG'),c); return c;
}
function cockpit(hash,search=''){
  const c={URLSearchParams,location:{hash,search,replace(u){c.naar=u;}}};
  c.window=c; vm.runInNewContext(tussen(lees('dashboard.py'),'INLOGROUTE'),c); return c.naar;
}
const token='#access_token=aaa&expires_in=3600&refresh_token=rrr&token_type=bearer&type=magiclink';

test('awards: inloglink bewaart de sessie, wist het token en opent de Arena',()=>{
  const c=land(token), s=JSON.parse(c.localStorage.getItem('fplcockpit_sessie_v1'));
  assert.equal(s.access_token,'aaa'); assert.equal(s.refresh_token,'rrr');
  assert.ok(Math.abs(s.verloopt-Date.now()-3600000)<5000);
  assert.equal(c.adres,'/Fpl-cockpit/awards.html#awblad=arena');
  assert.equal(c.AWINLOGFOUT,undefined);
});
test('awards: verlopen link geeft een duidelijke melding in de Arena',()=>{
  const c=land('#error=access_denied&error_code=otp_expired&error_description=x&sb=');
  assert.match(c.AWINLOGFOUT,/verlopen of al gebruikt/);
  assert.equal(c.localStorage.getItem('fplcockpit_sessie_v1'),null);
  assert.match(c.adres,/#awblad=arena$/);
});
test('awards: gewone adressen blijven ongemoeid',()=>{
  for(const h of ['','#awblad=pech']) assert.equal(land(h).adres,undefined);
});
test('awards: geblokkeerde opslag wordt gemeld',()=>{
  const c={URLSearchParams,Date,localStorage:{setItem(){throw Error('dicht');}},location:{hash:token,search:'',pathname:'/a'},history:{replaceState(a,b,u){c.adres=u;}}};
  c.window=c; vm.runInNewContext(tussen(lees('awards_schil.html'),'INLOG'),c);
  assert.match(c.AWINLOGFOUT,/bewaar/); assert.equal(c.adres,'/a#awblad=arena');
});
test('cockpit: stuurt elke inlog die niet uit de cockpit komt met sessie door naar de awards',()=>{
  assert.equal(cockpit(token),'./awards.html'+token);
  assert.equal(cockpit('#error=access_denied&error_code=otp_expired'),'./awards.html#error=access_denied&error_code=otp_expired');
});
test('cockpit: eigen inlog en gewone adressen blijven in de cockpit',()=>{
  assert.equal(cockpit(token,'?inlog=cockpit'),undefined);
  assert.equal(cockpit('#team'),undefined); assert.equal(cockpit(''),undefined);
  assert.match(lees('dashboard_template.html'),/otp\?redirect_to="\+encodeURIComponent\([^)]*"\?inlog=cockpit"\)/);
});
test('mail vraagt rechtstreeks om awards.html als terugkeeradres',async t=>{
  globalThis.location={href:'https://justinspiration.github.io/Fpl-cockpit/awards.html?x=1#awblad=arena'};
  globalThis.localStorage=opslag();
  t.after(()=>{delete globalThis.location;delete globalThis.localStorage;});
  let pad;
  t.mock.method(globalThis,'fetch',async url=>{
    if(url==='./index.html')return new Response('window.FPL_SYNC={url:"https://test.supabase.co",anon:"test"}');
    pad=new URL(url); return Response.json({});
  });
  await mail('a@b.nl');
  assert.equal(pad.searchParams.get('redirect_to'),'https://justinspiration.github.io/Fpl-cockpit/awards.html');
});
test('ongeldige vernieuwing vraagt om opnieuw inloggen en ruimt de sessie op',async t=>{
  globalThis.localStorage=opslag();
  t.after(()=>{delete globalThis.localStorage;});
  localStorage.setItem('fplcockpit_sessie_v1',JSON.stringify({access_token:'a',refresh_token:'r',verloopt:1}));
  t.mock.method(globalThis,'fetch',async url=>url==='./index.html'
    ?new Response('window.FPL_SYNC={url:"https://test.supabase.co",anon:"test"}')
    :Response.json({code:'refresh_token_not_found'},{status:400}));
  await assert.rejects(stemmen({ronde:16}),/Log opnieuw in/);
  assert.equal(localStorage.getItem('fplcockpit_sessie_v1'),null);
});
test('een andere tab vernieuwde de sessie al: gewoon verder met die sessie',async t=>{
  globalThis.localStorage=opslag(); t.after(()=>{delete globalThis.localStorage;});
  const zet=(a,r,v)=>localStorage.setItem('fplcockpit_sessie_v1',JSON.stringify({access_token:a,refresh_token:r,verloopt:v}));
  for(const status of [400,200]){
    zet('a1','r1',1); let token;
    t.mock.method(globalThis,'fetch',async(url,o)=>{
      if(url==='./index.html')return new Response('window.FPL_SYNC={url:"https://test.supabase.co",anon:"test"}');
      if(url.includes('refresh_token')){ zet('a2','r2',Date.now()+3600000); return Response.json(status===200?{access_token:'a3',refresh_token:'r3',expires_in:3600}:{},{status}); }
      token=o.headers.Authorization; return Response.json({ok:1});
    });
    assert.deepEqual(await stemmen({ronde:16}),{ok:1});
    assert.equal(token,'Bearer a2');
  }
});
test('verlopen sessie op een open pagina toont melding en formulier samen',async t=>{
  globalThis.localStorage=opslag(); globalThis.document={querySelectorAll:()=>[]};
  t.after(()=>{delete globalThis.localStorage;delete globalThis.document;});
  localStorage.setItem('fplcockpit_sessie_v1',JSON.stringify({access_token:'a',refresh_token:'r',verloopt:Date.now()+3600000}));
  t.mock.method(globalThis,'fetch',async url=>url==='./index.html'?new Response('window.FPL_SYNC={url:"https://test.supabase.co",anon:"test"}')
    :url.includes('/rpc/')?Response.json({entry:'3',nu:'2026-12-19T10:00:00Z',rondes:[]}):Response.json({},{status:400}));
  const api=maakStemmen({D:{arena:{duels:{}}},AWMAN:{},esc:String,vsPaar:()=>'',vsLees:()=>({}),awardsPaneel(){},inArena:()=>true});
  await api.stemVraag(); assert.match(api.stemPaneel(),/Je stemt als/);
  localStorage.setItem('fplcockpit_sessie_v1',JSON.stringify({access_token:'a',refresh_token:'r',verloopt:1}));
  await api.stemVraag();
  assert.match(api.stemPaneel(),/Log opnieuw in[\s\S]*data-nx="inlog"/);
});
test('de melding van een verlopen link staat boven het inlogformulier',()=>{
  const api=maakStemmen({D:{arena:{duels:{}}},AWMAN:{},esc:String,vsPaar:()=>'',vsLees:()=>({}),awardsPaneel(){},inArena:()=>true,melding:'Verlopen link'});
  assert.match(api.stemPaneel(),/Verlopen link[\s\S]*data-nx="inlog"/);
});
