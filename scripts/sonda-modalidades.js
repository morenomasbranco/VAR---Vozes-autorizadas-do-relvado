// Diagnóstico passageiro: que vídeos da Sport TV ficaram juntos noutro, e porquê
import crypto from "node:crypto";
const S = process.env.SITE, l = await (await fetch(`${S}/api/videos/latest?limit=300`)).json(), e = await (await fetch(`${S}/api/videos/estado`)).json();
console.log("VID total", l.length, "recebidos", e.recebidos, "aceites", e.aceites, "repetidos", e.repetidos);
for (const v of l) console.log("VID", new Date(v.created_time).toISOString().slice(11, 19), v.sources.length, "|", v.title.slice(0, 80), v.sources.length > 1 ? JSON.stringify(v.sources.map((s) => s.url.split("/").pop().slice(0, 60))) : "");
const { lerPagina } = await import("../server/sources/sporttv.js"), p = lerPagina(await (await fetch("https://www.sporttv.pt/videos/1/mais-recentes6")).text());
for (const v of p) { const r = await fetch(v.thumbnail, { signal: AbortSignal.timeout(8000) }).catch(() => null), b = r ? Buffer.from(await r.arrayBuffer()) : Buffer.alloc(0); console.log("VID página", r?.status, b.length, crypto.createHash("sha1").update(b).digest("hex").slice(0, 8), v.title.slice(0, 70)); }
process.exit(0);
