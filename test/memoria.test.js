import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import fs from "node:fs";
import { formatador } from "../server/util.js";
import { reserva, memoria, semSegredos, aliviar, MB } from "../server/memoria.js";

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
