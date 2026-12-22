import { test } from "node:test";
import assert from "node:assert/strict";
import { arrumar, ptbr, numeros } from "../web/src/glossario/escrita.js";
import { REGRAS, regrasEmTexto } from "../web/src/glossario/regras-zerozero.js";
import { interno, limitador } from "../server/protecao.js";
import { lerCuriosidades } from "../server/curiosidades.js";
import { lerJson, pedirIA, esperaDoGroq, estadoIA, _iaTeste } from "../server/ia.js";

test("escrita: aspas «», ponto final dentro ou fora das aspas e maiúscula depois dos dois pontos", () => {
  assert.equal(arrumar('O treinador disse: "estamos preparados".'), "O treinador disse: «Estamos preparados.»");
  assert.equal(arrumar('"Foi um jogo difícil.", acrescentou Marco.'), "«Foi um jogo difícil», acrescentou Marco.");
  assert.equal(arrumar("A exibição foi «fantástica»."), "A exibição foi «fantástica».");
  assert.equal(arrumar('Disse "isto é o "nosso" momento" ontem.'), "Disse «isto é o “nosso” momento» ontem.");
});

test("escrita: números como o zerozero os escreve", () => {
  assert.equal(numeros("Marcou 3 golos e fez 2 assistências em 11 jogos."), "Marcou três golos e fez duas assistências em 11 jogos.");
  assert.equal(numeros("Ganhou 1 vez, em 4 de outubro, por 2-1, aos 9', num 4-3-3, às 9h00."), "Ganhou uma vez, em 4 de outubro, por 2-1, aos 9', num 4-3-3, às 9h00.");
  assert.equal(numeros("90% dos 6140 adeptos"), "90 por cento dos 6.140 adeptos");
  assert.equal(numeros("Custou 60.000.000 € e mais 15M€ em 2024"), "Custou 60 milhões de euros e mais 15 milhões de euros em 2024");
  assert.equal(numeros("o 1.º lugar e a 3.ª vez na Liga 2 e na Fórmula 1"), "o primeiro lugar e a terceira vez na Liga 2 e na Fórmula 1");
});

test("escrita: do português do Brasil para o de Portugal, sem estragar expressões de cá", () => {
  assert.equal(ptbr("O time está trabalhando muito. O goleiro do Antônio chutou e foi gol, com a torcida no gramado."), "A equipa está a trabalhar muito. O guarda-redes do António rematou e foi golo, com a massa adepta no relvado.");
  for (const x of ["Consoada a meias entre Benfica e Famalicão", "Benfica veste o fato de líder", "Se ganharmos, vamos à final. O departamento técnico decide."]) assert.equal(ptbr(x), x);
});

test("regras do zerozero: em texto para a IA, todas ou só as dos temas pedidos", () => {
  assert.ok(REGRAS.length >= 10);
  const todas = regrasEmTexto();
  for (const g of REGRAS) assert.ok(todas.includes(g.t), g.t);
  const titulos = regrasEmTexto(["Títulos"]);
  assert.ok(titulos.includes("90 caracteres"));
  assert.ok(titulos.length < todas.length / 2);
});

test("IA: lê o JSON da resposta com o raciocínio e a cerca de código à volta", () => {
  assert.deepEqual(lerJson('<think>{ rascunho }</think>\n```json\n{"empate": ["Um", "Dois"]}\n```'), { empate: ["Um", "Dois"] });
});

test("proteção: endereços internos recusados e limite de pedidos por hora", () => {
  for (const h of ["localhost", "127.0.0.1", "10.0.0.5", "172.16.3.1", "192.168.0.10", "169.254.169.254", "[::1]"]) assert.ok(interno(h), h);
  for (const h of ["t.me", "streamff.pro", "cdn4.telesco.pe", "172.15.0.1"]) assert.ok(!interno(h), h);
  const limite = limitador({ porHora: 2 });
  let passou = 0, estado = null;
  const res = { status(c) { estado = c; return this; }, json() { return this; }, set() { return this; } };
  for (let i = 0; i < 3; i++) limite({ ip: "1.2.3.4", headers: {}, get: () => undefined }, res, () => { passou++; });
  assert.equal(passou, 2);
  assert.equal(estado, 429);
});

