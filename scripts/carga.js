// Carga de teste: muitas pessoas a abrir o site ao mesmo tempo, cada uma com os pedidos que a página faz ao abrir, a
// ligação do tempo real e as imagens. Só contra um servidor neste computador, nunca contra o site publicado.
// Uso: node scripts/carga.js [visitantes] [segundos] [porta]
const [visitantes, segundos, porta] = [Number(process.argv[2]) || 30, Number(process.argv[3]) || 60, Number(process.argv[4]) || 3001];
const SITE = `http://localhost:${porta}`;
const ABRIR = ["/", "/api/sources", "/api/leagues", "/api/items?limit=400", "/api/items?limit=1500", "/api/pt/eventos?limit=400", "/api/videos/latest?limit=150",
  "/api/oficiais", "/api/capas", "/api/efemerides?lang=pt", "/api/zapping", "/api/pt/aovivo", "/api/pt/competicoes", "/api/distritais", "/api/distritais/diretos", "/api/glossario/jogos"];
const conta = { pedidos: 0, falhas: 0, bytes: 0, lentos: 0, pior: 0 };
const ler = async (p) => {
  const t = Date.now();
  try {
    const r = await fetch(SITE + p, { signal: AbortSignal.timeout(20000) });
    const b = await r.arrayBuffer();
    conta.pedidos++; conta.bytes += b.byteLength;
    if (r.status >= 500) conta.falhas++;
    return b;
  } catch { conta.falhas++; return null; } finally { const ms = Date.now() - t; conta.pior = Math.max(conta.pior, ms); if (ms > 3000) conta.lentos++; }
};
const json = (b) => { try { return JSON.parse(Buffer.from(b).toString("utf8")); } catch { return null; } };
const estado = async (nome) => {
  const d = await fetch(`${SITE}/api/diagnostico`, { signal: AbortSignal.timeout(20000) }).then((r) => r.json()).catch(() => null);
  const m = d?.memoria;
  console.log(m ? `#CARGA ${nome}: processo ${m.usada} MB (máximo ${m.maximo}) · heap ${m.heap} (máximo ${m.heapMaximo}, limite ${m.limiteHeap}) · contentor ${m.contentor} · reserva ${m.reserva} · apertos ${m.apertos?.vezes} · falhas ${m.falhas?.length} · arranque ${d.arranque}` : `#CARGA ${nome}: o servidor não respondeu`);
  return d;
};

const antes = await estado("antes");
const fim = Date.now() + segundos * 1000;
async function visitante(n) {
  await new Promise((r) => setTimeout(r, Math.random() * 5000));
  while (Date.now() < fim) {
    const ctl = new AbortController();
    // um em cada cinco deixa de ler o tempo real sem fechar a ligação (telemóvel com o ecrã apagado)
    fetch(`${SITE}/api/stream`, { signal: ctl.signal }).then(async (r) => { if (n % 5) for await (const x of r.body) void x; }).catch(() => {});
    const r = await Promise.all(ABRIR.map(ler));
    const videos = json(r[ABRIR.findIndex((x) => x.startsWith("/api/videos"))]) || [], itens = json(r[ABRIR.findIndex((x) => x.endsWith("1500"))]) || [];
    const imagens = [...videos.slice(0, 30).map((v) => `/api/videos/thumb/${encodeURIComponent(v.video_id)}`), ...itens.slice(n * 5, n * 5 + 20).map((i) => `/api/noticias/imagem/${encodeURIComponent(i.id)}`)];
    for (let i = 0; i < imagens.length && Date.now() < fim; i += 6) await Promise.all(imagens.slice(i, i + 6).map(ler));
    ctl.abort();
    await new Promise((r) => setTimeout(r, 2000));
  }
}
await Promise.all(Array.from({ length: visitantes }, (_, n) => visitante(n)));
const durante = await estado("no fim da carga");
await new Promise((r) => setTimeout(r, 20000));
const depois = await estado("20 s depois");
console.log(`#CARGA ${visitantes} visitantes, ${segundos} s: ${conta.pedidos} pedidos, ${(conta.bytes / 1048576).toFixed(0)} MB, ${conta.falhas} falhas, ${conta.lentos} acima de 3 s (o pior ${conta.pior} ms)`);
if (!antes || !durante || !depois || antes.arranque !== depois.arranque) { console.log("#CARGA o servidor caiu ou reiniciou"); process.exit(1); }
process.exit(0);
