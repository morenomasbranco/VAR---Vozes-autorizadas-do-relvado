import { test } from "node:test";
import assert from "node:assert/strict";
import { fichaDoJogo } from "../web/src/glossario/jogo.js";
import { epocasDoJogo, pascoa } from "../web/src/glossario/epocas.js";
import { cenariosDoJogo, favorito, leitura, pistasDasNoticias, seriesDe, tipoDaProva, titulosDaEpoca, MAX_TITULO } from "../web/src/glossario/cenarios.js";
import { createCenarios, lerCenarios, limparTitulo, noticiasDe, pedidoDosCenarios } from "../server/cenarios.js";
import { createAgenda, diasComJogos } from "../server/agenda.js";

const NATAL = Date.parse("2026-12-23T20:30Z");
const V = (s) => s.split("");
const todos = (j, ctx = {}, op = {}) => cenariosDoJogo(fichaDoJogo(j), j, ctx, { quantos: 99, ...op });
const lista = (cs, c, l) => cs.find((x) => x.id === c)?.lados.find((x) => x.id === l)?.titulos.map((t) => t.t) || [];
const tudo = (cs) => cs.flatMap((c) => c.lados.flatMap((l) => l.titulos));

test("épocas do ano: pela data do jogo em Lisboa (e pelo país, nas que são só de alguns)", () => {
  const ids = (d, paises = []) => epocasDoJogo(Date.parse(d), paises).map((e) => e.id);
  assert.ok(ids("2026-12-22T20:00Z").includes("natal"));
  assert.ok(ids("2026-12-31T18:00Z").includes("fimdeano"));
  assert.ok(ids("2027-01-06T20:00Z").includes("reis"));
  assert.ok(ids("2027-02-09T20:00Z").includes("carnaval"));
  assert.ok(ids("2027-03-28T18:00Z").includes("pascoa"));
  assert.ok(ids("2027-06-12T20:00Z", ["Portugal"]).includes("santos"));
  assert.deepEqual(ids("2026-10-10T18:00Z"), []);
  const dia = (n) => new Date(n * 86400e3).toISOString().slice(0, 10);
  if (typeof pascoa(2027) === "number" && pascoa(2027) > 1000) assert.equal(dia(pascoa(2027)), "2027-03-28");
});

test("títulos pré-preparados: três desfechos, cada um pelo lado das duas equipas, com o Natal à mistura", () => {
  const j = { h: "Benfica", a: "Famalicão", comp: "Liga Portugal", inicio: NATAL };
  const cs = todos(j);
  assert.deepEqual(cs.map((c) => [c.id, c.nome]), [["casa", "Benfica vence"], ["empate", "Empate"], ["fora", "Famalicão vence"]]);
  assert.deepEqual(cs[0].lados.map((l) => [l.nome, l.papel]), [["Benfica", "vitória"], ["Famalicão", "derrota"]]);
  assert.deepEqual(cs[2].lados.map((l) => [l.nome, l.papel]), [["Famalicão", "vitória"], ["Benfica", "derrota"]]);
  for (const c of cs) assert.ok(c.lados[0].titulos.some((t) => t.nome === "Natal"), c.nome);
  // a 26 de dezembro a consoada já passou
  const dia26 = tudo(todos({ ...j, inicio: Date.parse("2026-12-26T18:00Z") })).map((t) => t.t);
  assert.ok(!dia26.some((t) => /ceia|a consoada a sorrir|antes da hora|[Cc]onsoada (a|com) /.test(t)), dia26.join(" | "));
  assert.ok(dia26.includes("Ressaca de Natal: Famalicão tropeça no Estádio da Luz"));
  // na lista curta aparecem sempre títulos da época, e «outras ideias» troca-os
  const curta = (volta) => cenariosDoJogo(fichaDoJogo(j), j, {}, { volta });
  assert.equal(curta(0)[0].lados[0].titulos.filter((t) => t.tag === "epoca").length >= 2, true);
  assert.deepEqual(curta(0), curta(0));
  assert.notDeepEqual(curta(1), curta(0));
});

