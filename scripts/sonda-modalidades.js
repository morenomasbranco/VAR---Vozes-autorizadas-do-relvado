// Diagnóstico passageiro: a Ronda do site publicado, aberta num browser a sério
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
execSync("npm i --no-save --no-audit --no-fund playwright-core");
const S = process.env.SITE, l = await (await fetch(`${S}/api/videos/latest?limit=300`)).json();
console.log("VID", new Date().toISOString(), "total", l.length, "com equipas", l.filter((v) => v.teams).length, "só uma", l.filter((v) => v.equipa).length);
for (const v of l) console.log("VID vídeo", new Date(v.first_seen).toISOString().slice(11, 19), "|", v.title.slice(0, 90), "|", v.teams ? `${v.teams.home} – ${v.teams.away}` : v.equipa, "|", v.competition, "|", v.embed?.tipo || "sem ficheiro", "| emblemas", (v.equipas || []).map((e) => (e?.logo ? "sim" : "não")).join());
const { ficheiro } = await import("../server/sources/sporttv.js"), um = l.find((v) => v.source === "Sport TV" || v.canal === "sporttv");
if (um) { const t = Date.now(), f = await ficheiro({ entry: um.sources[0].entry, video_url: um.video_url }); console.log("VID ficheiro daqui", Date.now() - t, "ms", f.hls ? "hls" : f.mp4 ? "mp4" : f.iframe ? "iframe" : "nada"); }
const b = await createRequire(import.meta.url)("playwright-core").chromium.launch({ channel: "chrome" }), p = await b.newPage({ viewport: { width: 1906, height: 967 } });
await p.goto("https://verifiedactionreports.vercel.app/", { waitUntil: "domcontentloaded" }); await p.waitForSelector(".jvstrip .lcard", { timeout: 25000 }).catch(() => {}); await p.waitForTimeout(4000);
for (const x of await p.evaluate(() => [...document.querySelectorAll(".jvstrip .lcard")].map((x) => x.innerText.replace(/\n+/g, " · ")))) console.log("VID ECRÃ", x);
process.exit(0);
