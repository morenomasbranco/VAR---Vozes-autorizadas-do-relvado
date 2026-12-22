import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LANGS, FRASES, frase } from "../web/src/linguas.js";
import { clubeFixo, nomeFixo, pedacos } from "../web/src/nomes-fixos.js";
import { criarTradutor } from "../web/src/tradutor.js";
import { ENDERECOS } from "../server/gtradutor.js";
import { precisaTraducao } from "../server/traduz.js";

const ler = (f) => readFileSync(new URL(`../web/src/${f}`, import.meta.url), "utf8");

test("línguas: cada frase existe nas seis línguas, com os mesmos valores por preencher", () => {
  const valores = (t) => (t.match(/\{\w+\}/g) || []).sort().join();
  for (const [pt, l] of FRASES) for (const { id } of LANGS) {
    assert.ok(l[id], `falta «${pt}» em ${id}`);
    assert.equal(valores(l[id]), valores(pt), `${id}: «${pt}»`);
  }
  assert.equal(frase("es", "Ler a peça em {fonte}", { fonte: "Record" }), "Leer la noticia en Record");
  assert.equal(frase("de", "uma frase que não existe"), "uma frase que não existe");
});

test("línguas: todas as frases pedidas nas páginas estão no dicionário", () => {
  for (const f of ["App.jsx", "Distritais.jsx"]) {
    const s = ler(f);
    for (const m of s.matchAll(/\bf\((?:[^()"]*\? )?"([^"]+)"(?: : "([^"]+)")?/g)) for (const t of [m[1], m[2]]) if (t) assert.ok(FRASES.has(t), `${f}: «${t}»`);
  }
});

test("nomes fixos: os clubes portugueses ficam à parte, os países não", () => {
  assert.deepEqual(pedacos("Porto vence Casa Pia e lidera"), [{ t: "Porto", fixo: true }, { t: " vence ", fixo: false }, { t: "Casa Pia", fixo: true }, { t: " e lidera", fixo: false }]);
  assert.deepEqual(pedacos("Greve em Porto Alegre"), [{ t: "Greve em Porto Alegre", fixo: false }]);
  assert.deepEqual(pedacos("Vitória do Sportinguista"), [{ t: "Vitória do Sportinguista", fixo: false }]); // «vitória», e não o clube
  assert.ok(clubeFixo("Vitória") && clubeFixo("Académico") && !clubeFixo("Bayern de Munique"));
  assert.ok(nomeFixo("Rafael Leão") && !nomeFixo("Alemanha") && !nomeFixo("Seleção Nacional"));
});

// um Google de brincar: «dicionario» diz o que muda em cada linha
const google = (pedidos, dicionario) => async (url, op) => {
  const linhas = decodeURIComponent(op.body.slice(2)).split("\n");
  pedidos.push({ url, linhas });
  return { ok: true, json: async () => [linhas.map((l, i) => [dicionario(l) + (i < linhas.length - 1 ? "\n" : "")])] };
};
const depressa = async () => {};
const acabar = () => new Promise((r) => { setTimeout(r, 20); });

test("tradutor: pede só o que está no ecrã, uma vez, e em português não pede nada", async () => {
  const pedidos = [];
  let avisos = 0;
  const t = criarTradutor({ buscar: google(pedidos, (l) => `EN ${l}`), esperar: depressa, avisar: () => { avisos++; } });
  assert.equal(t.texto("Já em inglês", "en", "en-GB"), "Já em inglês");
  t.texto("==Benfica== vence", "en", "pt");
  t.texto("Marca informa", "en", "es");
  t.seguir();
  await acabar();
  assert.equal(pedidos.length, 2); // uma língua de origem por pedido
  assert.match(pedidos[0].url, /sl=pt&tl=en/);
  assert.match(pedidos[1].url, /sl=es&tl=en/);
  assert.equal(t.texto("==Benfica== vence", "en", "pt"), "EN ==Benfica== vence");
  assert.equal(t.jaTem("Marca informa", "en"), "EN Marca informa");
  assert.equal(avisos, 2);
  t.seguir();
  await acabar();
  assert.equal(pedidos.length, 2); // já está traduzido: não volta a pedir
});

test("tradutor: uma língua por identificar («outro», «multi») fica para o Google reconhecer", async () => {
  const pedidos = [];
  const t = criarTradutor({ buscar: google(pedidos, (l) => `ES ${l}`), esperar: depressa });
  t.texto("Rubiales convicted", "es", "outro"); t.texto("Outro título", "es", "multi"); t.seguir();
  await acabar();
  assert.deepEqual(pedidos.map((p) => p.linhas), [["Rubiales convicted"], ["Outro título"]]); // um de cada vez: podem ser línguas diferentes
  assert.match(pedidos[0].url, /sl=auto&tl=es/);
});

test("um título que já nasceu na língua pedida não vai ao Google", () => {
  const it = (orig, o = {}) => ({ orig, raw: true, t: { pt: "Título", en: "Título" }, ...o });
  assert.equal(precisaTraducao(it("pt"), "pt"), false);
  assert.equal(precisaTraducao(it("pt"), "en"), true);
  assert.equal(precisaTraducao(it("en"), "en"), false);
  assert.equal(precisaTraducao(it("es"), "pt"), true);
  assert.equal(precisaTraducao(it("outro"), "pt"), true);
  assert.equal(precisaTraducao(it("es", { tr: { pt: true } }), "pt"), false);
  assert.equal(precisaTraducao(it("es", { raw: false }), "pt"), false);
  assert.equal(precisaTraducao(it("es", { raw: false, t: { pt: "Título" } }), "en"), true);
});

test("o servidor pede português de Portugal ao Google", () => {
  for (const url of ENDERECOS) { assert.match(url("pt"), /tl=pt-PT&/); assert.match(url("es"), /tl=es&/); }
});

test("tradutor: em português só pede os títulos estrangeiros", async () => {
  const pedidos = [];
  const t = criarTradutor({ buscar: google(pedidos, (l) => `PT ${l}`), esperar: depressa });
  assert.equal(t.texto("Benfica vence", "pt", "pt-PT"), "Benfica vence");
  t.texto("El Madrid golea", "pt", "es"); t.seguir();
  await acabar();
  assert.deepEqual(pedidos.map((p) => p.linhas), [["El Madrid golea"]]);
  assert.match(pedidos[0].url, /sl=es&tl=pt-PT/); // português de Portugal
  assert.equal(t.texto("El Madrid golea", "pt", "es"), "PT El Madrid golea");
});

test("tradutor: o que saiu do ecrã antes de seguir deixa de se pedir", async () => {
  const pedidos = [];
  let soltar;
  const porta = new Promise((r) => { soltar = r; });
  const g = google(pedidos, (l) => l);
  const t = criarTradutor({ buscar: async (...a) => { const r = await g(...a); if (pedidos.length === 1) await porta; return r; }, esperar: depressa });
  t.texto("primeiro", "en", "pt"); t.seguir();
  t.texto("secção antiga", "en", "pt"); t.seguir();
  t.texto("secção nova", "en", "pt"); t.seguir();
  soltar();
  await acabar();
  assert.deepEqual(pedidos.map((p) => p.linhas), [["primeiro"], ["secção nova"]]);
});

test("tradutor: um clube que saiu mudado volta com o nome certo", async () => {
  const pedidos = [];
  const t = criarTradutor({ buscar: google(pedidos, (l) => l.replace("Académico", "Academic").replace("empata", "draws")), esperar: depressa });
  t.texto("==Académico== empata", "en", "pt"); t.seguir();
  await acabar();
  assert.deepEqual(pedidos[1].linhas, ["Benfica empata"]);
  assert.equal(t.texto("==Académico== empata", "en", "pt"), "==Académico== draws");
});

test("tradutor: se o Google recusar, o texto fica como está e descansa um minuto", async () => {
  let n = 0;
  const t = criarTradutor({ buscar: async () => { n++; return { ok: false, status: 429 }; }, esperar: depressa });
  assert.equal(t.texto("Título", "fr", "pt"), "Título"); t.seguir();
  await acabar();
  assert.ok(t.emPausa());
  t.texto("Título", "fr", "pt"); t.seguir();
  await acabar();
  assert.equal(n, 1);
});
