/* Eén duel, schermvullend en zonder scrollen: beide teams met keeper en bank op één veld, of naast elkaar in een lijst.
   De cijfers en de spelers komen uit next_teams.mjs (T). Analyse is het enige tabblad dat wel scrolt. */

const SOORT=["GKP","DEF","MID","FWD"];
/* Twee rijen spelers naast elkaar: wie ze allebei hebben staat op dezelfde regel, bovenaan. */
export function naastElkaar(l,m){
  const samen=l.filter(p=>m.some(q=>q.id===p.id)), a=[...samen,...l.filter(p=>!samen.includes(p))], b=[...samen.map(p=>m.find(q=>q.id===p.id)),...m.filter(q=>!samen.some(p=>p.id===q.id))];
  return Array.from({length:Math.max(a.length,b.length)},(_,i)=>[a[i]||null,b[i]||null]);
}
/* Het volgende of vorige duel in de rij, rond en rond. */
export function buur(reeks,a,b,d){ const i=reeks.findIndex(p=>p.includes(a)&&p.includes(b)); return i<0||reeks.length<2?null:reeks[(i+d+reeks.length)%reeks.length]; }

export function maakDuel(o){
  const {T,knop,N,mini,iconen}=o, {gelijk,formatie,CHIP,zetIn}=o.teams, ST={a:null,b:null,gw:null,reeks:[],zicht:"veld",ver:false};
  const min=n=>String(n).replace("-","−"), komma=v=>v.toFixed(1).replace(".",",");
  const lees=()=>ST.a&&T.lees(ST.a,ST.b,ST.gw);
  const nog=t=>[t.speelt&&`${t.speelt} bezig`,t.straks&&`${t.straks} ${t.speelt?"":t.straks===1?"moet ":"moeten "}nog`].filter(Boolean).join(", ")||"Klaar";

  function kop(S){
    const v=S?.fase==="vooraf", begon=S&&["bezig","klaar"].includes(S.fase), som=t=>v?t.verwacht==null?"-":komma(t.verwacht):begon?min(t.nu):"-", w=t=>v?t.verwacht||0:t.nu;
    const kant=(e,r)=>knop("man:"+e,`${mini(e)}`,`du-wie${r?" n-r":""}`,`aria-haspopup="dialog" aria-label="Bekijk het team van ${N(e)}"`);
    const score=S?`<b class="${w(S.a)<w(S.b)?"n-min":""}">${som(S.a)}</b><i></i><b class="${w(S.b)<w(S.a)?"n-min":""}">${som(S.b)}</b>`:"<b>-</b><i></i><b>-</b>";
    const wat=!S?"Wordt opgehaald":v?"Nog niet begonnen":S.fase==="aftrap"?"Begint zo":S.fase==="klaar"?"Eindstand":T.actief(ST.gw)?"<u></u>Live":"Tussenstand";
    return `<div class="du-k">${knop("du-dicht",iconen.kruis,"du-i",'aria-label="Duel sluiten"')}${kant(ST.a)}<p class="du-s" role="status"><span class="sr">${S?`${N(ST.a)} ${som(S.a)}, ${N(ST.b)} ${som(S.b)}`:"De stand wordt opgehaald"}</span><span aria-hidden="true">${score}</span></p>${kant(ST.b,1)}${buur(ST.reeks,ST.a,ST.b,1)?knop("du-volg",iconen.rechts,"du-i",'aria-label="Volgend duel"'):"<span></span>"}
      <div class="du-n"><p><b>${N(ST.a)}</b><small>${S&&!v?nog(S.a):v?"verwacht":"&nbsp;"}</small></p><p class="du-gw"><b>GW${ST.gw}</b><small>${wat}</small></p><p><b>${N(ST.b)}</b><small>${S&&!v?nog(S.b):v?"verwacht":"&nbsp;"}</small></p></div></div>`;
  }
  const balk=()=>`<div class="n-sub" role="group" aria-label="Hoe wil je het duel zien">${[["veld","Veld"],["lijst","Lijst"],["analyse","Analyse"]].map(([k,t])=>knop("du-zicht:"+k,t,"",`aria-pressed="${ST.zicht===k}"`)).join("")}</div>${knop("du-ver","Verschil","du-ver",`aria-pressed="${ST.ver}" aria-label="Laat alleen de verschillen zien"`)}`;
  const vaag=S=>ST.ver?gelijk(S.a,S.b):new Set();
  function veld(S){
    const v=S?.fase==="vooraf", z=S&&vaag(S), duo=`${ST.a},${ST.b}`, f=p=>T.speler(p,{gw:ST.gw,duo,v,vaag:z.has(p.id)});
    const leegje='<span class="vt n-leeg"><span class="vt-h"><svg viewBox="0 0 200 190"><path d="M62 8Q100 30 138 8L176 24 198 78 164 94 158 80V186H42V80L36 94 2 78 24 24Z"/></svg></span><span class="vt-k"></span></span>';
    const rij=(h,k="")=>`<div class="vt-r${k}">${h}</div>`, naam=(e,t,r)=>`<p class="vt-w${r?" n-r":""}"><b>${N(e)}</b><span>${t?formatie(t.xi):""}</span>${t?.chip?`<em>${CHIP[t.chip]||t.chip}</em>`:""}</p>`;
    const team=t=>t?T.opRij(t.xi,l=>rij(l.map(f).join(""))):[1,4,4,2].map(n=>rij(leegje.repeat(n))), bank=t=>rij(`<span>Bank</span>${t?t.bank.map(f).join(""):leegje.repeat(4)}`," n-res");
    const a=team(S?.a), b=team(S?.b).reverse(); a[3]=a[3].replace("vt-r","vt-r n-mid");
    return `<div class="vt-v n-twee"${S?"":' aria-hidden="true"'}><i class="vt-l"></i>${bank(S?.a)}${a.join("")}${b.join("")}${bank(S?.b)}${naam(ST.a,S?.a)}${naam(ST.b,S?.b,1)}</div>`;
  }
  function lijst(S){
    if(!S) return `<ol class="du-l n-laad" aria-hidden="true">${"<li></li>".repeat(16)}</ol>`;
    const v=S.fase==="vooraf", z=vaag(S), duo=`${ST.a},${ST.b}`;
    const kant=(p,r)=>p?knop(`speler:${p.id}|${ST.gw}|${duo}`,`<span class="vt-h">${T.hemd(p.t,"")}</span><b>${o.esc(p.n)}</b>${T.band(p,v)||T.wissel(p)}${v?"":T.merken(p)}${T.punt(p,{v})}`,`${r?"n-r":""}${z.has(p.id)?" n-vaag":""}${p.eruit?" n-weg":""}`,`aria-haspopup="dialog" aria-label="${o.esc(T.zeg(p,v))}"`):"<span></span>";
    const blok=(l,m,k)=>naastElkaar(l,m).map(([p,q],i)=>`<li class="${i?"":"n-eerst"}${k}">${kant(p)}${kant(q,1)}</li>`).join(""), xi=(t,k)=>t.xi.filter(p=>p.p===k);
    return `<ol class="du-l">${SOORT.map(k=>blok(xi(S.a,k),xi(S.b,k),"")).join("")}${blok(S.a.bank,S.b.bank," n-res")}</ol>`;
  }
  const delen=()=>{ const S=lees(); return {kop:kop(S),balk:balk(),veld:veld(S),lijst:lijst(S),ana:ST.zicht==="analyse"?o.analyse(ST.a,ST.b,ST.gw,S):""}; };
  const kleur=()=>{ const [a,b]=o.kleuren(ST.a,ST.b); return `--a:${a};--b:${b}`; };
  const klas=()=>`du n-${ST.zicht}${ST.ver?" n-ver":""}`;
  const html=()=>{ const d=delen(); return `<div class="${klas()}" data-nxgw="${ST.gw}" style="${kleur()}"><div class="du-kop">${d.kop}</div><div class="du-balk">${d.balk}</div><div class="du-veld">${d.veld}</div><div class="du-lijst">${d.lijst}</div><div class="du-ana">${d.ana}</div></div>`; };
  /* Bijwerken per deel, zodat Analyse op zijn plek blijft staan als er punten binnenkomen. */
  function teken(){
    const el=document.querySelector("dialog[open] .du"); if(!el) return; const d=delen(); el.className=klas(); el.dataset.nxgw=ST.gw; el.style.cssText=kleur();
    for(const k of ["kop","balk","veld","lijst","ana"]) zetIn(el.querySelector(".du-"+k),d[k]);
  }
  return {html,teken,zet:x=>Object.assign(ST,x),nu:()=>ST,open:()=>!!document.querySelector("dialog[open] .du"),
    naast(d){ const p=buur(ST.reeks,ST.a,ST.b,d); if(!p) return false; [ST.a,ST.b]=p; teken(); const x=document.querySelector("dialog[open] .du-ana"); if(x) x.scrollTop=0; return true; }};
}
