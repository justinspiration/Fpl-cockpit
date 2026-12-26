/* Automatische wissels en de band, zoals FPL ze na de laatste wedstrijd doorvoert. Wij rekenen ze alvast mee.
   Dit bestand staat ook in arena-melding. Een test bewaakt dat ze gelijk blijven, zodat app en meldingen dezelfde stand geven.
   ploeg = [[speler, factor, aanvoerder, vice], …] met plek 12 tot 15 als bank.
   van(id) = {p: GKP|DEF|MID|FWD, weg: klaar zonder te spelen, speelde}.
   Uit: p in de nieuwe volgorde, w = [[eruit, erin], …], open = hangt nog af van iemand die moet spelen. */
const MIN={DEF:3,MID:2,FWD:1};

export function wissel(ploeg,van){
  const p=ploeg.map(q=>[...q]), w=[]; let open=false;
  const c=p.find(q=>q[2]), v=p.find(q=>q[3]);
  if(c&&v&&c[1]>1&&v[1]&&van(c[0]).weg&&!van(v[0]).weg){ v[1]=c[1]; c[1]=1; open=!van(v[0]).speelde; }
  if(p.some(q=>!van(q[0]).p)) return {p,w,open:true};   /* Zonder posities valt er niets te wisselen */
  if(p.length!==15||p.slice(11).some(q=>q[1])) return {p,w,open};   /* Bench Boost: iedereen telt al */
  const past=(i,j)=>{ const uit=van(p[i][0]).p, erin=van(p[j][0]).p; if(uit==="GKP"||erin==="GKP") return uit===erin;
    return Object.entries(MIN).every(([k,n])=>p.slice(0,11).filter((q,x)=>x!==i&&van(q[0]).p===k).length+(erin===k)>=n); };
  for(let j=11;j<15;j++){
    if(van(p[j][0]).weg) continue;
    const i=p.findIndex((q,x)=>x<11&&van(q[0]).weg&&past(x,j)); if(i<0) continue;
    const uit=p[i], erin=p[j]; uit[1]=0; erin[1]=1; p[i]=erin; p[j]=uit; w.push([uit[0],erin[0]]); open||=!van(erin[0]).speelde;
  }
  return {p,w,open};
}
/* Wie een kaart krijgt zonder te spelen, telt voor FPL ook als gespeeld. duels = alle wedstrijden van de club deze week. */
export function speelstaat(stats,duels){
  const speelde=!!(stats?.minutes||stats?.yellow_cards||stats?.red_cards);
  return {speelde,weg:!!stats&&!speelde&&duels.every(f=>f.finished||f.finished_provisional)};
}
