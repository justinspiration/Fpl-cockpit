// Inloggen met een code of Face ID: wat er naar de server gaat en wat er bewaard blijft.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cijfers,wachtend,vraagVan,antwoordVan,naarBytes,naarTekst} from '../scripts/next_inlog.mjs';
import {bewaarSessie,sessie,vraag,logUit} from '../scripts/arena_stemmen.mjs';

const opslag=t=>{ const m=new Map(); globalThis.localStorage={getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)}; t.after(()=>{ delete globalThis.localStorage; }); };
test('code: spaties en een geplakte regel uit de mail mogen',()=>{
  assert.equal(cijfers(' 123 456 '),'123456'); assert.equal(cijfers('12345678'),'12345678');
  assert.equal(cijfers('Je code is 048213.'),'048213'); assert.equal(cijfers('12'),'12'); assert.equal(cijfers('abc'),'');
});
test('wachten op de code blijft een uur bewaard',t=>{
  opslag(t); assert.equal(wachtend(),null);
  localStorage.setItem('awInlog',JSON.stringify({email:'a@b.nl',t:1000}));
  assert.equal(wachtend(1000+59*60e3).email,'a@b.nl'); assert.equal(wachtend(1000+61*60e3),null);
  localStorage.setItem('awInlog','kapot'); assert.equal(wachtend(),null);
});
test('Face ID: bytes gaan heen en terug zonder verlies',()=>{
  const b=Uint8Array.from({length:70},(_,i)=>i*37%256); assert.deepEqual(naarBytes(naarTekst(b)),b); assert.doesNotMatch(naarTekst(b),/[+/=]/);
  const v=vraagVan({challenge:naarTekst(b),rpId:'x',user:{id:naarTekst(b),name:'n'},excludeCredentials:[{type:'public-key',id:naarTekst(b)}]});
  assert.deepEqual(v.challenge,b); assert.deepEqual(v.user.id,b); assert.equal(v.user.name,'n'); assert.deepEqual(v.excludeCredentials[0].id,b); assert.equal('allowCredentials' in v,false);
  const a=antwoordVan({id:'i',rawId:b.buffer,type:'public-key',getClientExtensionResults:()=>({}),response:{clientDataJSON:b.buffer,signature:b.buffer,authenticatorData:b.buffer,userHandle:null}});
  assert.deepEqual(Object.keys(a.response),['clientDataJSON','authenticatorData','signature']); assert.equal(a.rawId,naarTekst(b));
});
test('sessie bewaren; een leeg antwoord telt niet als ingelogd',t=>{
  opslag(t); assert.throws(()=>bewaarSessie({}),/lukte niet/); assert.equal(sessie(),null);
  bewaarSessie({access_token:'a',refresh_token:'r',expires_in:60,user:{email:'a@b.nl'}});
  assert.equal(sessie().refresh_token,'r'); assert.equal(sessie().email,null);
});
test('de foutcode van de server komt mee, en uitloggen lukt ook als de server dat niet doet',async t=>{
  opslag(t); bewaarSessie({access_token:'a',refresh_token:'r'});
  t.mock.method(globalThis,'fetch',async url=>url==='./index.html'?new Response('window.FPL_SYNC={url:"https://test.supabase.co",anon:"test"}')
    :Response.json({code:403,error_code:'otp_expired',msg:'x'},{status:403}));
  await assert.rejects(vraag('/auth/v1/verify',{}),e=>e.code==='otp_expired'&&e.status===403);
  await logUit(); assert.equal(sessie(),null);
});
