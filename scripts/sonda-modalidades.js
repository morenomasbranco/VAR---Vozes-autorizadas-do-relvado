// Diagnóstico passageiro: quanto demora o servidor a responder, durante um minuto
await new Promise((ok) => setTimeout(ok, 100000)); // as outras partes da sonda acabam primeiro, para não contarem
const S = process.env.SITE, t0 = Date.now(), o = [];
const pede = async (u) => { const t = Date.now(); try { const r = await fetch(S + u, { signal: AbortSignal.timeout(40000) }), b = await r.arrayBuffer(); return [Date.now() - t, r.status, b.byteLength]; } catch (e) { return [Date.now() - t, e.message]; } };
while (Date.now() - t0 < 50000) { const [ms] = await pede("/api/status"); o.push(ms); await new Promise((ok) => setTimeout(ok, 700)); }
console.log("VID", new Date().toISOString(), "status (ms):", o.join(" "));
for (const u of ["/api/videos/latest?limit=150", "/api/items?limit=400", "/api/efemerides?lang=pt", "/api/oficiais", "/api/memoria", "/api/saude"]) console.log("VID", u, JSON.stringify(await pede(u)));
process.exit(0);
