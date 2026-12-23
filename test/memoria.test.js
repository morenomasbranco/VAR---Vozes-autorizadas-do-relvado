import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import fs from "node:fs";
import { formatador } from "../server/util.js";
import http from "node:http";
import { reserva, memoria, semSegredos, aliviar, anotar, enviarATodos, MB } from "../server/memoria.js";

test("reserva: o teto em MB é do conjunto das listas, e sai o que foi usado há mais tempo", () => {
  const a = reserva("teste-a"), b = reserva("teste-b");
  const teto = memoria().tetoReserva;
  a.set("fica", { buf: Buffer.alloc(MB) });
  a.set("sai", { buf: Buffer.alloc(MB) });
  for (let i = 0; i < teto - 2; i++) { b.set(`v${i}`, Buffer.alloc(MB - 400)); }
  assert.ok(a.get("fica")); // usado agora
  for (let i = 0; i < 3; i++) b.set(`n${i}`, Buffer.alloc(MB));
  assert.equal(a.has("sai"), false);
  assert.ok(a.has("fica"));
  assert.ok(memoria().reserva <= teto);
  for (let i = 0; i < 500; i++) b.set(`muitas${i}`, { tipo: "image/jpeg", buf: Buffer.alloc(MB / 2) });
  assert.ok(memoria().reserva <= teto);
  // a mesma chave não conta duas vezes, e o que se apaga liberta espaço
  b.clear(); a.clear();
  for (let i = 0; i < 10; i++) a.set("x", Buffer.alloc(MB));
  assert.deepEqual([a.size, a.keys(), memoria().listas["teste-a"], memoria().listas["teste-b"]], [1, ["x"], 1, 0]);
  assert.equal(a.delete("x"), true);
  assert.equal(memoria().listas["teste-a"], 0);
});

test("vigia: perto do limite do contentor larga metade da reserva; com folga não mexe em nada", () => {
  const a = reserva("teste-c");
  for (let i = 0; i < 20; i++) a.set(`v${i}`, Buffer.alloc(MB));
  assert.equal(aliviar(300 * MB, 488 * MB), false);
  assert.equal(a.size, 20);
  assert.equal(aliviar(400 * MB, 488 * MB), true);
  assert.ok(a.size <= 10 && a.has("v19") && !a.has("v0"));
  assert.equal(memoria().apertos.vezes, 1);
  a.clear();
});

test("curva da memória: um ponto de 10 em 10 minutos, sem crescer para sempre", () => {
  for (let min = 0; min < 60 * 24 * 30; min++) anotar(min, 100 * MB, 200 * MB);
  const { curva } = memoria();
  assert.ok(curva.length > 70 && curva.length <= 144, String(curva.length));
  assert.deepEqual(curva[0], [0, 100, 200]);
  assert.ok(curva.at(-1)[0] > 60 * 24 * 29);
  assert.ok(curva.every((p, i) => !i || p[0] > curva[i - 1][0]));
});

test("tempo real: quem deixa de ler é desligado, em vez de acumular tudo na memória; os outros recebem tudo", async () => {
  const clientes = new Set();
  const srv = http.createServer((q, r) => { r.writeHead(200, { "Content-Type": "text/event-stream" }); r.flushHeaders(); r.nome = q.url; clientes.add(r); q.on("close", () => clientes.delete(r)); });
  await new Promise((ok) => srv.listen(0, "127.0.0.1", ok));
  let lido = 0;
  const abrir = (nome, aoChegar) => new Promise((ok) => http.get({ port: srv.address().port, host: "127.0.0.1", path: nome, agent: false }, (r) => { r.on("error", () => {}); aoChegar(r); ok(r); }));
  await abrir("/le", (r) => r.on("data", (b) => { lido += b.length; }));
  await abrir("/parado", (r) => r.pause());
  assert.equal(clientes.size, 2);
  const msg = "x".repeat(100 * 1024);
  let maior = 0;
  for (let i = 0; i < 300; i++) {
    enviarATodos(clientes, msg);
    for (const r of clientes) maior = Math.max(maior, r.writableLength);
    await new Promise((ok) => setImmediate(ok));
  }
  await new Promise((ok) => setTimeout(ok, 200));
  assert.deepEqual([...clientes].map((r) => r.nome), ["/le"]);
  assert.equal(lido, 300 * msg.length);
  assert.ok(maior < 1.5 * MB, `${Math.round(maior / 1024)} KB à espera`);
  srv.closeAllConnections(); srv.close();
});

test("duas listas com o mesmo nome não se misturam", () => {
  const a = reserva("igual"), b = reserva("igual");
  a.set("x", 1);
  assert.deepEqual([a.get("x"), b.get("x"), b.size], [1, undefined, 0]);
  a.clear();
});

