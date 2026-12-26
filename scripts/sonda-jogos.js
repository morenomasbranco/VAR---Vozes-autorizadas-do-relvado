// Sonda dos jogos de hoje e de amanhã no site em produção: a agenda, a grelha de televisão e o quadro mundial da ESPN.
// Uso: SITE=https://o-teu-site node scripts/sonda-jogos.js
const SITE = (process.env.SITE || "http://localhost:3001").replace(/\/$/, "");
const json = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout(30000), headers: { Accept: "application/json" } }); if (!r.ok) throw new Error(`respondeu ${r.status}`); return r.json(); };
const tentar = async (nome, f) => { try { await f(); } catch (e) { console.log(`${nome}: erro`, e.message); } };
const quando = (t) => new Date(t).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const fim = Date.now() + 48 * 3600e3;

await tentar("faixa", async () => {
  const l = await json(`${SITE}/api/jogos/proximos`);
  console.log("== faixa ==", l.length, "jogos · sem logo", l.filter((x) => !x.lh || !x.la).length, "· com canal", l.filter((x) => x.tv).length);
  for (const x of l) console.log(quando(x.inicio), "|", x.h, x.lh ? "✓" : "✗", "-", x.a, x.la ? "✓" : "✗", "|", x.comp, "|", x.mod, "|", x.tv?.canal || "—");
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
// o nome de cada competição a partir do número que vem no uid («l:3914») e se os emblemas abrem noutro site
for (const id of (process.env.LIGAS_ESPN || "700,3914,735,3901,3931,3902,3906,3922,4005").split(",")) await tentar(`liga ${id}`, async () => {
  const l = await json(`https://sports.core.api.espn.com/v2/sports/soccer/leagues/${id}`);
  console.log("liga", id, "|", l.slug, "|", l.name, "|", l.displayName, "|", l.shortName, "|", l.abbreviation);
});
for (const u of ["https://a.espncdn.com/i/teamlogos/soccer/500/367.png", "https://a.espncdn.com/i/teamlogos/soccer/500-dark/367.png", "https://a.espncdn.com/i/teamlogos/soccer/500-dark/256.png", "https://a.espncdn.com/i/teamlogos/nba/500-dark/min.png", "https://a.espncdn.com/combiner/i?img=/i/teamlogos/soccer/500/367.png&h=48&w=48", "https://a.espncdn.com/combiner/i?img=/i/teamlogos/soccer/500-dark/367.png&h=48&w=48", "https://api.sofascore.app/api/v1/team/3006/image", "https://img.sofascore.com/api/v1/team/3006/image", `${SITE}/api/distritais/logo?nome=Gondomar%20SC`]) {
  const r = await fetch(u, { headers: { Referer: "https://verifiedactionreports.vercel.app/", "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15" }, signal: AbortSignal.timeout(15000) }).catch((e) => ({ status: e.message, headers: new Headers(), arrayBuffer: async () => [] }));
  console.log("imagem", r.status, r.headers.get("content-type"), (await r.arrayBuffer()).byteLength ?? 0, u);
}
