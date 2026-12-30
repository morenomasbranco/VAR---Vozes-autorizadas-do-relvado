// Diagnóstico passageiro do calendário do FC Porto
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const hoje = new Date().toISOString().slice(0, 10).replace(/-/g, "");
for (const u of ["https://api.app.fcporto.pt/v2/calendars/fcporto.ics", `https://api.app.fcporto.pt/v2/calendars/fcporto.ics?dia=${hoje}`]) {
  try {
    const r = await fetch(u, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(45000) }), t = await r.text(), e = t.split("BEGIN:VEVENT").slice(1), n = {};
    for (const x of e) { const c = (x.match(/^CATEGORIES:([^,\r\n]*)/m)?.[1] || "?"); n[c] ||= [0, 0, ""]; n[c][0]++; const d = x.match(/^DTSTART[^:\n]*:(\d{8})/m)?.[1] || ""; if (d >= hoje) n[c][1]++; if (d > n[c][2]) n[c][2] = d; }
    console.log(u, r.status, t.length, r.headers.get("x-proxy-cache-status"), "eventos", e.length, t.match(/DTSTAMP:\S+/)?.[0], JSON.stringify(n));
  } catch (x) { console.log("erro", x.message); }
}
try {
  const h = await (await fetch("https://www.fcporto.pt/pt/calendario", { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(30000) })).text();
  console.log("página", h.length, JSON.stringify([...new Set(h.match(/[^"'\\\s]{0,80}(?:\.ics|calendars?\/)[^"'\\\s]{0,120}/g) || [])].slice(0, 20)));
} catch (x) { console.log("erro página", x.message); }
process.exit(0);
