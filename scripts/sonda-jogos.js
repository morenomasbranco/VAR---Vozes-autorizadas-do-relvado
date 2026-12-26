// Sonda dos jogos de hoje e de amanhã no site em produção: a agenda, a grelha de televisão e as ligas da ESPN da faixa.
// Uso: SITE=https://o-teu-site node scripts/sonda-jogos.js
import { createFaixa } from "../server/faixa.js";

const SITE = (process.env.SITE || "http://localhost:3001").replace(/\/$/, "");
const json = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout(30000), headers: { Accept: "application/json" } }); if (!r.ok) throw new Error(`respondeu ${r.status}`); return r.json(); };
const tentar = async (nome, f) => { try { await f(); } catch (e) { console.log(`${nome}: erro`, e.message); } };
const quando = (t) => new Date(t).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const fim = Date.now() + 48 * 3600e3;

await tentar("faixa", async () => {
  for (const q of ["", "?distritais=1"]) {
    const r = await json(`${SITE}/api/jogos/proximos${q}`), l = r.jogos;
    console.log(q ? "== faixa das distritais ==" : "== faixa ==", l.length, "jogos · sem logo", l.filter((x) => !x.lh.length || !x.la.length).length, "· com canal", l.filter((x) => x.tv).length, JSON.stringify(r.mais), JSON.stringify(r.estado || ""));
    for (const x of l.slice(0, 60)) console.log(quando(x.inicio), "|", x.h, x.lh.length, "-", x.a, x.la.length, "|", x.comp, "|", x.pais, "|", x.tv?.canal || "—");
    // os emblemas abrem mesmo? (o primeiro endereço de cada um, em tamanho pequeno)
    const urls = [...new Set(l.flatMap((x) => [x.lh[0], x.la[0]]).filter(Boolean))].slice(0, 60), maus = [];
    await Promise.all(urls.map(async (u) => { const t = await fetch(u.startsWith("/") ? SITE + u : u, { signal: AbortSignal.timeout(20000) }).then((x) => x.status, (e) => e.message); if (t !== 200) maus.push(`${t} ${u}`); }));
    console.log("emblemas:", urls.length, "vistos,", maus.length, "não abrem", maus.slice(0, 8).join(" ; "));
  }
});
await tentar("agenda", async () => {
  const l = (await json(`${SITE}/api/glossario/jogos`)).filter((x) => x.inicio < fim);
  const n = {};
  for (const x of l) { const k = `${x.distrital ? "distrital" : x.comp || "(sem competição)"} · ${x.mod}`; n[k] = (n[k] || 0) + 1; }
  console.log("== agenda, 48 h ==", l.length, JSON.stringify(n));
  console.log("estado:", JSON.stringify(await json(`${SITE}/api/glossario/jogos/estado`)).slice(0, 600));
  for (const x of l.filter((x) => !x.distrital).slice(0, 120)) console.log(quando(x.inicio), "|", x.h, "-", x.a, "|", x.comp, "|", x.mod, "|", x.id.slice(0, 5));
});
await tentar("zapping", async () => {
  const l = (await json(`${SITE}/api/zapping`)).filter((x) => x.inicio < fim);
  console.log("== televisão, 48 h ==", l.length);
  for (const x of l) console.log(quando(x.inicio), "|", x.casa, "-", x.fora, "|", x.qualificador || "", "|", x.canal);
});
// o mesmo código da faixa, a ler as ligas da televisão a partir daqui
await tentar("ESPN", async () => {
  let n = 0, kb = 0;
  const t0 = Date.now(), conta = {};
  const f = createFaixa({ agenda: { daEspn: () => [] }, buscar: async (u) => {
    const r = await fetch(u, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(20000) }), t = await r.text();
    n++; kb = Math.max(kb, t.length / 1024);
    if (!r.ok) throw new Error(`respondeu ${r.status}`);
    const j = JSON.parse(t), liga = u.match(/soccer\/([^/]+)/)[1];
    if (/dates=/.test(u)) conta[liga] = (conta[liga] || 0) + (j.events || []).length;
    return j;
  } });
  await f.lerLigas();
  console.log("== ligas da ESPN, daqui ==", n, "pedidos,", Date.now() - t0, "ms, a maior resposta", Math.round(kb), "KB", JSON.stringify(f.estado()), "\njogos em três dias:", JSON.stringify(conta));
});
