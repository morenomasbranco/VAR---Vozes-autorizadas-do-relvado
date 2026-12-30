// Diagnóstico passageiro do calendário do FC Porto
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const B = "https://www.fcporto.pt/pt/";
await Promise.all(["calendario", "agenda", "agenda/2027/01", "agenda/2027/1", "agenda/2027-01", "agenda/2027-01-01", "agenda?date=2027-01-01", "agenda?month=1&year=2027", "calendario/2027/01", "calendario/2027/1", "calendario/2027-01", "calendario/2027-01-01"].map(async (u) => {
  try {
    const r = await fetch(B + u, { headers: { "User-Agent": UA, Accept: "text/html" }, signal: AbortSignal.timeout(40000) }), h = await r.text();
    const dias = h.match(/id="20\d\d-\d\d-\d\d"/g) || [];
    console.log("PÁG", u, r.status, r.url, h.length, "dias", dias.length, dias[0], dias.at(-1), "jogos", (h.match(/event-detail-title/g) || []).length);
    if (u === "agenda" || u === "calendario") console.log("JS", JSON.stringify((h.match(/src="[^"]+\.js[^"]*"/g) || []).slice(0, 8)));
  } catch (x) { console.log("PÁG", u, "erro", x.message); }
}));
for (const js of ["https://www.fcporto.pt/calendariofcporto.ics"]) try { const r = await fetch(js, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(40000) }), t = await r.text(); console.log("PÁG ics", r.status, r.url, t.length, (t.match(/BEGIN:VEVENT/g) || []).length); } catch (x) { console.log("PÁG ics erro", x.message); }
process.exit(0);
