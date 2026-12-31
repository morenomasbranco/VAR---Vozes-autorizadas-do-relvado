// Diagnóstico passageiro: a Ronda do site publicado, aberta num browser a sério
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
execSync("npm i --no-save --no-audit --no-fund playwright-core");
const S = process.env.SITE, l = await (await fetch(`${S}/api/videos/latest?limit=300`)).json();
console.log("VID", new Date().toISOString(), "total", l.length, "com equipas", l.filter((v) => v.teams).length, "só uma", l.filter((v) => v.equipa).length);
for (const v of l) console.log("VID vídeo", new Date(v.first_seen).toISOString().slice(11, 19), "|", v.title.slice(0, 90), "|", v.teams ? `${v.teams.home} – ${v.teams.away}` : v.equipa, "|", v.competition, "|", v.embed?.tipo || "sem ficheiro", "| emblemas", (v.equipas || []).map((e) => (e?.logo ? "sim" : "não")).join());
console.log("VID estado", (await (await fetch(`${S}/api/videos/estado`)).text()).match(/"sporttv":\{[^}]*\}/g)?.join(" "));
const b = await createRequire(import.meta.url)("playwright-core").chromium.launch({ channel: "chrome" }), p = await b.newPage({ viewport: { width: 1906, height: 967 } });
await p.goto("https://verifiedactionreports.vercel.app/", { waitUntil: "domcontentloaded" }); await p.waitForSelector(".jvstrip .lcard", { timeout: 25000 }).catch(() => {}); await p.waitForTimeout(4000);
for (const x of await p.evaluate(() => [...document.querySelectorAll(".jvstrip .lcard")].map((x) => x.innerText.replace(/\n+/g, " · ")))) console.log("VID ECRÃ", x);
console.log("VID página", await p.title(), await p.evaluate(() => [document.querySelectorAll(".lcard").length, document.querySelectorAll(".vrow .vcard").length, document.querySelector(".jvhint")?.innerText].join(" | ")));
process.exit(0);
