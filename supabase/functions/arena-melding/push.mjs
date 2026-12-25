/* Web Push zonder bibliotheek: het bericht versleutelen (RFC 8291) en ondertekenen (VAPID, RFC 8292). */
const enc=new TextEncoder(), subtle=globalThis.crypto.subtle;
export const naar64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
export const uit64=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));
const plak=(...d)=>{ const u=new Uint8Array(d.reduce((n,x)=>n+x.length,0)); let i=0; for(const x of d){ u.set(x,i); i+=x.length; } return u; };
const ECDH={name:"ECDH",namedCurve:"P-256"}, ECDSA={name:"ECDSA",namedCurve:"P-256"};
const hkdf=async(zout,ikm,info,n)=>new Uint8Array(await subtle.deriveBits({name:"HKDF",hash:"SHA-256",salt:zout,info},await subtle.importKey("raw",ikm,"HKDF",false,["deriveBits"]),n*8));

export async function nieuweSleutel(){
  const {kty,crv,x,y,d}=await subtle.exportKey("jwk",(await subtle.generateKey(ECDSA,true,["sign"])).privateKey);
  return {kty,crv,x,y,d};
}
export const publiek=jwk=>naar64(plak(Uint8Array.of(4),uit64(jwk.x),uit64(jwk.y)));

export async function versleutel(tekst,p256dh,auth){
  const hun=uit64(p256dh), mijn=await subtle.generateKey(ECDH,true,["deriveBits"]), ik=new Uint8Array(await subtle.exportKey("raw",mijn.publicKey));
  const samen=new Uint8Array(await subtle.deriveBits({name:"ECDH",public:await subtle.importKey("raw",hun,ECDH,false,[])},mijn.privateKey,256));
  const ikm=await hkdf(uit64(auth),samen,plak(enc.encode("WebPush: info\0"),hun,ik),32), zout=crypto.getRandomValues(new Uint8Array(16));
  const sleutel=await subtle.importKey("raw",await hkdf(zout,ikm,enc.encode("Content-Encoding: aes128gcm\0"),16),"AES-GCM",false,["encrypt"]);
  const iv=await hkdf(zout,ikm,enc.encode("Content-Encoding: nonce\0"),12);
  const inhoud=new Uint8Array(await subtle.encrypt({name:"AES-GCM",iv},sleutel,plak(enc.encode(tekst),Uint8Array.of(2))));
  return plak(zout,Uint8Array.of(0,0,16,0,65),ik,inhoud);
}
export async function handtekening(adres,jwk,nu=Date.now()){
  const deel=o=>naar64(enc.encode(JSON.stringify(o)));
  const t=deel({typ:"JWT",alg:"ES256"})+"."+deel({aud:new URL(adres).origin,exp:Math.floor(nu/1000)+12*3600,sub:"https://justinspiration.github.io/Fpl-cockpit/awards.html"});
  const k=await subtle.importKey("jwk",{kty:jwk.kty,crv:jwk.crv,x:jwk.x,y:jwk.y,d:jwk.d},ECDSA,false,["sign"]);
  return `vapid t=${t}.${naar64(await subtle.sign({name:"ECDSA",hash:"SHA-256"},k,enc.encode(t)))}, k=${publiek(jwk)}`;
}
/* Geeft "weg" als het toestel is afgemeld, zodat we het adres vergeten. */
export async function stuur(b,bericht,jwk,haal=fetch){
  const opties={method:"POST",redirect:"error",headers:{Authorization:await handtekening(b.adres,jwk),"Content-Encoding":"aes128gcm","Content-Type":"application/octet-stream",TTL:"10800",Urgency:"normal"},
    body:await versleutel(JSON.stringify(bericht),b.p256dh,b.auth)};
  for(let i=0;i<2;i++){
    const r=await haal(b.adres,{...opties,signal:AbortSignal.timeout(9000)}).catch(()=>null);
    if(r?.ok) return "ok"; if(r&&(r.status===404||r.status===410)) return "weg"; if(r&&r.status<500&&r.status!==429) return "fout "+r.status;
  }
  return "fout";
}

export function bericht(b){
  if(b.soort==="stem"){ const tijd=new Date(b.deadline).toLocaleTimeString("nl-NL",{timeZone:"Europe/Amsterdam",hour:"2-digit",minute:"2-digit"});
    return {titel:b.open===1?"Nog 1 duel te voorspellen":`Nog ${b.open} duels te voorspellen`,tekst:`Stemmen voor GW${b.gw} kan tot ${tijd}. Vergeet je joker niet.`,naar:"arena/voorspel",merk:"stem"}; }
  if(b.soort==="jokers") return {titel:`De stemmen voor GW${b.gw} zijn binnen`,tekst:b.jokers?`${b.jokers===1?"Er is 1 joker":`Er zijn ${b.jokers} jokers`} ingezet. Kijk wie op wie gokt.`:"Kijk wie op wie gokt.",naar:"arena/voorspel",merk:"stem"};
  return {titel:`Gameweek ${b.gw} Wrapped staat klaar`,tekst:"Bekijk wie er won en wie zijn band weggooide.",naar:"week",merk:"wrapped"};
}
