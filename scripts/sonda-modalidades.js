// Diagnóstico passageiro do calendário do FC Porto
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const ler = async (u) => { const r = await fetch(u, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(40000) }); return [r.status, await r.text()]; };
const [, pag] = await ler("https://www.fcporto.pt/pt/agenda");
const js = pag.match(/\/js\/app\.[a-f0-9]+\.js/)?.[0], [st, t] = await ler("https://www.fcporto.pt" + js);
console.log("PÁG", js, st, t.length);
const vistos = new Set();
for (const m of t.matchAll(/(agenda|calendar|event)s?\/|\/v2\/|startDate|start_date|from_date|date_from/gi)) { const k = Math.floor(m.index / 400); if (vistos.has(k)) continue; vistos.add(k); if (vistos.size > 40) break; console.log("PÁG", m.index, JSON.stringify(t.slice(Math.max(0, m.index - 160), m.index + 240))); }
process.exit(0);
