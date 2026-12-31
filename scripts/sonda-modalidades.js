// Diagnóstico passageiro: os vídeos por jogo e o «Preparar jogo» no site publicado
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
execSync("npm i --no-save --no-audit --no-fund playwright-core");
const S = process.env.SITE, l = await (await fetch(`${S}/api/videos/latest?limit=300`)).json(), t = Date.now();
const { lerPagina } = await import("../server/sources/sporttv.js"), pag = lerPagina(await (await fetch("https://www.sporttv.pt/videos/1/mais-recentes6")).text());
console.log("VID", new Date().toISOString(), "no site", l.length, "· na página da Sport TV", pag.length, "· em falta:", JSON.stringify(pag.filter((v) => !l.some((x) => x.video_id === `v:${v.post_id}`)).map((v) => v.title)), "horas", l.map((v) => ((t - v.created_time) / 3600e3).toFixed(1)).join(" "));
const b = await createRequire(import.meta.url)("playwright-core").chromium.launch({ channel: "chrome" }), p = await b.newPage({ viewport: { width: 1906, height: 967 } });
p.on("pageerror", (e) => console.log("VID erro na página", e.message));
const atras = Number(process.env.ATRAS || 2.9); await p.clock.install({ time: Date.now() - atras * 3600e3 });
await p.goto("https://verifiedactionreports.vercel.app/", { waitUntil: "domcontentloaded" }); await p.waitForSelector(".vrow .vcard", { timeout: 60000 }).catch(() => console.log("VID sem vídeos")); await p.waitForTimeout(3000);
for (const x of await p.evaluate(() => [...document.querySelectorAll(".jvstrip .lcard")].map((x) => x.innerText.replace(/\n+/g, " · ")))) console.log("VID ECRÃ", x);
await p.locator(".tab", { hasText: "Preparar jogo" }).first().click(); await p.waitForSelector(".gjogo", { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(4000);
console.log("VID PREPARAR", JSON.stringify(await p.evaluate(() => document.querySelector(".gjogo")?.innerText.replace(/\s+/g, " ").slice(0, 260))));
process.exit(0);