test("um erro que ninguém apanhou não termina o processo, e fica no diagnóstico sem segredos", async () => {
  const codigo = `import { apanharFalhas, memoria } from "./server/memoria.js"; apanharFalhas(() => {});
    Promise.reject(new Error("falhou https://graph.facebook.com/x?access_token=EAAB1234567890abcdefghijklmnopqrstuv"));
    setTimeout(() => { throw new TypeError("solto"); }, 10);
    setTimeout(() => { console.log(JSON.stringify(memoria().falhas)); }, 60);`;
  const { cod, out } = await new Promise((ok) => execFile(process.execPath, ["--input-type=module", "-e", codigo], (e, out) => ok({ cod: e?.code || 0, out })));
  assert.equal(cod, 0);
  const f = JSON.parse(out);
  assert.deepEqual(f.map((x) => x.tipo), ["exceção", "promessa"]);
  assert.match(f[0].erro, /TypeError: solto/);
  assert.doesNotMatch(out, /EAAB|access_token/);
  assert.equal(semSegredos("Bearer abc.def-123 token: xyz9"), "Bearer … token: …");
  assert.equal(semSegredos("ligação recusada por www.fpf.pt"), "ligação recusada por www.fpf.pt");
});

test("datas: o servidor reutiliza os formatadores (um novo por jogo gastava mais de 100 MB)", () => {
  const o = { timeZone: "Europe/Lisbon" };
  assert.equal(formatador("en-CA", o), formatador("en-CA", { timeZone: "Europe/Lisbon" }));
  assert.notEqual(formatador("en-CA", o), formatador("en-CA", { timeZone: "Europe/Madrid" }));
  assert.equal(formatador("en-CA", o).format(new Date("2026-07-01T23:30:00Z")), "2026-07-02");
  const js = fs.readdirSync(new URL("../server/", import.meta.url), { recursive: true }).filter((f) => f.endsWith(".js") && f !== "util.js");
  assert.ok(js.length > 40);
  for (const f of js) assert.doesNotMatch(fs.readFileSync(new URL(`../server/${f}`, import.meta.url), "utf8"), /new Intl\.DateTimeFormat/, f);
});

test("fontes: guardar um título ou um endereço não prende na memória a página de onde saiu", async () => {
  const codigo = `
    import http from "node:http";
    import { readFeed } from "./server/sources/rss.js";
    import { soltar } from "./server/util.js";
    const heap = () => { gc(); gc(); return process.memoryUsage().heapUsed / 1048576; };
    const srv = http.createServer((q, r) => { r.setHeader("content-type", "text/xml; charset=utf-8"); r.end("<rss version='2.0'><channel><title>j</title>" + Array.from({ length: 40 }, (_, i) => "<item><title>Notícia " + i + " sobre o Benfica e o Sporting</title><link>https://jornal.pt/desporto/uma-noticia-com-endereco-comprido-" + i + "</link><description>" + ("texto da notícia " + i + " ").repeat(400) + "</description></item>").join("") + "</channel></rss>"); });
    await new Promise((ok) => srv.listen(0, "127.0.0.1", ok));
    const url = "http://127.0.0.1:" + srv.address().port + "/";
    const guarda = [];
    for (let i = 0; i < 5; i++) await readFeed(url);
    const a = heap();
    for (let i = 0; i < 60; i++) { const { items } = await readFeed(url); guarda.push(items[3].link, items[5].title); }
    const feed = heap() - a;
    const b = heap();
    for (let i = 0; i < 60; i++) guarda.push(soltar({ t: (("<b>um título qualquer " + i + "</b>") + Math.random().toString(36).repeat(30000)).match(/<b>(.*?)<\\/b>/)[1] }));
    console.log(JSON.stringify({ feed, corte: heap() - b, n: guarda.length, t: guarda[0] }));
    process.exit(0);`;
  const { cod, out, err } = await new Promise((ok) => execFile(process.execPath, ["--expose-gc", "--input-type=module", "-e", codigo], (e, out, err) => ok({ cod: e?.code || 0, out, err })));
  assert.equal(cod, 0, err);
  const r = JSON.parse(out);
  assert.equal(r.n, 180);
  assert.match(r.t, /^https:\/\/jornal\.pt\/desporto\/uma-noticia/);
  assert.ok(r.feed < 4, `o leitor de RSS prende ${r.feed.toFixed(1)} MB`); // preso, seriam uns 16 MB
  assert.ok(r.corte < 4, `o soltar prende ${r.corte.toFixed(1)} MB`);
});
