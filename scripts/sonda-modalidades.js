// Sonda das fontes de jogos das modalidades: traz as páginas inteiras (comprimidas, em base64) para o registo, para se
// fazerem e corrigirem os leitores com os dados verdadeiros. Uso: node scripts/sonda-modalidades.js [endereço…]
import { gzipSync } from "node:zlib";
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const URLS = process.argv.length > 2 ? process.argv.slice(2) : [
  "https://api.app.fcporto.pt/v2/calendars/fcporto.ics", "https://www.fcporto.pt/pt/agenda", "https://www.slbenfica.pt/pt-pt/agora/agenda", "https://sporting.pt/",
  "https://www.fpb.pt/calendario/", "https://www.fpb.pt/agenda/", "https://portal.fpa.pt/agenda/", "https://www.hoqueipatins.pt/agenda/", "https://www.hoqueipatins.pt/jogos-em-direto/", "https://www.hoqueipatins.pt/jogos-na-tv/",
  "https://www.portugalvoleibol.com/", "https://fpvoleibol.pt/", "https://sporting.pt/assets/matches-DYuzTQSn.js", "https://sporting.pt/assets/useMatch-go8eWAO9.js",
];
await Promise.all(URLS.map(async (u, i) => {
  const t0 = Date.now();
  try {
    const x = await fetch(u, { headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml,*/*;q=0.8", "Accept-Language": "pt-PT,pt;q=0.9" }, signal: AbortSignal.timeout(25000) }), h = await x.text();
    const linhas = [`@@${i}@@ INICIO ${x.status} ${h.length} ${Date.now() - t0}ms ${x.headers.get("content-type")} ${u} ${x.url}`];
    for (const p of gzipSync(h).toString("base64").match(/.{1,4000}/g) || []) linhas.push(`@@${i}@@ ${p}`);
    console.log(linhas.join("\n"));
  } catch (e) { console.log(`@@${i}@@ INICIO ERRO ${u} ${e.message} ${e.cause?.code || ""}`); }
}));
process.exit(0);
