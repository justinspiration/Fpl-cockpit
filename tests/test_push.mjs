import test from "node:test"; import assert from "node:assert/strict"; import crypto from "node:crypto";
import {nieuweSleutel,publiek,versleutel,handtekening,stuur,bericht,naar64,uit64} from "../supabase/functions/arena-melding/push.mjs";

/* Ontsleutelen zoals een telefoon dat doet, met Node's eigen crypto als onafhankelijke controle. */
function open(body,ecdh,auth){
  const zout=body.subarray(0,16), n=body[20], hun=body.subarray(21,21+n), rest=body.subarray(21+n);
  const h=(ikm,z,info,l)=>Buffer.from(crypto.hkdfSync("sha256",ikm,z,info,l));
  const ikm=h(ecdh.computeSecret(hun),auth,Buffer.concat([Buffer.from("WebPush: info\0"),ecdh.getPublicKey(),hun]),32);
  const d=crypto.createDecipheriv("aes-128-gcm",h(ikm,zout,"Content-Encoding: aes128gcm\0",16),h(ikm,zout,"Content-Encoding: nonce\0",12));
  d.setAuthTag(rest.subarray(-16)); const uit=Buffer.concat([d.update(rest.subarray(0,-16)),d.final()]);
  assert.equal(uit.at(-1),2); return uit.subarray(0,-1).toString();
}
const toestel=()=>{ const e=crypto.createECDH("prime256v1"); e.generateKeys(); const auth=crypto.randomBytes(16); return {e,auth,p256dh:naar64(e.getPublicKey()),a:naar64(auth)}; };

test("een telefoon kan het bericht openen",async()=>{ const t=toestel(), body=Buffer.from(await versleutel('{"titel":"Één joker"}',t.p256dh,t.a));
  assert.equal(body.readUInt32BE(16),4096); assert.equal(open(body,t.e,t.auth),'{"titel":"Één joker"}'); });
test("de handtekening klopt met de publieke sleutel",async()=>{ const k=await nieuweSleutel(), kop=await handtekening("https://web.push.apple.com/abc",k,1e12), [,t,p]=kop.match(/^vapid t=(.+), k=(.+)$/);
  assert.equal(p,publiek(k)); assert.equal(uit64(p).length,65); const [a,b,c]=t.split(".");
  assert.ok(crypto.verify("sha256",Buffer.from(a+"."+b),{key:crypto.createPublicKey({key:{kty:"EC",crv:"P-256",x:k.x,y:k.y},format:"jwk"}),dsaEncoding:"ieee-p1363"},uit64(c)));
  const j=JSON.parse(Buffer.from(b,"base64url")); assert.equal(j.aud,"https://web.push.apple.com"); assert.ok(j.exp-1e9<=86400); });
test("afgemeld toestel wordt vergeten, een storing niet",async()=>{ const t=toestel(), k=await nieuweSleutel(), b={adres:"https://web.push.apple.com/x",p256dh:t.p256dh,auth:t.a}, geef=(...s)=>async()=>({ok:s[0]<300,status:s.length>1?s.shift():s[0]});
  assert.equal(await stuur(b,{},k,geef(201)),"ok"); assert.equal(await stuur(b,{},k,geef(410)),"weg"); assert.equal(await stuur(b,{},k,geef(403)),"fout 403"); assert.equal(await stuur(b,{},k,geef(500)),"fout"); });
test("berichttekst volgt het aantal en de Nederlandse tijd",()=>{ const b={soort:"stem",gw:17,open:1,deadline:"2026-12-26T11:00:00+00:00"};
  assert.equal(bericht(b).titel,"Nog 1 duel te voorspellen"); assert.match(bericht(b).tekst,/tot 12:00/); assert.equal(bericht({...b,open:3}).titel,"Nog 3 duels te voorspellen");
  assert.match(bericht({soort:"jokers",gw:17,jokers:1}).tekst,/^Er is 1 joker ingezet/); assert.equal(bericht({soort:"jokers",gw:17,jokers:0}).tekst,"Kijk wie op wie gokt."); assert.equal(bericht({soort:"wrapped",gw:17}).naar,"week"); });
