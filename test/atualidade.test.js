import { test } from "node:test";
import assert from "node:assert/strict";
import { createAtualidade } from "../server/atualidade.js";
import { createCenarios } from "../server/cenarios.js";
import { sensivel, temasDaAtualidade, titulosDoTema, _temas } from "../web/src/glossario/atualidade.js";
import { fichaDoJogo } from "../web/src/glossario/jogo.js";
import { cenariosDoJogo, titulosDaEpoca, MAX_TITULO } from "../web/src/glossario/cenarios.js";

const T0 = Date.now();
const n = (t, fonte, horas = 2) => ({ t, fonte, ts: T0 - horas * 3600e3, url: "https://exemplo.pt/" + fonte });
const TEMPESTADE = [n("Depressão Charles traz chuva e vento forte ao Norte", "SIC Notícias", 1), n("Tempestade Charles: IPMA agrava avisos para laranja", "Público")];
const doJogo = (j, temas, o = {}) => cenariosDoJogo(fichaDoJogo(j), j, { noticias: { atualidade: temas } }, { quantos: 99, ...o });
const lista = (cs, c, l) => cs.find((x) => x.id === c).lados.find((x) => x.id === l).titulos;

test("atualidade: um tema precisa de dois jornais e das últimas 48 horas, e a tempestade leva o nome", () => {
  const [t] = temasDaAtualidade(TEMPESTADE, T0);
  assert.equal(t.id, "tempestade");
  assert.equal(t.nome, "tempestade Charles");
  assert.equal(t.pais, "Portugal");
  assert.equal(t.jornais, 2);
  assert.deepEqual(temasDaAtualidade([TEMPESTADE[0]], T0), []);
  assert.deepEqual(temasDaAtualidade([TEMPESTADE[0], { ...TEMPESTADE[0], t: "Depressão Charles deixa aviso de chuva" }], T0), []);
  // o que já passou não serve
  assert.deepEqual(temasDaAtualidade(TEMPESTADE, T0 + 72 * 3600e3), []);
});

test("atualidade: tragédias, guerras e doenças nunca dão títulos", () => {
  assert.deepEqual(temasDaAtualidade([...TEMPESTADE, n("Tempestade Charles faz dois mortos", "JN")], T0), []);
  for (const t of ["Greve geral marcada após agressões", "Ataque em Kiev", "Homem detido por burla", "Incêndio faz três feridos"]) assert.ok(sensivel(t), t);
  for (const t of ["Greve dos comboios amanhã", "Lotaria do Natal: saiu a taluda em Braga"]) assert.ok(!sensivel(t), t);
});

test("atualidade: um assunto de outro país só serve aos jogos desse país; os do mundo servem a todos", () => {
  const [greve] = temasDaAtualidade([n("Greve em França fecha aeroportos", "SIC Notícias"), n("França: nova greve geral na quinta-feira", "DN")], T0);
  assert.equal(greve.pais, "França");
  const x = { W: { t: "Lyon", o: "o Lyon" }, L: { t: "Nice", o: "o Nice" }, onde: "em Lyon", ondeL: "em Lyon" };
  assert.deepEqual(titulosDoTema(greve, "vence", x, ["Portugal"]), []);
  assert.ok(titulosDoTema(greve, "vence", x, ["França"]).length);
  const [sorte] = temasDaAtualidade([n("Lotaria do Natal: saiu a taluda em Braga", "DN"), n("El Gordo deixa prémio em Madrid", "TSF")], T0);
  assert.equal(sorte.pais, null);
});

test("atualidade nos títulos pré-preparados: o exemplo da tempestade, com a notícia que lhe deu origem", () => {
  const j = { h: "Estoril", a: "Benfica", comp: "Liga Portugal", inicio: Date.parse("2026-10-10T19:30Z") };
  const temas = temasDaAtualidade(TEMPESTADE, T0);
  const derrota = lista(doJogo(j, temas), "casa", "fora").filter((t) => t.tag === "atualidade");
  const t = derrota.find((x) => x.t === "Tempestade Charles afeta o Benfica: três pontos perdidos no Estoril");
  assert.ok(t, derrota.map((x) => x.t).join("\n"));
  assert.match(t.porque, /Charles/);
  // e aparece logo na primeira leva, sem precisar de «Mais ideias»
  assert.ok(lista(doJogo(j, temas, { quantos: 7 }), "casa", "fora").some((x) => x.tag === "atualidade"));
  assert.ok(!lista(doJogo(j, []), "casa", "fora").some((x) => x.tag === "atualidade"));
  // depois do jogo, também nas sugestões
  assert.ok(titulosDaEpoca(fichaDoJogo(j), { ...j, hs: 2, as: 0, ft: true }, { temas }).some((x) => /tempestade/i.test(x.t)));
});

test("atualidade: todos os temas dão títulos inteiros, dentro do tamanho, para os três desfechos", () => {
  const jogos = [{ h: "Estoril", a: "Benfica", comp: "Liga Portugal" }, { h: "Lakers", a: "Celtics", comp: "NBA", mod: "basquetebol" }, { h: "Portugal", a: "Espanha", comp: "Liga das Nações" }];
  for (const tema of _temas) for (const jogo of jogos) {
    const j = { ...jogo, inicio: Date.parse("2026-10-10T19:30Z") };
    const t = { id: tema.id, pais: null, n: tema.comNome ? " Charles" : "", nome: tema.nome(" Charles"), titular: "x" };
    const todos = doJogo(j, [t]).flatMap((c) => c.lados.flatMap((l) => l.titulos)).filter((x) => x.tag === "atualidade");
    assert.ok(todos.length >= 2, `${tema.id} ${j.h}`);
    for (const x of todos) { assert.ok(!/undefined|null|\s{2}|[.]$|\s$/.test(x.t), x.t); assert.ok(x.t.length <= MAX_TITULO, x.t); }
  }
});

test("atualidade no servidor: guarda só o recente e sem repetidos, e a IA recebe os títulos dos jornais sem as tragédias", async () => {
  const at = createAtualidade();
  const j = (t, fonte, horas = 1, o = {}) => at.juntar({ titulo: t, fonte, ts: Date.now() - horas * 3600e3, lang: "pt", ...o });
  assert.ok(j(TEMPESTADE[0].t, "SIC Notícias"));
  assert.ok(!j(TEMPESTADE[0].t, "SIC Notícias"));
  assert.ok(j(TEMPESTADE[1].t, "Público"));
  assert.ok(!j("Notícia velha que já não interessa a ninguém", "DN", 72));
  assert.ok(!j("Storm Charles hits the north of the country", "BBC", 1, { lang: "en" }));
  j("Homem morre em acidente na A1 esta manhã", "DN");
  j("Museu do Prado bate recorde de visitantes este ano", "DN");
  assert.equal(at.temas()[0].id, "tempestade");
  assert.ok(at.titulares().includes("Museu do Prado bate recorde de visitantes este ano"));
  assert.ok(!at.titulares().some((t) => /morre/.test(t)));
  let pedido = "";
  const c = createCenarios({ atualidade: at, tabela: async () => [], dadosDoJogo: () => ({}), ia: async (p) => { pedido = p.pedido; return { texto: "{}", motor: "x" }; } });
  const r = await c({ h: "Estoril", a: "Benfica", comp: "Liga Portugal", inicio: String(Date.now() + 86400e3), ia: true });
  assert.equal(r.noticias.atualidade[0].nome, "tempestade Charles");
  assert.match(pedido, /Atualidade do país e do mundo[^]*Charles/);
  assert.doesNotMatch(pedido, /acidente na A1/);
});
