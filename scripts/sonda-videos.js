// Sonda dos vídeos em HLS (Sport TV): vê o que a Kaltura responde a cada passo (lista, variante e primeiro bocado do
// vídeo), com e sem a indicação de que o pedido vem do VAR, e abre o site num Chrome a sério para ver se o vídeo toca.
// Corre no GitHub (.github/workflows/sonda-videos.yml). Os registos são públicos: as chaves dos endereços ficam tapadas.
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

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
if (!process.env.BROWSER || process.env.BROWSER === "chrome") for (const v of hls.slice(0, 3)) {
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

// os títulos estrangeiros no site em português: quantos o servidor ainda não traduziu, e porquê
if (!process.env.LOCAL) {
  const itens = await fetch(`${SITE}/api/items?limit=400`).then((r) => r.json()).catch(() => []);
  // os títulos que já nasceram em português têm de ficar como a fonte os escreveu
  const limpo = (t) => String(t || "").split("\n").map((l) => l.trim()).find(Boolean)?.replace(/==/g, "").replace(/\s+/g, " ").slice(0, 140) || "";
  const nossos = itens.filter((x) => x.raw && x.orig === "pt"), mudados = nossos.filter((x) => limpo(x.t?.pt) !== limpo(x.text));
  linha(`\ntítulos já em português: ${mudados.length} de ${nossos.length} reescritos · línguas das notícias por tratar: ${JSON.stringify(itens.filter((x) => x.raw).reduce((o, x) => ({ ...o, [x.orig]: (o[x.orig] || 0) + 1 }), {}))}`);
  for (const x of [...mudados].sort((a, b) => /R\$/.test(b.t.pt) - /R\$/.test(a.t.pt)).slice(0, 8)) linha(`    ${limpo(x.text)}\n      → ${limpo(x.t.pt)}`);
  const deFora = itens.filter((x) => x.raw && x.orig && x.orig !== "pt"), faltam = deFora.filter((x) => !x.tr?.pt);
  linha(`\nem português: ${faltam.length} de ${deFora.length} títulos estrangeiros por traduzir${faltam.length ? ` · o mais antigo há ${Math.round((Date.now() - Math.min(...faltam.map((x) => x.ts))) / 60000)} min` : ""} · tradutor: ${JSON.stringify(await fetch(`${SITE}/api/tradutor/estado`).then((r) => r.json()).catch((e) => e.message))}`);
}

// no browser (BROWSER: chrome, msedge, webkit ou firefox): abre o site, carrega em vídeos da Sport TV e regista os
// acontecimentos do leitor, com o tamanho da imagem em cada um
const pw = createRequire(import.meta.url)("playwright-core");
const qual = process.env.BROWSER || "chrome";
const b = qual === "webkit" || qual === "firefox" ? await pw[qual].launch() : await pw.chromium.launch({ channel: qual });
const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
await p.addInitScript(() => {
  window.__ev = [];
  for (const t of ["loadstart", "loadedmetadata", "resize", "loadeddata", "playing", "error", "stalled"]) document.addEventListener(t, (e) => {
    const v = e.target;
    if (v?.tagName === "VIDEO" && v.controls) window.__ev.push(`${t} ${v.videoWidth}x${v.videoHeight}${v.error ? ` erro ${v.error.code} ${v.error.message}` : ""}`);
  }, true);
});
// com LOCAL=1, as páginas vêm do web/dist deste ramo e só os dados (/api) do site publicado: vê-se a correção antes de sair
if (process.env.LOCAL) {
  const TIPOS = { ".js": "text/javascript", ".css": "text/css", ".html": "text/html", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".json": "application/json" };
  await p.route((u) => u.origin === new URL(SITE).origin && !u.pathname.startsWith("/api/"), (rota) => {
    const f = path.join("web/dist", path.normalize(new URL(rota.request().url()).pathname));
    const real = fs.existsSync(f) && fs.statSync(f).isFile() ? f : "web/dist/index.html";
    return rota.fulfill({ body: fs.readFileSync(real), contentType: TIPOS[path.extname(real)] || "application/octet-stream" });
  });
}
const externo = (u) => /kaltura\.com\/(p\/|scf)|hls\.js/i.test(u) && !/thumbnail/.test(u);
p.on("requestfailed", (r) => { if (externo(r.url())) linha("   pedido falhado:", r.failure()?.errorText, curto(r.url()).slice(0, 120)); });
p.on("response", (r) => { if (externo(r.url()) && r.status() >= 400) linha("   resposta", r.status(), curto(r.url()).slice(0, 120)); });
linha(`\n== ${qual} ${b.version()} em ${process.platform}${process.env.LOCAL ? ", com o código deste ramo" : ", com o site publicado"} ==`);
await p.goto(SITE, { waitUntil: "domcontentloaded" });
await p.waitForSelector(".vcard .vwatch", { timeout: 40000 });
await p.waitForTimeout(4000);
linha("diz que toca HLS sozinho:", await p.evaluate(() => document.createElement("video").canPlayType("application/vnd.apple.mpegurl") || "não"), "· H.264:", await p.evaluate(() => document.createElement("video").canPlayType('video/mp4; codecs="avc1.4d401f"') || "não"));
const cartoes = p.locator('.vcard:has(a[href*="sporttv.pt"])');
const total = await cartoes.count();
linha("cartões da Sport TV:", total);
let falhas = 0, vistos = 0;
for (let i = 1; i < total && vistos < 5 && process.env.SO !== "linguas"; i++) {
  const c = cartoes.nth(i);
  await p.evaluate(() => { window.__ev = []; });
  await c.locator(".vwatch").dispatchEvent("click"); // (a faixa dos Destaques anda sozinha: um clique normal esperava que parasse)
  await p.waitForTimeout(6000);
  const r = await c.evaluate((el) => { const v = el.querySelector("video.vplayer"); return { falha: !!el.querySelector(".vfalha"), tempo: v?.currentTime ?? null, largura: v?.videoWidth ?? null }; });
  vistos++;
  if (r.falha || !(r.tempo > 0)) falhas++;
  linha(`-- ${(await c.innerText()).replace(/\s+/g, " ").slice(0, 60)}\n   ${JSON.stringify(r)}\n   ${(await p.evaluate(() => window.__ev)).slice(0, 14).join(" → ")}`);
  const fechar = c.locator("button.textbtn", { hasText: "Fechar" });
  if (await fechar.count()) await fechar.dispatchEvent("click");
}
linha(`resultado: ${vistos - falhas} de ${vistos} tocaram`);
// as línguas: escolhe o espanhol e vê se o Google Tradutor responde ao browser e se os títulos mudam
if (await p.locator(".lingbtn").count()) {
  const google = [];
  p.on("response", (r) => { if (/translate\.googleapis/.test(r.url())) google.push(r.status()); });
  p.on("requestfailed", (r) => { if (/translate\.googleapis/.test(r.url())) google.push(r.failure()?.errorText); });
  const titulos = () => p.$$eval(".ctitle", (l) => l.slice(0, 40).map((x) => x.textContent));
  // em português: os títulos estrangeiros que o servidor não traduziu e que o browser tem de traduzir
  if (process.env.LOCAL) {
    await p.waitForTimeout(8000);
    const itens = await fetch(`${SITE}/api/items?limit=400`).then((r) => r.json()).catch(() => []);
    const originais = new Set(itens.filter((x) => x.raw && x.orig && x.orig !== "pt" && !x.tr?.pt && Date.now() - x.ts > 120e3).map((x) => String(x.t?.pt || "").replace(/==/g, "")));
    const vistos = await titulos(), porTraduzir = vistos.filter((t) => originais.has(t));
    linha(`\nportuguês: ${porTraduzir.length} de ${vistos.length} títulos ainda na língua de origem · pedidos ao Google: ${google.length} (${[...new Set(google)].join(", ")})`);
    for (const t of porTraduzir.slice(0, 8)) linha("    ficou:", t.slice(0, 120));
    for (const t of vistos.slice(0, 12)) linha("   ", t.slice(0, 130));
    // os dois endereços que o servidor usa: com «pt» o Google escreve em português do Brasil
    for (const url of ["https://translate.googleapis.com/translate_a/single?client=gtx", "https://clients5.google.com/translate_a/single?client=dict-chrome-ex"]) {
      for (const tl of ["pt", "pt-PT"]) linha(`    ${new URL(url).hostname} ${tl}:`, await fetch(`${url}&sl=auto&tl=${tl}&dt=t`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: `q=${encodeURIComponent("El portero del equipo está hablando con el delantero. El entrenador tendrá que pagar una multa de casi 11.000 euros. Coach fined almost €11,000.")}` }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status)))).then((d) => d[0].map((x) => x[0]).join("")).catch((e) => e.message));
    }
    google.length = 0;
  }
  const antes = new Set(await titulos());
  await p.locator(".lingbtn").dispatchEvent("click");
  await p.locator(".lingmenu .srcrow", { hasText: "Español" }).dispatchEvent("click");
  await p.waitForTimeout(12000);
  const depois = await titulos(), mudaram = depois.filter((t) => !antes.has(t));
  linha(`\nlínguas: ${mudaram.length} de ${depois.length} títulos em espanhol · pedidos ao Google: ${google.length} (${[...new Set(google)].join(", ")})`);
  for (const t of mudaram.slice(0, 6)) linha("   ", t.slice(0, 130));
  const iguais = depois.filter((t) => antes.has(t));
  if (iguais.length) {
    const itens = await fetch(`${SITE}/api/items?limit=400`).then((r) => r.json()).catch(() => []);
    linha("  ficaram iguais:");
    for (const t of iguais.slice(0, 15)) { const it = itens.find((x) => Object.values(x.t || {}).some((y) => String(y).replace(/==/g, "") === t)); linha("   ", t.slice(0, 110), "|", JSON.stringify({ orig: it?.orig, raw: it?.raw, tr: it?.tr, linguas: Object.keys(it?.t || {}) })); }
  }
  if (process.env.LOCAL && !mudaram.length) falhas++;
}
await b.close();
if (process.env.LOCAL && falhas) process.exitCode = 1;
