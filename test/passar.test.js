// Passar as preferências do link antigo para o novo
import test from "node:test";
import assert from "node:assert/strict";
import { NOVO, recolher, codificar, descodificar, guardar, resumo, passagem } from "../web/src/passar.js";

const ANTIGO = "https://p01--var--tdhb8zl9kmy6.code.run";
const armazem = (o = {}) => { const m = new Map(Object.entries(o)); return { get length() { return m.size; }, key: (i) => [...m.keys()][i], getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, String(v)); }, tudo: () => Object.fromEntries(m) }; };
const abrir = (endereco, guardado, resposta = true) => {
  const u = new URL(endereco), j = { perguntas: [], avisos: [], foi: null, localStorage: guardado };
  j.location = { origin: u.origin, pathname: u.pathname, hash: u.hash, replace: (x) => { j.foi = x; } };
  j.history = { replaceState: (a, b, x) => { j.limpo = x; } };
  j.confirm = (t) => { j.perguntas.push(t); return resposta; }; j.alert = (t) => j.avisos.push(t);
  return j;
};
const noticia = (id, t = "Título com ção e 🏆") => ({ id, ts: 1, text: t, t: { pt: `==Benfica== ${t}` } });
const palavras = (s) => JSON.stringify({ v: 1, termos: { golo: { s, a: [] } }, citacoes: [{ t: "Citação", a: "Alguém", o: "" }] });

test("passar: do link antigo para o novo, com confirmação, juntando ao que já lá estava", async () => {
  const antigo = armazem({ "var-favoritos": JSON.stringify([noticia("a"), noticia("b")]), "glos-meus": palavras(["batatada", "tento"]), "var-ligas": '["por.1"]', "var-lingua": "pt", "outra-coisa": "não é do site" });
  const j1 = abrir(`${ANTIGO}/passar`, antigo);
  assert.equal(await passagem(j1), true);
  assert.ok(j1.foi.startsWith(`${NOVO}/#passar=`));
  assert.doesNotMatch(j1.foi.split("#")[0], /Benfica|passar=/); // as preferências só vão depois do «#», que não sai do browser

  const novo = armazem({ "var-favoritos": JSON.stringify([noticia("b", "já cá estava"), noticia("c")]), "glos-meus": palavras(["tento", "balázio"]) });
  const j2 = abrir(j1.foi, novo);
  assert.equal(await passagem(j2), false);
  assert.match(j2.perguntas[0], /2 favoritos[\s\S]*3 palavras e notas do glossário[\s\S]*as tuas escolhas/);
  assert.equal(j2.limpo, "/");
  const r = novo.tudo(), favs = JSON.parse(r["var-favoritos"]);
  assert.deepEqual(favs.map((x) => x.id).sort(), ["a", "b", "c"]);
  assert.equal(favs.find((x) => x.id === "a").text, "Título com ção e 🏆");
  assert.deepEqual(JSON.parse(r["glos-meus"]).termos.golo.s.sort(), ["balázio", "batatada", "tento"]);
  assert.equal(JSON.parse(r["glos-meus"]).citacoes.length, 1);
  assert.equal(r["var-ligas"], '["por.1"]');
  assert.equal(r["outra-coisa"], undefined);
});

test("passar: sem confirmação não muda nada; um link estragado ou vazio também não", async () => {
  const dados = await codificar({ "var-lingua": "fr" });
  const g = armazem({ "var-lingua": "pt" });
  await passagem(abrir(`${NOVO}/#passar=${dados}`, g, false));
  assert.deepEqual(g.tudo(), { "var-lingua": "pt" });
  for (const mau of ["", "%%%", "abc", await codificar([1]), await codificar({})]) {
    const j = abrir(`${NOVO}/#passar=${mau}`, g);
    assert.equal(await passagem(j), false);
    assert.equal(j.avisos.length, 1, mau);
  }
  assert.deepEqual(g.tudo(), { "var-lingua": "pt" });
  assert.deepEqual(await descodificar(await codificar({ "var-lingua": "fr", "token": "x", "var-ligas": 5 })), { "var-lingua": "fr" });
});

test("passar: abrir o site normalmente não pergunta nada, e 300 favoritos cabem no endereço", async () => {
  for (const e of [`${ANTIGO}/`, `${NOVO}/`, `${ANTIGO}/mercado`, `${NOVO}/passar`]) {
    const j = abrir(e, armazem({ "var-lingua": "pt" }));
    assert.equal(await passagem(j), false, e);
    assert.equal(j.perguntas.length + j.avisos.length, 0, e);
    assert.equal(j.foi, null, e);
  }
  const muitos = Array.from({ length: 300 }, (_, i) => noticia(`n${i}`, `${Math.sin(i)} `.repeat(150)));
  const t = await codificar({ "var-favoritos": JSON.stringify(muitos) });
  assert.ok(t.length < 1e6, `${t.length} caracteres`);
  const g = armazem();
  guardar(g, await descodificar(t));
  assert.equal(JSON.parse(g.getItem("var-favoritos")).length, 300);
  assert.deepEqual(resumo(recolher(g)), ["300 favoritos"]);
});
