// Sonda dos jogos de hoje e de amanhã no site em produção: a agenda, a grelha de televisão e o quadro mundial da ESPN.
// Uso: SITE=https://o-teu-site node scripts/sonda-jogos.js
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
await tentar("associações", async () => {
  const d = await json(`${SITE}/api/distritais`), est = await json(`${SITE}/api/oficiais/estado`);
  const fontes = Array.isArray(est) ? est : est.fontes || [];
  console.log("== associações ==", d.orgs.length);
  for (const o of d.orgs) {
    const l = d.noticias?.[o.key] || [], n = {};
    for (const x of l) n[x.tipo] = (n[x.tipo] || 0) + 1;
    console.log(o.nome, "|", JSON.stringify(n), "| posts", (d.posts?.[o.key] || []).length, "| última", l[0] ? quando(l[0].ts) : "—", "|", fontes.filter((f) => f.org === o.nome).map((f) => `${f.id}: ${JSON.stringify({ ...f, id: undefined, org: undefined, tipo: undefined, grupo: undefined, url: undefined }).slice(0, 200)}`).join(" · "));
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
for (const d of [0, 1]) await tentar("ESPN", async () => {
  const dia = new Date(Date.now() + d * 86400e3).toISOString().slice(0, 10).replace(/-/g, "");
  const u = `https://site.api.espn.com/apis/site/v2/sports/soccer/all/scoreboard?dates=${dia}`;
  const t = await (await fetch(u)).text(), e = JSON.parse(t).events || [];
  console.log(`== ESPN, mundo, ${dia} ==`, e.length, "jogos,", Math.round(t.length / 1024), "KB");
  for (const x of e.slice(0, 90)) console.log(x.date, "|", x.shortName || x.name, "|", x.league?.name || x.season?.slug, "|", x.competitions?.[0]?.competitors?.[0]?.team?.logo ? "logo" : "sem logo", "|", x.uid);
  if (!d && e[0]) console.log("chaves:", Object.keys(e[0]).join(","), JSON.stringify(e[0].season), JSON.stringify(e[0].competitions?.[0]).slice(0, 700));
});
// (só quando se pede: LIGAS_ESPN=1) o número, o nome e o endereço de todas as competições de futebol da ESPN, para ligas-espn.json
if (process.env.LIGAS_ESPN) await tentar("ligas da ESPN", async () => {
  const CORE = "https://sports.core.api.espn.com/v2/sports/soccer/leagues";
  const slugs = ((await json(`${CORE}?limit=1000`)).items || []).map((x) => x.$ref?.match(/\/leagues\/([^?/]+)/)?.[1]).filter(Boolean);
  for (let i = 0; i < slugs.length; i += 12) await Promise.all(slugs.slice(i, i + 12).map((x) => tentar(x, async () => { const l = await json(`${CORE}/${x}`); console.log("LIGA", l.id, "|", l.slug, "|", l.name, "|", l.isTournament ? "taça" : ""); })));
});
