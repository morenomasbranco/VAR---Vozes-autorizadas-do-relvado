// Diagnóstico passageiro: os títulos dos vídeos do site e as equipas lidas de cada um
const S = process.env.SITE, l = await (await fetch(`${S}/api/videos/latest?limit=800`)).json(), c = {};
for (const v of l) c[v.source] = (c[v.source] || 0) + 1;
console.log("VID total", l.length, JSON.stringify(c));
for (const v of l) if (/sport ?tv|vsports/i.test(v.source) || !v.home_team) console.log("VID", v.source, "|", v.category, "|", v.title.replace(/\s+/g, " ").slice(0, 130), "|", v.home_team, "|", v.score, "|", v.away_team, "|", v.player, "|", v.league || v.competition || "");
process.exit(0);
