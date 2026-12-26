// Sonda das fontes de jogos das modalidades (clubes, federações, Sofascore): o que responde e o que traz.
// Uso: SITE=https://o-teu-site node scripts/sonda-modalidades.js
const SITE = (process.env.SITE || "http://localhost:3001").replace(/\/$/, "");
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const limpa = (h) => h.replace(/<(script|style|svg|noscript)\b[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const mes = new Date().toISOString().slice(0, 7);
const URLS = [
  "https://www.fcporto.pt/", "https://www.fcporto.pt/pt/calendario", "https://www.fcporto.pt/pt/jogos", "https://www.fcporto.pt/pt/agenda", "https://www.fcporto.pt/pt/modalidades",
  "https://www.slbenfica.pt/pt-pt", "https://www.slbenfica.pt/pt-pt/calendario", "https://www.slbenfica.pt/pt-pt/jogos", "https://www.slbenfica.pt/pt-pt/rss/noticias.xml",
  "https://www.sporting.pt/pt", `https://www.sporting.pt/pt/agenda/listing?d=${mes}`, `https://www.sporting.pt/pt/agenda/calendar?d=${mes}`, `https://www.sporting.pt/en/agenda/listing?d=${mes}`,
  "https://www.fpb.pt/calendario/", "https://www.fpb.pt/", "https://portal.fpa.pt/", "https://www.fpa.pt/", "https://www.fpvoleibol.pt/", "https://fpvoleibol.pt/", "https://fpp.pt/", "https://www.hoqueipatins.pt/",
  "https://www.zerozero.pt/agenda", "https://www.zerozero.pt/equipa/fc-porto/9", "https://www.zerozero.pt/rss/zapping",
  "https://api.sofascore.com/api/v1/sport/handball/categories",
];
const r = await Promise.all(URLS.map(async (u) => {
  const t0 = Date.now();
  try {
    const x = await fetch(u, { headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml,*/*;q=0.8", "Accept-Language": "pt-PT,pt;q=0.9" }, signal: AbortSignal.timeout(20000) }), h = await x.text();
    const links = [...new Set([...h.matchAll(/href\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]).filter((l) => /calend|jogos|agenda|fixture|match/i.test(l)))].slice(0, 25);
    return { u, linha: `${x.status} ${Math.round(h.length / 1024)}KB ${Date.now() - t0}ms → ${x.url === u ? "" : x.url}`, links, h };
  } catch (e) { return { u, linha: `${e.message} ${e.cause?.code || ""}`, links: [], h: "" }; }
}));
for (const x of r) {
  console.log(`== ${x.u} == ${x.linha}`);
  if (x.links.length) console.log("   ligações:", x.links.join(" "));
  const t = limpa(x.h), i = Math.max(0, t.search(/calend[aá]rio|pr[oó]ximos jogos|agenda|andebol/i) - 100);
  if (/agenda|calend|jogos|zapping/.test(x.u)) console.log("   texto:", t.slice(i, i + 900));
}
const dia = new Date(Date.now() + 86400e3).toISOString().slice(0, 10);
for (const u of [`https://api.sofascore.com/api/v1/sport/handball/scheduled-events/${dia}`]) {
  try { const x = await (await fetch(`${SITE}/api/retransmissor/testar?u=${encodeURIComponent(u)}`, { signal: AbortSignal.timeout(90000) })).json(); console.log("== do servidor ==", u, JSON.stringify(x).slice(0, 1500)); } catch (e) { console.log("== do servidor ==", u, e.message); }
}
try { const z = await (await fetch(`${SITE}/api/zapping`)).json(), l = Array.isArray(z) ? z : z.jogos || []; console.log("== grelha de televisão ==", l.length, "da", new Date(l[0]?.inicio).toISOString(), "a", new Date(l.at(-1)?.inicio).toISOString(), JSON.stringify([...new Set(l.map((q) => q.qualificador))])); } catch (e) { console.log(e.message); }
process.exit(0);
