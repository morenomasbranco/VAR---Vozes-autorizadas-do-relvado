// Diagnóstico passageiro: as imagens dos vídeos da VSPORTS no site publicado
const l = (await (await fetch(`${process.env.SITE}/api/videos/latest?limit=300`)).json()).filter((v) => v.sources.some((s) => s.fonte === "vsports"));
const r = await Promise.all(l.map(async (v) => { const t = Date.now(), x = await fetch(`${process.env.SITE}/api/videos/thumb/${encodeURIComponent(v.video_id)}`, { signal: AbortSignal.timeout(70000) }).catch((e) => ({ status: e.name, headers: new Map() })); return [x.status, x.headers.get("content-type"), x.redirected ? "da origem" : "do servidor", Date.now() - t, v.title.slice(0, 45)]; }));
console.log("VSP img", new Date().toISOString(), "vídeos", l.length, "· com imagem verdadeira", r.filter((x) => /jpeg|png|webp/.test(x[1])).length); for (const x of r) console.log("VSP img", x.join(" | "));
process.exit(0);
