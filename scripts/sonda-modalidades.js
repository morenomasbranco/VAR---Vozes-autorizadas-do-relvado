// Diagnóstico passageiro: a Ronda do site publicado, aberta num browser a sério
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
execSync("npm i --no-save --no-audit --no-fund playwright-core");
const S = process.env.SITE, l = await (await fetch(`${S}/api/videos/latest?limit=300`)).json();
for (const u of ["/api/videos/estado", "/api/status", "/api/health", "/api/videos/status"]) { const r = await fetch(S + u), t = await r.text(); console.log("VID", u, r.status, r.headers.get("content-type"), t.match(/"?sporttv"?:\{[^}]*\}/i)?.[0] || t.slice(0, 200)); }
{ const { lerPagina } = await import("../server/sources/sporttv.js"), r = await fetch("https://www.sporttv.pt/videos/1/mais-recentes6"), x = lerPagina(await r.text(), r.url); console.log("VID daqui", r.status, x.length, x[0]?.title, x[0]?.created_time, x[0]?.competicao); }
console.log("VID total", l.length, "com equipas", l.filter((v) => v.teams).length, "só uma", l.filter((v) => v.equipa).length);
for (const v of l.filter((v) => v.teams)) if (/flash|resumo/i.test(`${v.teams.home} ${v.teams.away}`)) console.log("VID MAL", v.title);
const { juntarVideos } = await import("../web/src/equipas.js"), grupos = new Map(), sem = juntarVideos(l, { grupos, t: Date.now(), recente: 9e9, jogoDoVideo: () => null });
for (const g of grupos.values()) console.log("VID grupo", g.vids.length, "|", g.h, "–", g.a, "|", g.comp, "| emblemas", (g.equipas || []).map((e) => (e?.logo ? "sim" : "não")).join());
for (const v of sem) console.log("VID outros |", v.title.slice(0, 90), "|", v.equipa);
const b = await createRequire(import.meta.url)("playwright-core").chromium.launch({ channel: "chrome" }), p = await b.newPage({ viewport: { width: 1906, height: 967 } });
await p.goto("https://verifiedactionreports.vercel.app/", { waitUntil: "domcontentloaded" }); await p.waitForSelector(".jvstrip .lcard", { timeout: 40000 }).catch(() => {}); await p.waitForTimeout(5000);
for (const x of await p.evaluate(() => [...document.querySelectorAll(".jvstrip .lcard")].map((x) => x.innerText.replace(/\n+/g, " · ")))) console.log("VID ECRÃ", x);
process.exit(0);