test("títulos pré-preparados: a forma, a classificação, as surpresas e as notícias mudam os títulos", () => {
  const j = { h: "Benfica", a: "Famalicão", comp: "Liga Portugal", inicio: NATAL };
  const ctx = {
    forma: { casa: V("VVVED"), fora: V("DDEDD") }, equipas: 18,
    tabela: { casa: { pos: 1, pts: 38, j: 14 }, fora: { pos: 16, pts: 10, j: 14 } },
    noticias: { casa: [], fora: [{ t: "Famalicão despede treinador" }] },
  };
  const cs = todos(j, ctx);
  assert.ok(lista(cs, "casa", "casa").includes("Benfica não para: quarta vitória seguida"));
  assert.ok(lista(cs, "casa", "fora").includes("Famalicão continua em queda livre: terceira derrota seguida"));
  assert.ok(lista(cs, "fora", "fora").includes("Famalicão derruba o líder Benfica"));
  assert.ok(lista(cs, "fora", "fora").some((t) => /^Tomba-gigantes/.test(t)));
  assert.ok(lista(cs, "fora", "casa").includes("Acabou-se a série: Benfica cai depois de três vitórias seguidas"));
  assert.ok(lista(cs, "empate", "casa").includes("Líder a meio gás: Benfica empata com o Famalicão"));
  const n = tudo(cs).find((t) => t.tag === "noticias");
  assert.equal(n.porque, "Famalicão despede treinador");
  // sem dados, nada disto se inventa
  assert.ok(!tudo(todos(j)).some((t) => ["forma", "tabela", "noticias"].includes(t.tag)));
  // ultrapassagem só quando os pontos chegam
  const perto = todos({ h: "Sporting", a: "Benfica", comp: "Liga Portugal" }, { tabela: { casa: { pos: 3, pts: 35, j: 15 }, fora: { pos: 1, pts: 37, j: 15 } }, equipas: 18 });
  assert.ok(lista(perto, "casa", "casa").includes("Sporting ultrapassa o Benfica na tabela"));
  assert.ok(!tudo(cs).some((t) => /ultrapassa/.test(t.t)));
});

test("títulos pré-preparados: nas taças não há contas de pontos e nas modalidades sem empate não há empate", () => {
  assert.equal(tipoDaProva("Taça de Portugal"), "taca");
  assert.equal(tipoDaProva("Liga Portugal"), "liga");
  assert.equal(tipoDaProva("Liga dos Campeões", Date.parse("2026-11-04T20:00Z")), "liga");
  assert.equal(tipoDaProva("Liga dos Campeões", Date.parse("2027-04-06T20:00Z")), "taca");
  assert.equal(tipoDaProva("Jogo Particular"), "particular");
  const taca = todos({ h: "SC Braga", a: "Sporting", comp: "Taça de Portugal", inicio: NATAL });
  assert.ok(!tudo(taca).some((t) => /pontos|ponto /.test(t.t) && t.tag !== "epoca"), tudo(taca).map((t) => t.t).join(" | "));
  const nba = todos({ h: "Lakers", a: "Celtics", comp: "NBA", mod: "basquetebol", inicio: NATAL });
  assert.deepEqual(nba.map((c) => c.nome), ["Lakers vencem", "Celtics vencem"]);
});

