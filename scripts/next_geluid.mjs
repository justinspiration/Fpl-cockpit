/* Het geluid van Awards: drie koperen tonen omhoog en twee klappen, zoals op de tribune. Alles wordt hier
   opgewekt, er is geen geluidsbestand. Een telefoon op stil blijft stil. */
let ctx=null;
const aanUit=()=>{ try{ return localStorage.getItem("awGeluid")!=="uit"; }catch{ return true; } };
export const geluidAan=aanUit;
export const zetGeluid=aan=>{ try{ aan?localStorage.removeItem("awGeluid"):localStorage.setItem("awGeluid","uit"); }catch{} };
export const DUUR=1.25;

export function componeer(c,t=c.currentTime){
  const uit=c.createDynamicsCompressor(), vol=c.createGain(); vol.gain.value=.5; vol.connect(uit); uit.connect(c.destination);
  [[392,0,.13],[523.25,.13,.13],[659.25,.26,.52]].forEach(([f,na,duur])=>{
    const g=c.createGain(), lp=c.createBiquadFilter(), s=t+na, e=s+duur; lp.type="lowpass"; lp.Q.value=1.2;
    lp.frequency.setValueAtTime(700,s); lp.frequency.linearRampToValueAtTime(3400,s+.05); lp.frequency.exponentialRampToValueAtTime(1100,e);
    g.gain.setValueAtTime(.0001,s); g.gain.exponentialRampToValueAtTime(.32,s+.018); g.gain.setValueAtTime(.27,Math.max(s+.02,e-.09)); g.gain.exponentialRampToValueAtTime(.0001,e+.07);
    lp.connect(g); g.connect(vol);
    [["sawtooth",1.004],["sawtooth",.996],["triangle",.5]].forEach(([soort,x])=>{ const o=c.createOscillator(); o.type=soort; o.frequency.value=f*x; o.connect(lp); o.start(s); o.stop(e+.1); });
  });
  [.84,.99].forEach(na=>{ const s=t+na, n=Math.floor(c.sampleRate*.11), b=c.createBuffer(1,n,c.sampleRate), d=b.getChannelData(0);
    for(let i=0;i<n;i++) d[i]=(Math.random()*2-1)*Math.exp(-i/(n*.16))*(i<n*.12&&i%Math.floor(n*.05)<n*.02?.4:1);
    const r=c.createBufferSource(), bp=c.createBiquadFilter(), g=c.createGain(); r.buffer=b; bp.type="bandpass"; bp.frequency.value=1500; bp.Q.value=.8; g.gain.value=.95; r.connect(bp); bp.connect(g); g.connect(vol); r.start(s); });
}
/* Een browser laat pas geluid toe na een tik. Daarom wordt de speler bij de eerste tik klaargezet. */
export function maakKlaar(){
  const C=globalThis.AudioContext||globalThis.webkitAudioContext; if(!C) return null;
  ctx=ctx||new C(); if(ctx.state!=="running") ctx.resume().catch(()=>{}); return ctx;
}
export async function speel(altijd=false){
  if(!altijd&&!aanUit()) return; const c=maakKlaar(); if(!c) return;
  await Promise.race([c.resume().catch(()=>{}),new Promise(k=>setTimeout(k,300))]);
  if(c.state==="running") componeer(c,c.currentTime+.03);
}
