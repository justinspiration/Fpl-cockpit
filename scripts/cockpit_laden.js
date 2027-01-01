  /* Openen zonder wachten: de vorige cijfers staan in de opslag van de telefoon.
     Zijn die jonger dan drie uur, dan staat de pagina er meteen en komt de nieuwe
     versie op de achtergrond. Anders wachten we op het net, met de oude als terugval. */
  let D, gebruikt = null, fouten = [];
  const KASTNAAM = "cockpit-data-1", KASTSLEUTEL = new URL("data/dashboard.json", location.href).href;
  const kast = await (window.caches ? caches.open(KASTNAAM).catch(() => null) : null);
  const netHaal = async () => {
    for (const bron of BRONNENLIJST) {
      try {
        const r = await fetch(bron, {cache: "no-store"});
        if (!r.ok) throw new Error("HTTP " + r.status);
        const t = await r.text(), d = JSON.parse(t);
        if (kast) await kast.put(KASTSLEUTEL, new Response(t, {headers: {"content-type": "application/json"}})).catch(() => {});
        gebruikt = bron;
        return d;
      } catch (e) { fouten.push(e.message); }
    }
    return null;
  };
  const bewaard = kast && await kast.match(KASTSLEUTEL).then(r => r && r.json()).catch(() => null);
  const oudheid = d => (Date.now() - new Date(d.gegenereerd).getTime()) / 36e5;
  window.__haalCijfers = netHaal;
  if (bewaard && oudheid(bewaard) < 3) {
    D = bewaard; gebruikt = "opslag";
  } else {
    D = await (bewaard ? Promise.race([netHaal(), new Promise(k => setTimeout(k, 9000))]) : netHaal());
    if (!D && bewaard) { D = bewaard; gebruikt = "opslag"; }
  }
  if (!D) {
    document.getElementById("laadscherm").innerHTML =
      '<b>Geen verbinding</b><p>De cijfers konden niet worden opgehaald. Controleer je internet en probeer het opnieuw.</p>' +
      '<button type="button">Probeer opnieuw</button>';
    document.querySelector("#laadscherm button").onclick = () => location.reload();
    return;
  }