test("curiosidades: só as que têm texto, com fonte quando é um endereço", () => {
  const c = lerCuriosidades({ curiosidades: [{ texto: "O FC Porto venceu os últimos três jogos com o Benfica no Dragão.", fonte: "https://www.zerozero.pt" }, "Curto", { texto: "Sem fonte mas com texto suficiente para contar.", fonte: "zerozero" }] });
  assert.equal(c.length, 2);
  assert.equal(c[0].fonte, "https://www.zerozero.pt");
  assert.equal(c[1].fonte, null);
});

test("IA: um modelo do Groq sem quota passa ao seguinte, e sem chaves diz o que falta", async () => {
  const original = globalThis.fetch;
  const antes = { g: process.env.GROQ_API_KEY, ge: process.env.GEMINI_API_KEY, c: process.env.ANTHROPIC_API_KEY, m: process.env.IA_MOTORES };
  const pedidos = [];
  try {
    delete process.env.GEMINI_API_KEY; delete process.env.ANTHROPIC_API_KEY; delete process.env.IA_MOTORES;
    delete process.env.GROQ_API_KEY;
    _iaTeste.limpar();
    await assert.rejects(pedirIA({ sistema: "s", pedido: "p" }), (e) => e.codigo === "sem-chave" && /não está configurada/.test(e.message));
    process.env.GROQ_API_KEY = "teste";
    globalThis.fetch = async (url, op) => {
      const corpo = JSON.parse(op.body);
      pedidos.push(corpo.model);
      if (pedidos.length === 1) return { ok: false, status: 429, text: async () => "rate limit" };
      return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: '{"texto": "ok"}' } }] }) };
    };
    const r = await pedirIA({ sistema: "s", pedido: "p", uso: "teste" });
    assert.deepEqual(r.json, { texto: "ok" });
    assert.equal(r.motor, "Groq");
    assert.equal(pedidos.length, 2);
    assert.notEqual(pedidos[0], pedidos[1]);
  } finally {
    globalThis.fetch = original;
    for (const [k, v] of [["GROQ_API_KEY", antes.g], ["GEMINI_API_KEY", antes.ge], ["ANTHROPIC_API_KEY", antes.c], ["IA_MOTORES", antes.m]]) { if (v == null) delete process.env[k]; else process.env[k] = v; }
  }
});

test("IA: sem quota em todos os modelos, a explicação em português e o erro técnico à parte; o tempo de espera do Groq", async () => {
  const original = globalThis.fetch;
  const antes = { g: process.env.GROQ_API_KEY, ge: process.env.GEMINI_API_KEY, c: process.env.ANTHROPIC_API_KEY, m: process.env.IA_MOTORES };
  try {
    _iaTeste.limpar();
    process.env.GROQ_API_KEY = "teste"; delete process.env.GEMINI_API_KEY; delete process.env.ANTHROPIC_API_KEY; delete process.env.IA_MOTORES;
    let pedidos = 0;
    globalThis.fetch = async () => { pedidos++; return { ok: false, status: 429, text: async () => "Rate limit reached for model on tokens per day (TPD). Please try again in 10m5.232s." }; };
    await assert.rejects(pedirIA({ sistema: "s", pedido: "p" }), (e) => e.codigo === "quota" && /limite de hoje/.test(e.message) && /429/.test(e.detalhe));
    const n = pedidos;
    // os modelos sem quota ficam de parte até ao fim da espera: o pedido seguinte nem chega ao Groq
    await assert.rejects(pedirIA({ sistema: "s", pedido: "p", modelosGroq: ["qwen/qwen3.8-27b"] }), (e) => e.codigo === "quota");
    assert.equal(pedidos, n);
  } finally {
    globalThis.fetch = original;
    _iaTeste.limpar();
    for (const [k, v] of [["GROQ_API_KEY", antes.g], ["GEMINI_API_KEY", antes.ge], ["ANTHROPIC_API_KEY", antes.c], ["IA_MOTORES", antes.m]]) { if (v == null) delete process.env[k]; else process.env[k] = v; }
  }
  assert.equal(esperaDoGroq("Please try again in 10m5.232s."), (10 * 60 + 5.232) * 1000 + 30e3);
  assert.equal(esperaDoGroq("Please try again in 1h2m"), (3600 + 120) * 1000 + 30e3);
  assert.equal(esperaDoGroq("sem indicação"), 15 * 60e3);
});