test("títulos pré-preparados: todos cumprem as regras (tamanho, sem ponto final, sem resultado) em todas as épocas do ano", () => {
  const pares = [["Benfica", "Sporting", "Liga Portugal"], ["Vitória SC", "Moreirense", "Liga Portugal"], ["Juventus", "Milan", "Serie A"], ["Lusitano FCV", "Cinfães", "AF Viseu"], ["Portugal", "Espanha", "Liga das Nações"], ["Lakers", "Celtics", "NBA", "basquetebol"]];
  const ctx = { forma: { casa: V("VVVVE"), fora: V("DDDED") }, equipas: 18, tabela: { casa: { pos: 2, pts: 30, j: 14 }, fora: { pos: 17, pts: 9, j: 14 } },
    noticias: { casa: [{ t: "Novo treinador apresentado" }, { t: "Avançado sofre lesão grave" }], fora: [{ t: "Adeptos contestam direção" }, { t: "Clube faz 90 anos" }, { t: "Reforço assina contrato" }] } };
  const inv = { ...ctx, forma: { casa: ctx.forma.fora, fora: ctx.forma.casa }, tabela: { casa: ctx.tabela.fora, fora: ctx.tabela.casa } };
  for (let dia = 0; dia < 366; dia += 3) {
    const inicio = Date.parse("2026-07-01T19:00Z") + dia * 86400e3;
    for (const [h, a, comp, mod] of pares) for (const c of [ctx, inv]) {
      const cs = todos({ h, a, comp, mod, inicio }, c);
      for (const t of tudo(cs)) {
        assert.ok(t.t.length <= MAX_TITULO && !/undefined|null|\[object|\s{2}|\s$|\s[,:]|\.$/.test(t.t), t.t);
        assert.ok(!/\d+\s?[-–]\s?\d+/.test(t.t), t.t);
        assert.ok(!/ (de o|a o|em o|por o|de os|em a|a a) /.test(t.t), t.t);
        assert.ok(/^[A-ZÀ-Ý0-9«]/.test(t.t), t.t);
      }
      for (const x of cs) for (const l of x.lados) assert.ok(l.titulos.length, `${h} ${a} ${x.id} ${l.id}`);
    }
  }
});

test("títulos pré-preparados: as séries, o favorito e as pistas das notícias", () => {
  assert.deepEqual(seriesDe(V("VVEDV")), { n: 5, vitorias: 2, semPerder: 3, derrotas: 0, semGanhar: 0 });
  const f = (h, a) => fichaDoJogo({ h, a, comp: "Liga Portugal" });
  assert.equal(favorito(f("Benfica", "Famalicão")), "casa");
  assert.equal(favorito(f("Benfica", "Sporting")), null);
  assert.equal(favorito(f("SC Braga", "Benfica")), null);
  assert.equal(favorito(f("Moreirense", "Estoril"), { casa: { pos: 15, pts: 10, j: 14 }, fora: { pos: 4, pts: 28, j: 14 } }, 18), "fora");
  assert.deepEqual(pistasDasNoticias([{ t: "Clube apresenta novo treinador" }, { t: "Bilhetes à venda" }]).map((p) => p.id), ["treinador"]);
  assert.equal(leitura(null), null);
});

test("depois do jogo: títulos da época do ano para o resultado que houve", () => {
  const j = { h: "Benfica", a: "Famalicão", comp: "Liga Portugal", inicio: NATAL, hs: 0, as: 1, ft: true };
  const l = titulosDaEpoca(fichaDoJogo(j), j, { quantos: 99 });
  assert.ok(l.length > 3 && l.every((t) => t.tag === "epoca"));
  assert.ok(!l.some((t) => /Benfica vence/.test(t.t)));
  assert.deepEqual(titulosDaEpoca(fichaDoJogo(j), { ...j, vivo: true }), []);
  assert.deepEqual(titulosDaEpoca(fichaDoJogo(j), { ...j, inicio: Date.parse("2026-10-10T18:00Z") }), []);
});

/* ───── servidor ───── */
test("títulos da IA: limpos, e fora os que dão o resultado, o minuto ou passam do tamanho", () => {
  assert.equal(limparTitulo('"Pai Natal veste de encarnado."'), "Pai Natal veste de encarnado");
  assert.equal(limparTitulo("Consoada a meias na Luz"), "Consoada a meias na Luz");
  assert.equal(limparTitulo("Benfica vence por 2-1 no Natal"), null);
  assert.equal(limparTitulo("Benfica resolve aos 90 minutos"), null);
  assert.equal(limparTitulo("Benfica vence hoje na Luz"), null);
  assert.equal(limparTitulo("x".repeat(95)), null);
  const c = lerCenarios({ casa_vence: { vencedor: [{ t: "Natal em tons de encarnado", porque: "Natal" }, { t: "Natal em tons de encarnado" }], vencido: ["Famalicão sem prendas no sapatinho"] }, empate: [{ t: "Prendas repartidas na Luz" }], fora_vence: null });
  assert.deepEqual(c.casa.casa, [{ t: "Natal em tons de encarnado", tag: "ia", nome: "Natal" }]);
  assert.equal(c.casa.fora.length, 1);
  assert.equal(c.empate.geral.length, 1);
  assert.deepEqual(c.fora, { fora: [], casa: [] });
  assert.equal(lerCenarios({ empate: ["Prendas repartidas na Luz"] }, { semEmpate: true }).empate.geral.length, 0);
});

test("títulos da IA: fora os que inventam o que se passou no jogo, e um só por lista sobre o mesmo tema", () => {
  for (const t of ["Braga vence, Académico fica a zero no Natal", "Braga e Académico empataram num golo de Natal", "Braga sem vitória, Académico levanta a taça", "Benfica goleia o Famalicão na Luz", "Reviravolta de Natal: Porto vence Braga", "Porto campeão do Natal no Dragão"]) assert.equal(limparTitulo(t), null, t);
  for (const t of ["Académico surpreende e leva o Natal de Braga", "Serviços mínimos: Braga vence Académico", "Braga vence e tira o Académico da zona de conforto"]) assert.equal(limparTitulo(t), t);
  const c = lerCenarios({ casa_vence: { vencedor: ["Braga conquista o Natal na Pedreira", "Guerreiros do Minho vencem num Natal de esperança", "Pedreira fechada: Braga vence Académico"], vencido: ["Académico passa o Natal em branco"] } }, { temas: ["Natal", "greve"] });
  assert.deepEqual(c.casa.casa.map((x) => x.t), ["Braga conquista o Natal na Pedreira", "Pedreira fechada: Braga vence Académico"]);
  assert.equal(c.casa.fora.length, 1); // noutra lista, o tema pode voltar
  // tem de dizer de quem fala: o nome, uma alcunha (mesmo só uma palavra dela) ou a cidade
  const n = lerCenarios({ empate: ["A equipa de fora bateu o frio, mas não a vitória", "Guerreiros sem prenda na Pedreira", "Viseu festeja um ponto no Minho", "Sporting de fora da conversa"] }, { nomes: ["Braga", "Sporting de Braga", "Guerreiros do Minho", "Académico", "Viseu"] });
  assert.deepEqual(n.empate.geral.map((x) => x.t), ["Guerreiros sem prenda na Pedreira", "Viseu festeja um ponto no Minho"]);
});

const agora = Date.now();
const noticia = (t, o = {}) => ({ id: t, src: "record", imp: 3, ts: agora - 3600e3, t: { pt: t }, ...o });
test("notícias tidas em conta: as das equipas, recentes, sem confundir nomes que também são palavras", () => {
  const itens = [noticia("Benfica prepara receção ao Famalicão"), noticia("Seleção nacional divulga convocatória"), noticia("Lesão afasta avançado do ==Benfica==", { imp: 5 }),
    noticia("Benfica de há uma semana em destaque", { ts: agora - 9 * 86400e3 }), noticia("Golo do Benfica no jogo", { score: { h: "Benfica" } })];
  assert.deepEqual(noticiasDe(itens, ["Benfica"]).map((n) => n.t), ["Lesão afasta avançado do Benfica", "Benfica prepara receção ao Famalicão"]);
  assert.deepEqual(noticiasDe(itens, ["Nacional"]), []);
  assert.equal(noticiasDe([noticia("Madeirenses apresentam reforço", { equipas: [{ nome: "Nacional" }] })], ["Nacional"]).length, 1);
});

test("cenários no servidor: dados e notícias sem IA; com IA, uma vez por jogo; e o erro em português", async () => {
  let idas = 0, falha = false, pedido = "";
  const ia = async (p) => { idas++; pedido = p.pedido; if (falha) throw Object.assign(new Error("429"), { codigo: "quota" }); return { motor: "Groq", json: { casa_vence: { vencedor: ["Prenda de Natal antecipada na Luz"] } } }; };
  const c = createCenarios({ ia, itens: () => [noticia("Famalicão despede treinador"), noticia("Mundo do futebol chora lenda do desporto", { imp: 5 })], tabela: async () => [],
    dadosDoJogo: () => ({ pt: { equipas: 18, linhas: { casa: { pos: 1, pts: 38, j: 14, forma: ["V", "V"] }, fora: { pos: 16, pts: 10, j: 14, forma: ["D"] } } } }) });
  const q = { h: "Benfica", a: "Famalicão", comp: "Liga Portugal", inicio: String(agora + 86400e3) };
  const semIA = await c(q);
  assert.equal(idas, 0);
  assert.equal(semIA.contexto.tabela.casa.pos, 1);
  assert.equal(semIA.noticias.fora[0].t, "Famalicão despede treinador");
  assert.equal(semIA.noticias.gerais.length, 1);
  assert.equal(c.guardado(q), false);
  const [a, b] = await Promise.all([c({ ...q, ia: true }), c({ ...q, ia: true })]);
  assert.equal(idas, 1);
  assert.equal(a.ia.cenarios.casa.casa[0].t, "Prenda de Natal antecipada na Luz");
  assert.deepEqual(a.ia, b.ia);
  assert.equal(c.guardado(q), true);
  assert.match(pedido, /Famalicão despede treinador/);
  assert.match(pedido, /primeiro lugar, 38 pontos/);
  falha = true;
  const erro = await c({ ...q, ia: true, volta: 1 });
  assert.equal(erro.ia, null);
  assert.match(erro.iaErro, /limite de hoje/);
  await assert.rejects(c({ h: "Benfica" }), (e) => e.status === 400);
  const ficha = fichaDoJogo({ h: "Lakers", a: "Celtics", comp: "NBA", mod: "basquetebol" });
  assert.match(pedidoDosCenarios({ h: "Lakers", a: "Celtics", comp: "NBA", mod: "basquetebol", inicio: NATAL }, ficha, {}, {}), /Natal[\s\S]*não há empates/);
});

test("cenários no servidor: jogo escolhido à mão usa a classificação da liga na ESPN", async () => {
  const linha = (pos, equipa, pts) => ({ pos, equipa, pts, j: 15 });
  let pedida = null;
  const c = createCenarios({ ligas: [{ nome: "Liga Portugal", espn: "soccer/por.1", bandeira: "pt" }], tabela: async (l) => { pedida = l.slug; return [{ linhas: [linha(1, "FC Porto", 40), linha(2, "Benfica", 38), linha(3, "Famalicão", 20)] }]; } });
  const r = await c({ h: "Benfica", a: "Famalicão" });
  assert.equal(pedida, "por.1");
  assert.deepEqual(r.contexto.tabela, { casa: { pos: 2, pts: 38, j: 15 }, fora: { pos: 3, pts: 20, j: 15 } });
  assert.equal(r.contexto.equipas, 3);
});

test("agenda: jogos por realizar da ESPN, de Portugal e das transmissões, sem repetidos", async () => {
  const t0 = Date.parse("2026-12-22T12:00Z"), h = 3600e3;
  const LP = { nome: "Liga Portugal", espn: "soccer/por.1", bandeira: "pt" };
  const ag = createAgenda({
    ligas: [LP],
    portugal: () => [{ id: "ag:pt1", h: "Sport Lisboa e Benfica", a: "FC Famalicão", comp: "Liga", mod: "futebol", pais: "pt", inicio: t0 + 5 * h }, { id: "ag:pt2", h: "Cinfães", a: "Lusitano FCV", comp: "Honra (AF Viseu)", mod: "futebol", pais: "pt", inicio: t0 + 30 * h }],
    zapping: () => [{ casa: "Benfica", fora: "Famalicão", inicio: t0 + 5 * h }, { casa: "Sporting", fora: "FC Porto", qualificador: "Andebol", inicio: t0 + 8 * h }, { casa: "Sporting", fora: "FC Porto", qualificador: "Sub-19", inicio: t0 + 9 * h }],
  });
  const m = (o) => ({ id: "700", state: "pre", start: t0 + 5 * h, home: "Benfica", away: "Famalicão", ...o });
  ag.ver(m(), LP, t0);
  ag.ver(m({ id: "701", home: "X", away: "Y" }), { nome: "Outra", extra: true }, t0);
  const l = ag.lista(t0);
  assert.deepEqual(l.map((j) => [j.h, j.a, j.mod]), [["Benfica", "Famalicão", "futebol"], ["Sporting", "FC Porto", "andebol"], ["Cinfães", "Lusitano FCV", "futebol"]]);
  assert.deepEqual(ag.achar({ h: "Benfica", a: "Famalicão" }, t0).espn, { slug: "soccer/por.1", id: "700" });
  // começou: sai da lista
  ag.ver(m({ state: "in" }), LP, t0 + 5 * h);
  assert.ok(!ag.lista(t0 + 5.1 * h).some((j) => j.id === "ag:700"));
});

test("agenda: a semana da ESPN pede-se dia a dia, só os dias com jogos (os intervalos de datas são recusados)", async () => {
  const t0 = Date.parse("2026-12-22T12:00Z");
  const ev = (id, date, h, a) => ({ id, date, status: { type: { state: "pre", completed: false } }, competitions: [{ competitors: [{ homeAway: "home", team: { displayName: h } }, { homeAway: "away", team: { displayName: a } }] }] });
  const pedidos = [];
  const ag = createAgenda({
    ligas: [{ nome: "Liga Portugal", espn: "soccer/por.1", bandeira: "pt" }],
    buscar: async (url) => {
      pedidos.push(url.split("scoreboard")[1]);
      if (/dates=\d+-\d+/.test(url)) throw new Error("a ESPN respondeu 400");
      if (/dates=20261227/.test(url)) return { events: [ev("9", "2026-12-27T20:30Z", "Benfica", "Famalicão")] };
      return { leagues: [{ calendar: ["2026-12-20T08:00Z", "2026-12-27T08:00Z", "2027-01-10T08:00Z"] }], events: [ev("8", "2026-12-22T20:45Z", "Sporting", "Estoril")] };
    },
  });
  await ag.lerSemana(t0);
  assert.deepEqual(pedidos, ["", "?dates=20261227"]);
  assert.deepEqual(ag.lista(t0).map((j) => j.h), ["Sporting", "Benfica"]);
  assert.deepEqual(ag.estado().falhadas, {});
  // as taças trazem as fases, com o primeiro e o último dia
  const taca = { leagues: [{ calendar: [{ entries: [{ startDate: "2026-12-23T08:00Z", endDate: "2026-12-24T07:59Z" }, { startDate: "2027-02-01T08:00Z", endDate: "2027-02-09T08:00Z" }] }] }] };
  assert.deepEqual(diasComJogos(taca, "20261222", "20261229"), ["20261223", "20261224"]);
  assert.deepEqual(diasComJogos({}, "20261222", "20261229"), []);
});

test("títulos da IA: uma citação antes do jogo é inventada e não entra", () => {
  assert.equal(limparTitulo("Furacões rugem: «O gelo é o nosso palco»"), null);
  assert.equal(limparTitulo("Benfica veste o fato de «Pai Natal»"), null);
  assert.equal(limparTitulo("Prenda no sapatinho: Benfica vence Famalicão"), "Prenda no sapatinho: Benfica vence Famalicão");
});
