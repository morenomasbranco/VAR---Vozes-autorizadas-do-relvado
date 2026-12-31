// Diagnóstico passageiro: estado da leitura dos vídeos no servidor
const S = process.env.SITE, l = await (await fetch(`${S}/api/videos/latest?limit=300`)).json(), c = {};
for (const v of l) c[v.source] = (c[v.source] || 0) + 1;
console.log("VID", new Date().toISOString(), "total", l.length, JSON.stringify(c));
console.log("VID estado", (await (await fetch(`${S}/api/videos/estado`)).text()).slice(0, 2500));
const r = await fetch("https://www.sporttv.pt/videos/1/mais-recentes6", { headers: { "User-Agent": "Mozilla/5.0" } }), h = await r.text();
const i = h.search(/\/video\/\d_[a-z0-9]{8}\//i); console.log("VID cartão", h.length, JSON.stringify(h.slice(i - 500, i + 1800).replace(/\s+/g, " ")));
console.log("VID datas", JSON.stringify([...new Set(h.match(/h[aá] (?:\d+|uma?) \w+|\d{4}-\d\d-\d\d[T ]\d\d:\d\d[^"<]{0,12}|\d\d[\/.-]\d\d[\/.-]20\d\d[^"<]{0,10}/gi) || [])].slice(0, 20)));
process.exit(0);