test("IA: uma resposta vazia ou cortada passa ao modelo seguinte, e os pedidos da tradução não apagam os dos outros usos", async () => {
  const original = globalThis.fetch;
  const antes = { g: process.env.GROQ_API_KEY, ge: process.env.GEMINI_API_KEY, c: process.env.ANTHROPIC_API_KEY, m: process.env.IA_MOTORES };
  const pedidos = [];
  try {
    _iaTeste.limpar();
    process.env.GROQ_API_KEY = "teste"; delete process.env.GEMINI_API_KEY; delete process.env.ANTHROPIC_API_KEY; delete process.env.IA_MOTORES;
    globalThis.fetch = async (url, op) => {
      const modelo = JSON.parse(op.body).model;
      pedidos.push(modelo);
      const content = modelo === "a" ? "" : modelo === "b" ? '{"t": "cort' : '{"t": "ok"}';
      return { ok: true, status: 200, json: async () => ({ choices: [{ finish_reason: modelo === "c" ? "stop" : "length", message: { content } }] }) };
    };
    const r = await pedirIA({ sistema: "s", pedido: "p", uso: "títulos de teste", modelosGroq: ["a", "b", "c"] });
    assert.deepEqual([r.json, r.modelo, pedidos], [{ t: "ok" }, "c", ["a", "b", "c"]]);
    await assert.rejects(pedirIA({ sistema: "s", pedido: "p", uso: "falha de teste", modelosGroq: ["a"] }), (e) => e.codigo === "falhou" && /0 caracteres, fim: length/.test(e.detalhe));
    for (let i = 0; i < 20; i++) await pedirIA({ sistema: "s", pedido: "p", uso: "tradução de teste", modelosGroq: ["c"] });
    const n = (u) => estadoIA().ultimos.filter((x) => x.uso === u).length;
    assert.deepEqual([n("títulos de teste"), n("tradução de teste")], [1, 8]);
  } finally {
    globalThis.fetch = original;
    for (const [k, v] of [["GROQ_API_KEY", antes.g], ["GEMINI_API_KEY", antes.ge], ["ANTHROPIC_API_KEY", antes.c], ["IA_MOTORES", antes.m]]) { if (v == null) delete process.env[k]; else process.env[k] = v; }
  }
});

test("IA: um modelo do Groq pode levar um raciocínio só para ele", async () => {
  const original = globalThis.fetch;
  const antes = { g: process.env.GROQ_API_KEY, ge: process.env.GEMINI_API_KEY, c: process.env.ANTHROPIC_API_KEY, m: process.env.IA_MOTORES };
  const pedidos = [];
  try {
    _iaTeste.limpar();
    process.env.GROQ_API_KEY = "teste"; delete process.env.GEMINI_API_KEY; delete process.env.ANTHROPIC_API_KEY; delete process.env.IA_MOTORES;
    globalThis.fetch = async (url, op) => {
      const b = JSON.parse(op.body), vazia = /120b/.test(b.model);
      pedidos.push([b.model, b.reasoning_effort]);
      return { ok: true, status: 200, json: async () => ({ choices: [{ finish_reason: vazia ? "length" : "stop", message: { content: vazia ? "" : '{"t": "ok"}' } }] }) };
    };
    const r = await pedirIA({ sistema: "s", pedido: "p", uso: "teste", esforco: "medium", modelosGroq: ["openai/gpt-oss-120b", { modelo: "openai/gpt-oss-20b", esforco: "low" }] });
    assert.deepEqual([r.json, r.modelo], [{ t: "ok" }, "openai/gpt-oss-20b"]);
    assert.deepEqual(pedidos, [["openai/gpt-oss-120b", "medium"], ["openai/gpt-oss-20b", "low"]]);
    assert.match(estadoIA().ultimos.find((x) => x.uso === "teste").saltados[0], /120b.*0 caracteres, fim: length/); // o estado diz porque o primeiro não serviu
  } finally {
    globalThis.fetch = original;
    for (const [k, v] of [["GROQ_API_KEY", antes.g], ["GEMINI_API_KEY", antes.ge], ["ANTHROPIC_API_KEY", antes.c], ["IA_MOTORES", antes.m]]) { if (v == null) delete process.env[k]; else process.env[k] = v; }
  }
});
