// Sonda dos vídeos em HLS (Sport TV): vê o que a Kaltura responde a cada passo (lista, variante e primeiro bocado do
// vídeo), com e sem a indicação de que o pedido vem do VAR, e abre o site num Chrome a sério para ver se o vídeo toca.
// Corre no GitHub (.github/workflows/sonda-videos.yml). Os registos são públicos: as chaves dos endereços ficam tapadas.
import { createRequire } from "node:module";

const SITE = (process.env.SITE || "").replace(/\/$/, "");
const linha = (...x) => console.log(...x);
const curto = (u) => String(u).replace(/([?&/](?:ks|token|hdnts|hdnea|Policy|Signature|Key-Pair-Id)[=/])[^&/]+/gi, "$1…").slice(0, 230);
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
const CASOS = { "sem referência": {}, "com referência do VAR": { Referer: `${SITE}/`, Origin: SITE } };

async function pedir(u, cab, bytes) {
  try {
    const r = await fetch(u, { headers: { "User-Agent": UA, ...cab, ...(bytes ? { Range: "bytes=0-1023" } : {}) }, signal: AbortSignal.timeout(15000) });
    const t = await r.text();
    return { ok: r.ok, url: r.url, t, resumo: `${r.status} · ${r.headers.get("content-type")} · CORS ${r.headers.get("access-control-allow-origin") || "-"} · ${new URL(r.url).hostname}${r.headers.get("x-kaltura") ? ` · x-kaltura ${r.headers.get("x-kaltura")}` : ""}${r.ok ? "" : ` · ${t.slice(0, 120).replace(/\s+/g, " ")}`}` };
  } catch (e) { return { ok: false, resumo: `erro ${e.message} ${e.cause?.code || ""}` }; }
}
const primeira = (t, base) => { const l = String(t).split("\n").map((x) => x.trim()).find((x) => x && !x.startsWith("#")); return l ? new URL(l, base).href : null; };

const lista = await fetch(`${SITE}/api/videos/latest?limit=80`).then((r) => r.json());
const hls = lista.filter((v) => v.embed?.tipo === "hls" && v.source === "Sport TV");
linha(`vídeos: ${lista.length} · Sport TV em HLS: ${hls.length}`);
for (const v of hls.slice(0, 3)) {
  linha(`\n== ${v.title} · publicado há ${Math.round((Date.now() - v.created_time) / 60000)} min`);
  linha("   src:", curto(v.embed.src));
  for (const [nome, cab] of Object.entries(CASOS)) {
    const m = await pedir(v.embed.src, cab);
    linha(`   ${nome} | lista: ${m.resumo}`);
    if (!m.ok) continue;
    const u2 = primeira(m.t, m.url), p = u2 && await pedir(u2, cab);
    linha(`   ${nome} | variante: ${p?.resumo || "-"} | ${curto(u2)}`);
    if (!p?.ok) continue;
    if (/#EXT-X-KEY/.test(p.t)) linha("   cifrado:", curto(p.t.match(/#EXT-X-KEY[^\n]*/)[0]));
    const u3 = primeira(p.t, p.url), s = u3 && await pedir(u3, cab, true);
    linha(`   ${nome} | primeiro bocado: ${s?.resumo || "-"} | ${curto(u3)}`);
  }
}

// no Chrome: abre o site, carrega num vídeo da Sport TV e diz que pedidos falham
const { chromium } = createRequire(import.meta.url)("playwright-core");
const b = await chromium.launch({ channel: "chrome", args: ["--autoplay-policy=no-user-gesture-required"] });
const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
const externo = (u) => /kaltura|jsdelivr|hls/i.test(u);
const vistos = new Set();
p.on("response", (r) => { if (!externo(r.url())) return; const k = `${r.status()} ${curto(r.url())}`; if (!vistos.has(k) && vistos.size < 40) { vistos.add(k); linha("   resposta", k); } });
p.on("requestfailed", (r) => { if (externo(r.url())) linha("   FALHOU", r.failure()?.errorText, curto(r.url())); });
p.on("console", (m) => { if (m.type() === "error" && externo(m.text())) linha("   consola:", curto(m.text())); });
linha("\n== no Chrome ==");
await p.goto(SITE, { waitUntil: "domcontentloaded" });
await p.waitForSelector(".vcard .vwatch", { timeout: 40000 });
await p.waitForTimeout(6000);
const titulos = new Set(hls.map((v) => v.title));
const cartoes = p.locator(".vcard");
for (let i = 0, feitos = 0; i < await cartoes.count() && feitos < 3; i++) {
  const c = cartoes.nth(i), t = await c.innerText();
  if (![...titulos].some((x) => t.includes(x))) continue;
  feitos++;
  linha(`\n-- ${t.split("\n").find((x) => titulos.has(x)) || t.slice(0, 60)}`);
  await c.locator(".vwatch").click();
  await p.waitForTimeout(9000);
  linha("   resultado:", JSON.stringify(await c.evaluate((el) => { const v = el.querySelector("video.vplayer"); return { falha: !!el.querySelector(".vfalha"), video: v && { tempo: v.currentTime, estado: v.readyState, largura: v.videoWidth, erro: v.error?.message || null } }; })));
  const fechar = c.locator("button.textbtn", { hasText: "Fechar" });
  if (await fechar.count()) await fechar.click();
}
await b.close();
