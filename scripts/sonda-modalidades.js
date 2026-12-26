// Sonda das fontes de jogos das modalidades: traz as páginas inteiras (comprimidas, em base64) para o registo, para se
// fazerem e corrigirem os leitores com os dados verdadeiros. Uso: node scripts/sonda-modalidades.js [endereço…]
import { gzipSync } from "node:zlib";
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
// «POST endereço corpo» faz um pedido como o botão «ver mais» do site; «- endereço» tira os scripts, estilos e svg.
const FPB = "https://www.fpb.pt/wp-admin/admin-ajax.php?action=get_more_days";
const URLS = process.argv.length > 2 ? process.argv.slice(2) : [
  `${FPB}&period[time_option]=loadmore&period[from_date]=2026-12-26&period[to_date]=2027-01-04`, `${FPB}&period[time_option]=fromInit&period[from_date]=26-12-2026&period[to_date]=04-01-2027`,
  `${FPB}&period[time_option]=loadmore&period[from_date]=2027-01-09&period[to_date]=2027-01-10&competicao=11441`, "https://fpv-web.dataproject.com/MainHome.aspx", "https://live.hoqueipatins.pt/api/schedule",
];
function cortar(t, [m1, m2, n]) {
  const i = t.search(new RegExp(m1)), k = m2 === "-" ? -1 : t.indexOf(m2, i);
  return `total ${t.length}, ${m1} em ${i} (${(t.match(new RegExp(m1, "g")) || []).length}x), ${m2} em ${k}\n${t.slice(Math.max(0, i - 4000), i + 6000)}\n#####\n${t.slice(Math.max(0, (k < 0 ? i : k) - 500), (k < 0 ? i : k) + Number(n)).replace(/\s{2,}/g, " ")}`;
}
await Promise.all(URLS.map(async (u, i) => {
  const t0 = Date.now(), limpar = u.startsWith("- "), pedaco = u.startsWith("= ") ? u.split(" ").slice(2) : null, [, end, corpo] = u.match(/^POST (\S+) (.*)$/) || [null, u.replace(/^[-=] /, "").split(" ")[0]];
  try {
    const x = await fetch(end, { ...(corpo ? { method: "POST", body: corpo } : {}), headers: { ...(corpo ? { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8", "X-Requested-With": "XMLHttpRequest" } : {}), "User-Agent": UA, Accept: "text/html,application/xhtml+xml,*/*;q=0.8", "Accept-Language": "pt-PT,pt;q=0.9" }, signal: AbortSignal.timeout(25000) }), inteira = await x.text(), h = limpar ? inteira.replace(/<(style|svg|noscript)\b[\s\S]*?<\/\1>/gi, " ").replace(/<script\b[^>]*>([\s\S]*?)<\/script>/gi, (t, c) => (/agenda|calend|jogo/i.test(c) || /src=/.test(t.slice(0, 200)) ? t.slice(0, 3000) : " ")).replace(/\s{2,}/g, " ") : pedaco ? cortar(inteira, pedaco) : inteira;
    const linhas = [`@@${i}@@ INICIO ${x.status} ${h.length} ${Date.now() - t0}ms ${x.headers.get("content-type")} ${u} ${x.url}`];
    for (const p of gzipSync(h).toString("base64").match(/.{1,1500}/g) || []) linhas.push(`@@${i}@@ ${p}`);
    console.log(linhas.join("\n"));
  } catch (e) { console.log(`@@${i}@@ INICIO ERRO ${u} ${e.message} ${e.cause?.code || ""}`); }
}));
process.exit(0);
