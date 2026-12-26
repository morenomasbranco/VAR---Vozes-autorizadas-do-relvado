// Sonda das fontes de jogos das modalidades: traz as páginas inteiras (comprimidas, em base64) para o registo, para se
// fazerem e corrigirem os leitores com os dados verdadeiros. Uso: node scripts/sonda-modalidades.js [endereço…]
import { gzipSync } from "node:zlib";
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
// «POST endereço corpo» faz um pedido como o botão «ver mais» do site; «- endereço» tira os scripts, estilos e svg.
const URLS = process.argv.length > 2 ? process.argv.slice(2) : [
  "https://media.slbenfica.pt/scripts/benficadp/agenda.js", "https://live.hoqueipatins.pt/api/schedule", "https://www.hoqueipatins.pt/wp-content/themes/hoqueipatins-2026/dist/js/all.min.js",
  "https://fpv-web.dataproject.com/CompetitionMatches.aspx?ID=145", "https://fpv-web.dataproject.com/CompetitionMatches.aspx?ID=146", "https://fpv-web.dataproject.com/CompetitionHome.aspx?ID=145",
  "https://www.fpb.pt/wp-content/themes/fpbasquetebol/assets/js/calendario.js", "https://www.fpb.pt/wp-content/themes/fpbasquetebol/assets/js/filters.js", "https://www.fpb.pt/calendario/?competicao=11441",
  "https://www.slbenfica.pt/pt-pt/futebol/calendario", "https://ws.fpa.pt/index.php/",
];
await Promise.all(URLS.map(async (u, i) => {
  const t0 = Date.now(), limpar = u.startsWith("- "), [, end, corpo] = u.match(/^POST (\S+) (.*)$/) || [null, u.replace(/^- /, "")];
  try {
    const x = await fetch(end, { ...(corpo ? { method: "POST", body: corpo } : {}), headers: { ...(corpo ? { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8", "X-Requested-With": "XMLHttpRequest" } : {}), "User-Agent": UA, Accept: "text/html,application/xhtml+xml,*/*;q=0.8", "Accept-Language": "pt-PT,pt;q=0.9" }, signal: AbortSignal.timeout(25000) }), inteira = await x.text(), h = limpar ? inteira.replace(/<(style|svg|noscript)\b[\s\S]*?<\/\1>/gi, " ").replace(/<script\b[^>]*>([\s\S]*?)<\/script>/gi, (t, c) => (/agenda|calend|jogo/i.test(c) || /src=/.test(t.slice(0, 200)) ? t.slice(0, 3000) : " ")).replace(/\s{2,}/g, " ") : inteira;
    const linhas = [`@@${i}@@ INICIO ${x.status} ${h.length} ${Date.now() - t0}ms ${x.headers.get("content-type")} ${u} ${x.url}`];
    for (const p of gzipSync(h).toString("base64").match(/.{1,1500}/g) || []) linhas.push(`@@${i}@@ ${p}`);
    console.log(linhas.join("\n"));
  } catch (e) { console.log(`@@${i}@@ INICIO ERRO ${u} ${e.message} ${e.cause?.code || ""}`); }
}));
process.exit(0);
