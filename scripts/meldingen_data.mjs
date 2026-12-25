/* data/meldingen.json: wat elke manager in de laatste afgeronde gameweek beleefde, voor de meldingen.
   Gebruikt dezelfde rekenregels als de app, zodat een melding nooit iets anders zegt dan de Prijzenpagina. */
import {readFileSync,writeFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {maakRegels} from "./next_regels.mjs";

/* [sleutel, kant, naam in de melding] */
const GEWONNEN=[["score","win","Weekwinnaar"],["bandfout","win","Perfecte kapitein"],["coach","win","Perfecte opstelling"],["gok","win","Beste gok"],["transfer","win","Transferslag"],
  ["klim","win","Klimmer"],["muur","win","De Muur"],["bonus","win","Bonuskoning"],["elftal","win","Elftal van de league"],["een","win","Einzelgänger"]];
const PIJNLIJK=[["bank","ver","Bankdrama"],["transfer","ver","Miskoop"],["spijt","win","Spijttransfer"],["muur","ver","Het Vergiet"],["klim","ver","Daler"],["nullen","ver","Blanco's"]];

export function maak(D){
  const R=maakRegels(D), gw=R.laatste, A=D.arena||{}; if(gw==null) return null;
  const P=R.prijzen(gw), B=R.beker(), per={}, st=R.stand(gw);
  const wie=(l,e)=>l.filter(([k,kant])=>(k!=="een"||P.een.ver.length)&&(k!=="bank"||P.bank.rij.find(r=>r.e===e)?.v>0)&&P[k]?.[kant]?.includes(e)).map(x=>x[2]);
  const nieuw=R.records().filter(r=>r.nieuw&&r.k!=="laag");
  for(const e of R.es(gw)){
    const d=(A.duels?.[gw]||[]).find(x=>x.b&&x.gespeeld&&!x.voorlopig&&(x.a===e||x.b===e)), t=(A.tabel||[]).find(x=>x.entry===e);
    const bk=B?.vast?B.rondes.flatMap((r,i)=>r.map(p=>({...p,i}))).find(p=>B.namen[p.i][1]===gw&&p.w&&(p.a===e||p.b===e)):null;
    per[e]={punten:R.week(gw,e).score,plek:st[e].plek,gewonnen:wie(GEWONNEN,e),pijnlijk:wie(PIJNLIJK,e),records:nieuw.filter(r=>r.wie.some(w=>w.e===e&&w.g===gw)).map(r=>r.t),
      duel:d?{tegen:d.a===e?d.b:d.a,ik:d.a===e?d.sa:d.sb,ander:d.a===e?d.sb:d.sa,uit:!d.winnaar?"g":d.winnaar===e?"w":"v"}:null,
      arena:A.laatste_gw===gw&&t?{plek:t.plek,vorige:t.plek_vorige}:null,
      beker:bk?{ronde:B.namen[bk.i][0],door:bk.w===e,tegen:bk.a===e?bk.b:bk.a,ik:bk.a===e?bk.sa:bk.sb,ander:bk.a===e?bk.sb:bk.sa,volgende:B.namen[bk.i+1]||null}:null};
  }
  /* Wie speelt er in de volgende gameweek voor de beker? Alleen als beide namen vaststaan. */
  const i=B?.vast?B.namen.findIndex(([,g])=>g===gw+1):-1;
  return {gw,opgehaald:D.gegenereerd||null,per,beker:i<0?null:{gw:gw+1,ronde:B.namen[i][0],paren:B.rondes[i].filter(p=>p.a&&p.b).map(p=>[p.a,p.b])}};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const map=new URL("../data/",import.meta.url), uit=maak(JSON.parse(readFileSync(new URL("awards.json",map),"utf8")));
  if(uit) writeFileSync(new URL("meldingen.json",map),JSON.stringify(uit));
}
