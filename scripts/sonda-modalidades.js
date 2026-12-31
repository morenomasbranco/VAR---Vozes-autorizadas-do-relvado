// Diagnóstico passageiro: o leitor oficial da VSPORTS dentro de outra página, no Chrome e no WebKit
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
import http from "node:http";
execSync("npm i --no-save --no-audit --no-fund playwright-core@1 && npx playwright-core install --with-deps webkit", { stdio: "ignore" });
const E = "https://vsports.pt/vsports/embd/golo-estoril-begraoui-3-estoril-1-0-alverca-136056";
const t = await (await fetch(`${E}?autostart=true`, { headers: { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36" } })).text();
for (let i = 3300; i < t.length; i += 4000) console.log("VSP html", JSON.stringify(t.slice(i, i + 4000).replace(/\s+/g, " ")));
http.createServer((q, r) => { r.setHeader("Content-Type", "text/html"); r.end(`<body><button id=b>Ver</button><div id=d></div><script>b.onclick=()=>{d.innerHTML='<iframe width=480 height=270 allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen src="'+location.search.slice(1)+'"></iframe>'}</script>`); }).listen(5599);
const pw = createRequire(import.meta.url)("playwright-core");
await Promise.all(["chrome", "webkit"].map(async (n) => { const b = n === "webkit" ? await pw.webkit.launch() : await pw.chromium.launch({ channel: "chrome" });
  for (const a of ["true", "false"]) { const p = await b.newPage(); try { await p.goto(`http://localhost:5599/?${E}?autostart=${a}`); await p.click("#b"); await p.waitForTimeout(9000);
    const f = p.frames().find((x) => /embd/.test(x.url())); console.log("VSP", n, "autostart", a, JSON.stringify(await f?.evaluate(() => { const v = document.querySelector("video"); return v && { t: v.currentTime, parado: v.paused, som: !v.muted, w: v.videoWidth, src: (v.currentSrc || "").slice(0, 90), erro: v.error?.message, controlos: !!document.querySelector(".vjs-control-bar") && getComputedStyle(document.querySelector(".vjs-control-bar")).display, texto: document.body.innerText.replace(/\s+/g, " ").slice(0, 200) }; }))); } catch (e) { console.log("VSP", n, a, "erro", e.message.slice(0, 160)); } await p.close(); }
  await b.close(); }));
process.exit(0);
