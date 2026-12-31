// Diagnóstico passageiro: as imagens dos vídeos da VSPORTS no site publicado
const l = (await (await fetch(`${process.env.SITE}/api/videos/latest?limit=300`)).json()).filter((v) => v.sources.some((s) => s.fonte === "vsports"));
for (const v of l) { const t = Date.now(), r = await fetch(`${process.env.SITE}/api/videos/thumb/${encodeURIComponent(v.video_id)}`), n = (await r.arrayBuffer()).byteLength, d = await fetch(v.thumbnail).catch((e) => ({ status: e.message })); console.log("VSP img", r.headers.get("content-type").slice(0, 14), n, Date.now() - t, "ms · direta", d.status, "|", v.thumbnail?.slice(0, 60), "|", v.title.slice(0, 50)); }
process.exit(0);
