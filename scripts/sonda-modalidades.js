// Diagnóstico passageiro: a Ronda do site publicado, num browser com o relógio duas horas atrás
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
execSync("npm i --no-save --no-audit --no-fund playwright-core");
const b = await createRequire(import.meta.url)("playwright-core").chromium.launch({ channel: "chrome" }), p = await b.newPage({ viewport: { width: 1906, height: 967 } });
p.on("pageerror", (e) => console.log("VID erro na página", e.message));
await p.clock.install({ time: Date.now() - 2.6 * 3600e3 });
await p.goto("https://verifiedactionreports.vercel.app/", { waitUntil: "domcontentloaded" }); await p.waitForSelector(".jvstrip .lcard", { timeout: 40000 }).catch(() => console.log("VID sem cartões")); await p.waitForTimeout(6000);
for (const x of await p.evaluate(() => [...document.querySelectorAll(".jvstrip .lcard")].map((x) => x.innerText.replace(/\n+/g, " · ")))) console.log("VID ECRÃ", x);
for (const x of await p.evaluate(() => [...document.querySelectorAll(".vrow .vtitle")].map((x) => x.innerText.replace(/\n+/g, " ")))) console.log("VID DESTAQUE", x);
await p.locator(".jvstrip .lcard", { hasText: "Leiria" }).first().click({ timeout: 5000 }).catch((e) => console.log("VID clique", e.message.slice(0, 80))); await p.waitForTimeout(800);
for (const x of await p.evaluate(() => [...document.querySelectorAll(".jvgrid .vcard")].map((x) => x.innerText.replace(/\n+/g, " · ").slice(0, 110)))) console.log("VID NO CARTÃO", x);
process.exit(0);
