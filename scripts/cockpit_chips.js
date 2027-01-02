/* ══ CHIPKOMPAS ══════════════════════════════════════════════════════════════
   Wat elke chip per week oplevert en hoe vaak die week de beste blijkt (chipkompas() in transferplan.py).
   De pagina rekent zelf niets uit. Tik of schuif over een strook om een week te lezen. */
const KWK={}, kwLijst=(a)=>a.length<2?a.join(""):a.slice(0,-1).join(", ")+" en "+a[a.length-1];
function kwBeste(T,c){ const p=T.kompas.chips[c.chip].punten, w=T.kompas.weken; return w.some(x=>x.gw===c.gw)?c.gw:Math.max(...p)>0?w[p.indexOf(Math.max(...p))].gw:null; }
function kwZin(T,c){
  const K=T.kompas, d=K.chips[c.chip], W=K.weken, best=kwBeste(T,c), i=W.findIndex(w=>w.gw===best), top=Math.max(...d.punten), t=W[d.punten.indexOf(top)].gw;
  if(c.vast) return "Staat vast in je plan.";
  if(c.chip==="wildcard"){
    let a=i,b=i; while(a>0&&d.punten[a-1]>=top-6) a--; while(b<W.length-1&&d.punten[b+1]>=top-6) b++;
    return a<b?`GW${W[a].gw} tot en met GW${W[b].gw} schelen weinig. Hoe langer je wacht, hoe meer nieuws je kunt meenemen.`:"Deze week steekt er duidelijk bovenuit."; }
  const z=d.zeker[i], ander=T.chips.find(x=>x!==c&&x.gw===t), hoe=z>=70?"Vrij zeker":z>=45?"Redelijk zeker":"Nog open";
  return `${hoe}: in ${z}% van onze nabootsingen is dit de beste week.${t!==best&&top-d.punten[i]>=.5?` GW${t} levert gemiddeld meer op${ander?`, maar die is voor je ${ander.naam}`:""}.`:""}`;
}
function kwWeek(T,chip,gw){
  const K=T.kompas, i=K.weken.findIndex(w=>w.gw===gw), w=K.weken[i], d=K.chips[chip], p=d.punten[i];
  const soort=w.dubbel.length?`${kwLijst(w.dubbel.map(c=>esc(clubNaam(c))))} ${w.dubbel.length>1?"spelen":"speelt"} twee keer`:w.leeg.length?`${w.leeg.length} ${w.leeg.length>1?"clubs spelen":"club speelt"} niet`:w.kans_dubbel>=5?`${w.kans_dubbel}% kans op clubs met twee duels`:w.kans_leeg>=5?"Een paar clubs spelen dan niet":"";
  return `<b>GW${gw}</b><span>${p>=.5?`${Math.round(p)} ${Math.round(p)===1?"punt":"punten"}`:"Levert bijna niets op"}${soort?`<small>${soort}</small>`:""}</span>`;
}
function plKompas(T){
  const K=T.kompas; if(!K||!K.weken.length) return "";
  const nieuw=K.weken.filter(w=>w.dubbel.length), rc=T.chips.filter(c=>c.rivalen!=null), R=(T.kans.alle||[]).length-1;
  const rijen=T.chips.filter(c=>K.chips[c.chip]).map(c=>{
    const d=K.chips[c.chip], top=Math.max(1,...d.punten), best=kwBeste(T,c), kies=KWK[c.chip]??best??K.weken[0].gw, n=c.nu;
    const nu=n?.drie==null?"":`Hem nu spelen brengt je kans op de top 3 van ${kom(n.plan_drie)}% naar ${kom(n.drie)}%.`;
    return `<div class="kwc"><div class="kwk"><h3>${esc(c.naam)}</h3><strong>${best?`GW${best}`:"Nog open"}</strong></div>
      <div class="kws" role="slider" tabindex="0" data-kw="${c.chip}" aria-label="${esc(c.naam)} per week" aria-valuemin="${K.weken[0].gw}" aria-valuemax="${K.weken[K.weken.length-1].gw}" aria-valuenow="${kies}" aria-valuetext="GW${kies}">${K.weken.map((w,i)=>`<i class="${w.gw===best?"top ":""}${w.gw===kies?"kies ":""}${w.dubbel.length?"kwd":w.kans_dubbel>=5?"kwm":w.leeg.length||w.kans_leeg>=5?"kwv":""}"><u style="height:${Math.max(4,d.punten[i]/top*100).toFixed(0)}%"></u></i>`).join("")}</div>
      <div class="kwa"><span>GW${K.weken[0].gw}</span><span>GW${K.weken[K.weken.length-1].gw}</span></div>
      <p class="kww">${kwWeek(T,c.chip,kies)}</p><p class="plt">${best?kwZin(T,c)+" ":""}${nu}</p></div>`; }).join("");
  if(!rijen) return "";
  const f=T.dubbel?.bevestigd||nieuw.length?[]:Object.entries(T.dubbel?.finale||{}).filter(x=>x[1]>50&&x[1]<100);
  return `<section class="plv kompas"><h2>Chipkompas</h2>
    ${nieuw.length?`<p class="kwn">${ik("vink",18)}<span>${nieuw.map(w=>`<b>GW${w.gw} is bevestigd als dubbele gameweek</b> voor ${kwLijst(w.dubbel.map(c=>esc(clubNaam(c))))}.`).join("<br>")}</span></p>`
      :`<p class="plt">FPL heeft nog geen dubbele gameweek bevestigd, dus houd je chips vast. Zodra dat gebeurt, staat het hier bovenaan.</p>`}
    <div class="kwr">${rijen}</div>
    <p class="kwl"><span><i class="kwm"></i>misschien dubbel</span><span><i class="kwd"></i>zeker dubbel</span><span><i class="kwv"></i>clubs vrij</span></p>
    <p class="plt">${rc.length&&rc.every(c=>c.rivalen===R)?`Al je ${R} rivalen hebben deze chips ook nog. `:""}${f.length?`Waarschijnlijk in de finale van de EFL Cup: ${f.map(([c,k])=>`${esc(clubNaam(c))} (${k}%)`).join(" en ")}. Wie de finale haalt, speelt niet in GW${T.dubbel.finale_gw} en krijgt later een week met twee duels.`:""}</p></section>`;
}
function kwZet(el,gw){
  const T=plVan(), W=T.kompas.weken, chip=el.dataset.kw; gw=Math.min(W[W.length-1].gw,Math.max(W[0].gw,gw));
  KWK[chip]=gw; [...el.children].forEach((x,i)=>x.classList.toggle("kies",W[i].gw===gw));
  el.setAttribute("aria-valuenow",gw); el.setAttribute("aria-valuetext",`GW${gw}`); el.parentElement.querySelector(".kww").innerHTML=kwWeek(T,chip,gw);
}
{ const wijs=e=>{ const el=e.target.closest?.("[data-kw]"); if(!el||e.type==="pointermove"&&!(e.buttons&1)) return;
    const r=el.getBoundingClientRect(), n=el.children.length; kwZet(el,plVan().kompas.weken[Math.min(n-1,Math.max(0,Math.floor((e.clientX-r.left)/r.width*n)))].gw); };
  document.addEventListener("pointerdown",wijs); document.addEventListener("pointermove",wijs);
  document.addEventListener("keydown",e=>{ const el=e.target.closest?.("[data-kw]"), s={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1}[e.key]; if(!el||!s) return; e.preventDefault(); kwZet(el,+el.getAttribute("aria-valuenow")+s); }); }
