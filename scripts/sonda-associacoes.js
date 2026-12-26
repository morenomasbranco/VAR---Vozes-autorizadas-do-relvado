// Sonda das 22 associações: o que o site em produção tem de cada uma, e por que caminho se consegue ler o site dela
// (a partir daqui, pelo Google News e pelas pontes do servidor).
// Uso: SITE=https://o-teu-site node scripts/sonda-associacoes.js
import fs from "node:fs";
import { lerLista } from "../server/sources/oficiais.js";
const SITE = (process.env.SITE || "http://localhost:3001").replace(/\/$/, "");
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const json = async (u, prazo = 30000) => { const r = await fetch(u, { signal: AbortSignal.timeout(prazo) }); if (!r.ok) throw new Error(`respondeu ${r.status}`); return r.json(); };
const quando = (t) => (t ? new Date(t).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—");
const fontes = JSON.parse(fs.readFileSync(new URL("../oficiais.json", import.meta.url))).fontes.filter((f) => f.grupo === "af");
const dir = {}; // fonte → o que se leu daqui
const t0 = Date.now();
await Promise.all([0, 1, 2, 3, 4, 5].map(async (k) => {
  for (const f of fontes.filter((_, i) => i % 6 === k)) {
    const t = Date.now();
    try {
      const r = await fetch(f.url, { headers: { "User-Agent": UA, "Accept-Language": "pt-PT,pt;q=0.9" }, signal: AbortSignal.timeout(12000) });
      const h = await r.text(), l = f.link ? lerLista(h, r.url, f.link) : [];
      dir[f.id] = `${r.status} ${Math.round(h.length / 1024)}KB ${l.length || (h.match(/<item>/g) || []).length} itens, última ${quando(l.map((x) => x.ts).filter(Boolean).sort((a, b) => b - a)[0])} (${Date.now() - t} ms)`;
    } catch (e) { dir[f.id] = `${e.message} ${e.cause?.code || ""} (${Date.now() - t} ms)`; }
  }
}));
console.log(`== daqui ==  ${Date.now() - t0} ms`);
for (const f of fontes) console.log(f.id, "|", dir[f.id]);
const hosts = [...new Set(fontes.map((f) => new URL(f.url).hostname.replace(/^www\./, "")))].filter((h) => /\./.test(h) && !/fastly/.test(h));
console.log("== Google News ==");
for (const j of ["7d", "21d"]) {
  const n = await Promise.all(hosts.map(async (h) => { try { const x = await (await fetch(`https://news.google.com/rss/search?q=${encodeURIComponent(`site:${h} when:${j}`)}&hl=pt-PT&gl=PT&ceid=PT:pt-150`, { signal: AbortSignal.timeout(15000) })).text(); return `${h} ${(x.match(/<item>/g) || []).length}`; } catch (e) { return `${h} ${e.message}`; } }));
  console.log(j, "|", n.join(" · "));
}
for (const h of ["afleiria.fpf.pt", "afsetubal.fpf.pt", "afsantarem.fpf.pt", "afguarda.fpf.pt", "afaveiro.fpf.pt"]) {
  const x = await (await fetch(`https://news.google.com/rss/search?q=${encodeURIComponent(`site:${h} when:21d`)}&hl=pt-PT&gl=PT&ceid=PT:pt-150`)).text();
  for (const it of x.split("<item>").slice(1, 9)) console.log(h, "|", it.match(/<title>(.*?)<\/title>/)?.[1], "|", it.match(/<source[^>]*>.*?<\/source>/)?.[0], "|", it.match(/<pubDate>(.*?)</)?.[1]);
}
console.log("== em produção ==");
const [d, est] = await Promise.all([json(`${SITE}/api/distritais`), json(`${SITE}/api/oficiais/estado`)]);
for (const o of d.orgs) {
  const l = d.noticias?.[o.key] || [], n = {};
  for (const x of l) n[x.tipo] = (n[x.tipo] || 0) + 1;
  console.log(o.nome, "|", JSON.stringify(n), "| posts", (d.posts?.[o.key] || []).length, "| última", quando(l[0]?.ts), "|", est.filter((f) => f.org === o.nome).map((f) => `${f.id.split("-")[1]}: ${f.modo} ${f.ok ? `ok ${f.lidos}` : f.erro}`).join(" · "));
}
for (const u of ["https://afbeja.fpf.pt/Noticias", "https://afporto.pt/noticias/"]) {
  try { const r = await json(`${SITE}/api/retransmissor/testar?u=${encodeURIComponent(u)}`, 60000); console.log("pontes", u, JSON.stringify(r.resultados).slice(0, 900)); } catch (e) { console.log("pontes", u, e.message); }
}
process.exit(0);
