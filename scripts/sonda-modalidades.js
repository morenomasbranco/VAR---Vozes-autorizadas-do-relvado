// Diagnóstico passageiro: como está a página da VSPORTS
const UA = { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36", "Accept-Language": "pt-PT,pt;q=0.9" };
const ler = async (u) => { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(20000) }); return [r, await r.text()]; };
const [r, h] = await ler("https://vsports.pt/");
console.log("VSP", r.status, r.url, h.length, "GOLO!", (h.match(/GOLO!/g) || []).length, "Resumo", (h.match(/Resumo/g) || []).length, "/vod/", (h.match(/\/vod\//g) || []).length, "/story", (h.match(/\/story/g) || []).length);
const links = [...new Set([...h.matchAll(/href="([^"]+)"/g)].map((m) => m[1].replace(/\?.*/, "")))]; console.log("VSP ligações", links.length, JSON.stringify(links.filter((x) => /vsports/.test(x)).slice(0, 70)));
for (const re of [/GOLO!/g, /\/story/g, /Resumo/g]) for (const m of [...h.matchAll(re)].slice(1, 3)) console.log("VSP", re.source, JSON.stringify(h.slice(Math.max(0, m.index - 900), m.index + 900).replace(/\s+/g, " ")));
console.log("VSP scripts", JSON.stringify([...h.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]).slice(0, 30)));
console.log("VSP api", JSON.stringify([...new Set(h.match(/["'(][^"'()\s]*(?:api|ajax|json|load)[^"'()\s]{0,80}["')]/gi) || [])].slice(0, 30)));
process.exit(0);
