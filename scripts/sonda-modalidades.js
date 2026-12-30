// Diagnóstico passageiro do calendário do FC Porto
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
for (const cab of [{ "User-Agent": UA, Accept: "text/html,application/json,*/*;q=0.8", "Accept-Language": "pt-PT,pt;q=0.9" }, { Accept: "text/calendar" }]) {
  try {
    const t0 = Date.now(), r = await fetch("https://api.app.fcporto.pt/v2/calendars/fcporto.ics", { headers: cab, signal: AbortSignal.timeout(45000) }), t = await r.text();
    const e = t.split("BEGIN:VEVENT").slice(1), datas = e.map((x) => x.match(/^DTSTART[^\n]*/m)?.[0].trim()).sort();
    console.log(r.status, Date.now() - t0, "ms", t.length, JSON.stringify(Object.fromEntries(r.headers)).slice(0, 700));
    console.log("eventos", e.length, "com END", (t.match(/END:VEVENT/g) || []).length, "acaba em", JSON.stringify(t.slice(-120)));
    const n = {}; for (const d of datas) { const k = (d || "").replace(/^.*:/, "").slice(0, 6); n[k] = (n[k] || 0) + 1; } console.log(JSON.stringify(n));
    for (const x of e.filter((x) => /DTSTART[^\n]*:(202612(2[89]|3)|2027010)/.test(x)).slice(0, 15)) console.log(JSON.stringify(x.slice(0, 600)));
  } catch (x) { console.log("erro", x.message); }
}
process.exit(0);
