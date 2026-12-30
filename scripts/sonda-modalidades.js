// Diagnóstico passageiro do calendário do FC Porto
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
await Promise.all(["2027-01", "2027-1", "202701", "2027-01-01", "2027", "2026-12", "2026-12-01", "current", "1"].map(async (m) => {
  const u = `https://api.app.fcporto.pt/v2/calendars/${m}/occurrences?locale=pt&bundle=pt.thingpink.web.fcporto&platform=5`;
  try {
    const r = await fetch(u, { headers: { "User-Agent": UA, Accept: "application/json" }, signal: AbortSignal.timeout(40000) }), t = await r.text();
    let l = []; try { l = JSON.parse(t).data || []; } catch { /* não é JSON */ }
    console.log("PÁG", m, r.status, t.length, r.headers.get("x-proxy-cache-status"), Array.isArray(l) ? l.length : typeof l, l[0]?.start_date, l.at?.(-1)?.start_date, l.length ? "" : t.slice(0, 160));
    if (m === "2027-01") for (const x of l.filter((x) => / vs /.test(x.title)).slice(0, 12)) console.log("PÁG", x.start_date, x.title, JSON.stringify(x.tags), JSON.stringify(x.competition), JSON.stringify(x.broadcast));
  } catch (x) { console.log("PÁG", m, "erro", x.message); }
}));
process.exit(0);
