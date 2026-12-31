// Diagnóstico passageiro: os vídeos da VSPORTS e o leitor deles
const UA = { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36", "Accept-Language": "pt-PT,pt;q=0.9" };
const ler = async (u, cab = {}) => { const r = await fetch(u, { headers: { ...UA, ...cab }, signal: AbortSignal.timeout(20000) }); return [r, await r.text()]; };
const cartoes = (h) => h.split(/<a class="video-btn"/).slice(1).map((c) => ({ t: c.match(/data-title="([^"]*)"/)?.[1], s: c.match(/data-share="([^"]*)"/)?.[1], e: c.match(/<iframe[^>]*?src='([^']*)'/)?.[1], m: c.match(/data-match="([^"]*)"/)?.[1], d: c.match(/\d{4}-\d\d-\d\d \d\d:\d\d:\d\d/)?.[0], img: c.match(/<img[^>]*src="([^"]*)"/)?.[1] }));
const [, h] = await ler("https://vsports.pt/"), l = cartoes(h);
console.log("VSP cartões", l.length, "diferentes", new Set(l.map((x) => x.s)).size);
const v = new Set(); for (const x of l) { if (v.has(x.s)) continue; v.add(x.s); console.log("VSP", x.d, "|", x.t, "|", x.m?.replace("https://vsports.pt/vsports/jogo", ""), "|", x.s?.split("/").slice(4).join("/")); }
console.log("VSP exemplo", JSON.stringify(l[0]));
for (const u of ["https://vsports.pt/videos/", "https://vsports.pt/vsports/competicao/i-liga/31/"]) { const [r, p] = await ler(u), c = cartoes(p); console.log("VSP outra", u, r.status, p.length, c.length, JSON.stringify(c.slice(0, 4).map((x) => [x.d, x.t]))); }
const e = l.find((x) => x.e)?.e; if (e) for (const cab of [{}, { Referer: "https://verifiedactionreports.vercel.app/" }]) { const [r, p] = await ler(e, cab); console.log("VSP leitor", e, r.status, "XFO", r.headers.get("x-frame-options"), "CSP", r.headers.get("content-security-policy"), p.length, JSON.stringify([...new Set(p.match(/https?:[^"'\s<>\\]+\.(?:mp4|m3u8)[^"'\s<>\\]*/g) || [])].slice(0, 6)), JSON.stringify(p.match(/autostart[^;<]{0,120}/gi)?.slice(0, 4))); if (!cab.Referer) console.log("VSP leitor html", JSON.stringify(p.replace(/\s+/g, " ").slice(0, 3500))); }
process.exit(0);
