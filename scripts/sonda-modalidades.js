// Diagnóstico passageiro do calendário do FC Porto
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const ler = async (u) => { const r = await fetch(u, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(40000) }); return [r.status, await r.text()]; };
const [, pag] = await ler("https://www.fcporto.pt/pt/agenda");
const js = pag.match(/\/js\/app\.[a-f0-9]+\.js/)?.[0], [st, t] = await ler("https://www.fcporto.pt" + js);
console.log("PÁG", js, st, t.length);
for (const [re, a, b] of [[/occurrences\?locale/g, 1200, 900], [/apiInfo\s*[:=]/g, 60, 400], [/bundle:"/g, 200, 300], [/api\.app\.fcporto/g, 200, 300]]) for (const m of [...t.matchAll(re)].slice(0, 3)) console.log("PÁG", re.source, m.index, JSON.stringify(t.slice(Math.max(0, m.index - a), m.index + b)));
process.exit(0);
