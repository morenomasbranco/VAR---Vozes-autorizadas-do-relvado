// Diagnóstico passageiro: a VSPORTS no site publicado
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
execSync("npm i --no-save --no-audit --no-fund playwright-core@1", { stdio: "ignore" });
const l = await (await fetch(`${process.env.SITE}/api/videos/latest?limit=300`)).json(), t = Date.now(), vs = l.filter((v) => v.sources.some((s) => s.fonte === "vsports"));
console.log("VSP site", new Date().toISOString(), "vídeos", l.length, "· com VSPORTS", vs.length, "· juntos à Sport TV", vs.filter((v) => v.sources.length > 1).length, "· leitor da VSPORTS", vs.filter((v) => v.embed?.parado).length);
for (const v of vs) console.log("VSP", ((t - v.created_time) / 3600e3).toFixed(1), v.sources.map((s) => s.fonte).join("+"), "|", v.title, "|", v.player, v.minute, "|", v.competition, "|", v.embed?.tipo, "|", v.equipas?.map((e) => !!e?.logo).join());
const so = vs.find((v) => v.embed?.parado); if (so) { const r = await fetch(`${process.env.SITE}/api/videos/thumb/${encodeURIComponent(so.video_id)}`); console.log("VSP imagem", r.status, r.headers.get("content-type"), (await r.arrayBuffer()).byteLength); }
const b = await createRequire(import.meta.url)("playwright-core").chromium.launch({ channel: "chrome" }), pg = await b.newPage({ viewport: { width: 1906, height: 967 } }); pg.on("pageerror", (e) => console.log("VSP erro na página", e.message));
// os vídeos só ficam 3 horas na Ronda: para os ver agora, a resposta do site chega com as horas adiantadas
const avanco = t - 5 * 60e3 - Math.max(...vs.map((v) => v.created_time));
await pg.route("**/api/videos/latest*", async (r) => { const t1 = Date.now(), x = await r.fetch({ timeout: 90000 }); console.log("VSP resposta em", Date.now() - t1, "ms"); const j = await x.json(); await r.fulfill({ response: x, json: j.map((v) => ({ ...v, created_time: v.created_time + avanco })) }); });
await pg.goto("https://verifiedactionreports.vercel.app/", { waitUntil: "domcontentloaded" }); await pg.waitForSelector(".vcard", { timeout: 95000 }).catch(() => console.log("VSP sem cartões")); await pg.waitForTimeout(3000);
for (const x of await pg.evaluate(() => [...document.querySelectorAll(".jvstrip .lcard")].map((x) => x.innerText.replace(/\n+/g, " · ")))) console.log("VSP ECRÃ", x);
for (const c of await pg.locator(".jvstrip .lcard").all()) { if (/Tondela/.test(await c.innerText())) { await c.click().catch(() => {}); await pg.waitForTimeout(1500); break; } }
console.log("VSP cartões à vista", JSON.stringify(await pg.evaluate(() => [...document.querySelectorAll(".vcard")].map((x) => x.innerText.replace(/\s+/g, " ").slice(0, 90))))); console.log("VSP botões", JSON.stringify(await pg.evaluate(() => [...document.querySelectorAll("button")].map((x) => x.innerText.trim()).filter((x) => /mais|todos|vídeos/i.test(x)).slice(0, 12))));
const alvo = pg.locator(".vcard", { hasText: "GOLO! Feirense, Alexandre Guedes" }).filter({ has: pg.locator(".vplay") }).first(); await alvo.locator(".vplay").click({ timeout: 8000 }).catch((e) => console.log("VSP sem cartão do Feirense", e.message.slice(0, 120)));
await pg.waitForTimeout(10000); console.log("VSP cartão tocado", JSON.stringify(await pg.evaluate(() => [...document.querySelectorAll(".vcard")].filter((x) => x.querySelector(".vthumb iframe, .vthumb video.vplayer[controls]")).map((x) => [x.innerText.replace(/\s+/g, " ").slice(0, 120), x.querySelector(".vthumb iframe")?.src])))); const f = pg.frames().find((x) => x.url().startsWith("https://vsports.pt/"));
console.log("VSP aberto", f?.url(), JSON.stringify(await f?.evaluate(() => { const v = document.querySelector("video"); return v && { t: v.currentTime, parado: v.paused, w: v.videoWidth }; })));
process.exit(0);
