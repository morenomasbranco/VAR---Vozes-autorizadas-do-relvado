// Sonda das modalidades: o que o site em produção mostra nas faixas do Porto, do Benfica, do Sporting e das Modalidades e
// nos jogos a decorrer, e o mesmo leitor das agendas a correr daqui (para se ver se uma fonte mudou de formato).
// Uso: SITE=https://o-teu-site node scripts/sonda-modalidades.js
import { createModalidades } from "../server/sources/modalidades.js";
import { createFaixa } from "../server/faixa.js";

const SITE = (process.env.SITE || "http://localhost:3001").replace(/\/$/, "");
const json = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout(30000), headers: { Accept: "application/json" } }); if (!r.ok) throw new Error(`respondeu ${r.status}`); return r.json(); };
const tentar = async (nome, f) => { try { await f(); } catch (e) { console.log(`${nome}: erro`, e.message); } };
const quando = (t) => new Date(t).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const linha = (j) => `${quando(j.inicio)} | ${j.h} ${j.lh?.length ? "+" : "·"} - ${j.a} ${j.la?.length ? "+" : "·"} | ${j.mod} | ${j.comp || "—"}${j.fem ? " (F)" : ""} | ${j.tv?.canal || "—"}${j.hs != null ? ` | ${j.hs}-${j.as}` : ""}`;

for (const q of ["proximos?clube=porto", "proximos?clube=benfica", "proximos?clube=sporting", "proximos?modalidades=1", "agora"]) await tentar(q, async () => {
  const r = await json(`${SITE}/api/jogos/${q}`), l = r.jogos;
  console.log(`== ${q} ==`, l.length, "jogos", JSON.stringify(r.estado || ""));
  for (const j of l.slice(0, 70)) console.log(linha(j));
  // os emblemas abrem num navegador que está noutro site?
  const urls = [...new Set(l.flatMap((x) => [x.lh?.[0], x.la?.[0]]).filter(Boolean))].slice(0, 60), maus = [];
  await Promise.all(urls.map(async (u) => { const t = await fetch(u.startsWith("/") ? SITE + u : u, { signal: AbortSignal.timeout(20000) }).then((x) => (x.ok && /image/.test(x.headers.get("content-type") || "") ? "" : `${x.status} ${x.headers.get("content-type")}`), (e) => e.message); if (t) maus.push(`${t} ${u}`); }));
  console.log("emblemas:", urls.length, "vistos,", maus.length, "não abrem", maus.slice(0, 8).join(" ; "));
});
await tentar("fontes", async () => {
  const m = createModalidades({ log: console.log }), t0 = Date.now();
  await m.ler();
  console.log("== as fontes lidas daqui ==", Date.now() - t0, "ms", JSON.stringify(m.estado()));
  for (const j of m.jogos()) console.log(j.id.split(":")[0], linha({ ...j, comp: `${j.comp || "—"} [${j.marca || ""}]` }));
  // as faixas feitas aqui, com a agenda e a televisão do site
  const [tudo, tv] = await Promise.all([json(`${SITE}/api/glossario/jogos`), json(`${SITE}/api/zapping`)]), agenda = tudo.filter((x) => !/^tv:/.test(x.id)), daEspn = (x) => x.pais !== "pt";
  const f = createFaixa({ agenda: { daEspn: () => agenda.filter(daEspn) }, portugal: () => agenda.filter((x) => !daEspn(x)), zapping: () => tv, modalidades: m });
  for (const [nome, r] of [["porto", f.clube("porto")], ["benfica", f.clube("benfica")], ["sporting", f.clube("sporting")], ["modalidades", f.modalidades()], ["a decorrer", f.agora()]]) {
    console.log(`== daqui: ${nome} ==`, r.jogos.length);
    for (const j of r.jogos) console.log(linha(j), j.id.split(":")[0]);
  }
});
process.exit(0);
