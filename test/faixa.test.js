// A faixa do topo: os jogos por começar hoje e amanhã, com o canal, a competição e os emblemas
import test from "node:test";
import assert from "node:assert/strict";
import { createFaixa, doisDias, provaCurta, rotuloDaMarca, TELEVISAO } from "../server/faixa.js";
import { modDaMarca, parseLinha, notaEquipa, palavras } from "../server/sources/zapping.js";

const T0 = Date.parse("2026-12-26T00:40Z");
const em = (s) => Date.parse(`2026-12-${s}Z`);
const espn = (id, h, a, comp, s, mod = "futebol") => ({ id: `ag:${id}`, h, a, comp, mod, pais: "gb-eng", inicio: em(s), lh: `https://a.espncdn.com/i/teamlogos/soccer/500/${id}1.png`, la: `https://a.espncdn.com/i/teamlogos/soccer/500/${id}2.png` });
const tv = (casa, fora, s, canal, qualificador = null) => ({ casa, fora, inicio: em(s), canal, nome: canal, logo: null, cor: null, qualificador });
const pt = (id, h, a, comp, s, x = {}) => ({ id: `ag:${id}`, h, a, comp, compNome: comp, mod: "futebol", pais: "pt", inicio: em(s), lh: null, la: null, ...x });
const evento = (id, liga, h, a, data, state = "pre") => ({ id, liga, date: data, status: { type: { state } }, competitions: [{ competitors: [{ homeAway: "home", team: { displayName: h, logo: `https://a.espncdn.com/i/teamlogos/soccer/500/${id}1.png` } }, { homeAway: "away", team: { displayName: a, logo: `https://a.espncdn.com/i/teamlogos/soccer/500/${id}2.png` } }] }] });
// a ESPN a fingir: sem data, só o calendário da liga; com data, os jogos desse dia
const espnDe = (eventos, pedidos = []) => async (u) => {
  pedidos.push(u.replace(/^.*\/soccer\//, ""));
  const [, liga, dia] = u.match(/\/soccer\/([^/]+)\/scoreboard(?:\?dates=(\d{8}))?$/), l = eventos.filter((e) => e.liga === liga);
  return dia ? { events: l.filter((e) => e.date.slice(0, 10).replace(/-/g, "") === dia) } : { leagues: [{ calendar: l.map((e) => e.date) }], events: [] };
};
const faixaCom = (o) => createFaixa({ agenda: { daEspn: () => o.espn || [] }, zapping: () => o.tv || [], portugal: () => o.pt || [], diretos: () => o.yt || [], emblemas: o.emblemas, logoPt: o.logoPt, buscar: espnDe(o.outras || []) });
const ver = (r) => r.jogos.map((j) => `${j.h} - ${j.a} | ${j.comp} | ${j.tv?.canal || "—"}`);

test("faixa: junta o canal a cada jogo, mesmo com os nomes escritos de outra maneira", async () => {
  const f = faixaCom({
    espn: [espn(1, "Timberwolves", "Thunder", "NBA", "26T01:00", "basquetebol"), espn(2, "Hornets", "Hawks", "NBA", "26T20:30", "basquetebol"), espn(3, "Spurs", "Bournemouth", "Premier League", "26T15:00"),
      espn(4, "C Palace", "Arsenal", "Premier League", "27T19:00"), espn(5, "Panthers", "Lightning", "NHL", "26T23:00", "hoquei_gelo"), espn(6, "Santa Clara", "Estrela", "Liga Portugal", "27T15:30"), espn(9, "Man Utd", "Everton", "Premier League", "26T17:00")],
    pt: [pt("a", "AVS", "Porto B", "Liga Portugal 2", "27T14:00"), pt("b", "Bagunte", "Árvore", "Campeonato da AFA de Vila do Conde", "27T15:00"), pt("c", "Santa Clara", "Est. Amadora", "Liga Portugal", "27T15:30")],
    tv: [tv("Minnesota Timberwolves", "Oklahoma City Thunder", "26T01:00", "SportTV 1", "Basket"), tv("Tottenham", "Bournemouth", "26T15:00", "DAZN 1"), tv("Crystal Palace", "Arsenal", "27T19:00", "DAZN 1"),
      tv("Florida Panthers", "Tampa Bay Lightning", "26T23:00", "SportTV 2", "Hóquei no Gelo  Seniores"), tv("Santa Clara", "Est. Amadora", "27T15:30", "SportTV 1"), tv("AFS", "FC Porto", "27T14:00", "SportTV +")],
  });
  assert.deepEqual(ver(f.jogos(T0)), [
    "Timberwolves - Thunder | NBA | SportTV 1", "Spurs - Bournemouth | Premier League | DAZN 1", "Man Utd - Everton | Premier League | —", "Panthers - Lightning | NHL | SportTV 2",
    "AVS - Porto B | Liga Portugal 2 | SportTV +", "Santa Clara - Estrela | Liga Portugal | SportTV 1", "C Palace - Arsenal | Premier League | DAZN 1",
  ]); // (sem canal, a NBA e os campeonatos amadores ficam de fora; a Premier League entra)
  assert.equal(f.jogos(T0).jogos[4].liga, "liga-2");
  assert.deepEqual(f.jogos(T0).jogos.map((j) => j.dia), ["2026-12-26", "2026-12-26", "2026-12-26", "2026-12-26", "2026-12-27", "2026-12-27", "2026-12-27"]);
});

test("faixa: os jogos da televisão das outras ligas levam a competição e os emblemas das outras ligas da ESPN", async () => {
  const f = faixaCom({
    outras: [evento("70", "eng.2", "Sheffield Utd", "Middlesbrough", "2026-12-26T12:30Z"), evento("71", "eng.2", "QPR", "Bristol City", "2026-12-26T15:00Z"), evento("72", "sco.1", "Kilmarnock", "Rangers", "2026-12-26T17:45Z"), evento("73", "eng.2", "Leeds", "Já Começou", "2026-12-26T00:00Z", "in")],
    tv: [tv("Sheffield United", "Middlesbrough", "26T12:30", "SportTV 1"), tv("Kilmarnock", "Rangers", "26T17:45", "SportTV 1"), tv("Benfica", "CS São João", "26T19:00", "Canal11", "Futsal  Jun.A S19")],
  });
  assert.deepEqual(await f.lerLigas(T0), []);
  const r = f.jogos(T0);
  assert.deepEqual(ver(r), ["Sheffield Utd - Middlesbrough | Championship | SportTV 1", "Kilmarnock - Rangers | Liga escocesa | SportTV 1", "Benfica - CS São João | Futsal · Sub-19 | Canal11"]);
  assert.deepEqual([r.jogos[0].pais, r.jogos[1].pais, r.jogos[0].lh], ["gb-eng", "gb-sct", ["https://a.espncdn.com/i/teamlogos/soccer/500/701.png"]]);
  assert.equal(f.estado().jogos, 3);
});

test("faixa: um jogo que começa sai, depois de amanhã não entra, e não se confundem jogos diferentes", () => {
  const f = faixaCom({
    espn: [espn(1, "Aston Villa", "Leeds", "Premier League", "26T12:30"), espn(2, "Chelsea", "Fulham", "Premier League", "27T23:30"), espn(3, "Leeds", "Hull", "Premier League", "28T00:30"), espn(4, "Benfica", "Sporting", "Liga Portugal", "26T18:00")],
    tv: [tv("Benfica", "Sporting", "26T16:00", "BTV", "Feminino"), tv("Benfica", "Sporting", "26T17:00", "BTV", "Jun.A S19"), tv("Benfica B", "Sporting B", "26T16:00", "SportTV +"), tv("Benfica", "Sporting", "26T18:00", "SportTV 1")],
  });
  assert.deepEqual(ver(f.jogos(T0)), ["Aston Villa - Leeds | Premier League | —", "Benfica - Sporting | Futebol · feminino | BTV", "Benfica B - Sporting B | Futebol | SportTV +", "Benfica - Sporting | Futebol · Sub-19 | BTV", "Benfica - Sporting | Liga Portugal | SportTV 1", "Chelsea - Fulham | Premier League | —"]);
  assert.ok(!ver(f.jogos(em("26T12:31"))).some((x) => /Villa/.test(x)));
  assert.deepEqual(doisDias(em("26T23:30")), ["2026-12-26", "2026-12-27"]);
  assert.deepEqual(doisDias(Date.parse("2027-03-27T23:30Z")), ["2027-03-27", "2027-03-28"]); // muda a hora
  assert.deepEqual(doisDias(Date.parse("2026-07-10T23:30Z")), ["2026-07-11", "2026-07-12"]); // no verão já é meia-noite e meia em Lisboa
});

test("faixa: o emblema é o do próprio clube, e fora do futebol só o dos clubes portugueses", () => {
  const D = { Benfica: { nome: "Benfica", logo: "slb", pais: "pt" }, "Benfica de Castelo Branco": { nome: "Benfica", logo: "slb", pais: "pt" }, Magdeburg: { nome: "Magdeburg", logo: "fcm", pais: "de" }, Porto: { nome: "Porto", logo: "fcp", pais: "pt" } };
  const f = faixaCom({ emblemas: { find: (n) => D[n] || null }, logoPt: (n) => (/Castelo/.test(n) ? "/api/distritais/logo?nome=bcb" : null), tv: [tv("Benfica", "Magdeburg", "26T18:00", "BTV", "Andebol"), tv("Benfica de Castelo Branco", "Porto B", "26T19:00", "Canal11")] });
  assert.deepEqual(f.jogos(T0).jogos.map((j) => [j.lh, j.la]), [[["slb"], []], [["/api/distritais/logo?nome=bcb"], ["fcp"]]]);
});

test("faixa das distritais: só as da associação e da competição escolhidas, com o canal da televisão ou do YouTube", () => {
  const d = (id, h, a, org, compId, s, x) => pt(id, h, a, `Elite (${org})`, s, { distrital: true, org, compId, ...x });
  const muitos = Array.from({ length: 150 }, (_, i) => d(`m${i}`, `Casa ${i}`, `Fora ${i}`, "af-lisboa", "c9", "27T15:00"));
  const f = faixaCom({
    pt: [d("1", "Gondomar SC", "SC Arcozelo", "af-porto", "c1", "26T15:30"), d("2", "SC Coimbrões", "SC Rio Tinto", "af-porto", "c2", "26T15:30"), d("3", "Cinfães", "Lusitano FCV", "af-viseu", "c3", "26T15:00", { semHora: true }), d("4", "Passou", "Ontem", "af-porto", "c1", "26T00:10"), pt("5", "Chaves", "Torreense", "Liga Portugal 2", "26T11:00"), ...muitos],
    tv: [tv("Gondomar SC", "SC Arcozelo", "26T15:30", "Online")],
    yt: [{ titulo: "🔴 DIRETO | Coimbrões x Rio Tinto - Divisão de Elite", inicio: em("26T15:20"), canal: "AF Porto TV", url: "https://www.youtube.com/watch?v=abc" }],
  });
  const r = f.distritais({ org: "af-porto" }, T0);
  assert.deepEqual(ver(r), ["Gondomar SC - SC Arcozelo | Elite (af-porto) | Online", "SC Coimbrões - SC Rio Tinto | Elite (af-porto) | AF Porto TV"]);
  assert.equal(r.jogos[1].tv.url, "https://www.youtube.com/watch?v=abc");
  assert.deepEqual(ver(f.distritais({ org: "af-porto", comp: "c2" }, T0)).length, 1);
  const todas = f.distritais({}, T0);
  assert.equal(todas.jogos.filter((j) => j.dia === "2026-12-27").length, 120);
  assert.deepEqual(todas.mais, { "2026-12-27": 30 });
  assert.equal(todas.jogos.find((j) => j.h === "Cinfães").semHora, true);
  // no topo do site, das distritais só entra a que dá na televisão
  assert.deepEqual(ver(f.jogos(T0)), ["Chaves - Torreense | Liga Portugal 2 | —", "Gondomar SC - SC Arcozelo | Elite (af-porto) | Online"]);
});

test("grelha de televisão: a modalidade de cada marca e as equipas com o nome curto", () => {
  assert.deepEqual([null, "Basket", "Hóquei no Gelo  Seniores", "Hóquei", "Fut. Americano", "Futsal  Jun.A S19", "Feminino", "Rugby"].map(modDaMarca), ["futebol", "basquetebol", "hoquei_gelo", "hoquei_patins", "futebol_americano", "futsal", null, null]);
  assert.deepEqual(["Fut. Americano", "Rugby", null, "Feminino", "Hóquei"].map(rotuloDaMarca), ["Futebol americano", "Rugby", "Futebol", "Futebol · feminino", "Hóquei em patins"]);
  assert.deepEqual(["A.F. Viana do Castelo 1ª Divisão (AF Viana do Castelo)", "A.F. Viseu Divisão de Honra - Hortirelva (AF Viseu)", "1.ª Divisão (AF Beja)", "AF Porto (AF Porto)", "Premier League", null].map(provaCurta),
    ["1ª Divisão · AF Viana do Castelo", "Divisão de Honra - Hortirelva · AF Viseu", "1.ª Divisão · AF Beja", "AF Porto · AF Porto", "Premier League", null]);
  const n = (a, b) => notaEquipa(palavras(a), palavras(b));
  assert.ok(n("Thunder", "Oklahoma City Thunder") >= 0.9 && n("Real Madrid", "Real Sociedad") <= 0.5 && n("", "Benfica") === 0);
  assert.equal(parseLinha("Santa Clara x Est. Amadora - 27/12 15:30 - SportTV 1", T0).inicio, em("27T15:30"));
});

test("faixa: se uma liga da ESPN falhar, as outras ficam, e volta a pedir-se só essa", async () => {
  const pedidos = [], espn = espnDe([evento("70", "eng.2", "Sheffield Utd", "Middlesbrough", "2026-12-26T12:30Z"), evento("71", "eng.2", "Leeds", "Hull", "2027-01-02T15:00Z"), evento("72", "sco.1", "Kilmarnock", "Rangers", "2026-12-26T17:45Z")], pedidos);
  let falha = "sco.1";
  const f = createFaixa({ agenda: { daEspn: () => [] }, zapping: () => [tv("Sheffield United", "Middlesbrough", "26T12:30", "SportTV 1"), tv("Kilmarnock", "Rangers", "26T17:45", "SportTV 1")], buscar: async (u) => {
    if (falha && u.includes(`/${falha}/`)) throw new Error("timeout");
    return espn(u);
  } });
  const provas = () => f.jogos(T0).jogos.map((j) => j.comp);
  const falhadas = await f.lerLigas(T0);
  assert.deepEqual([pedidos.length, pedidos.filter((u) => /eng\.2/.test(u))], [TELEVISAO.length, ["eng.2/scoreboard", "eng.2/scoreboard?dates=20261226"]]); // só o dia com jogos
  assert.deepEqual([falhadas.map((l) => l[0]), provas(), f.estado().falhadas], [["sco.1"], ["Championship", "Futebol"], ["sco.1"]]);
  falha = null;
  pedidos.length = 0;
  assert.deepEqual(await f.lerLigas(T0, falhadas), []);
  assert.deepEqual([pedidos, provas(), f.estado().erro], [["sco.1/scoreboard", "sco.1/scoreboard?dates=20261226"], ["Championship", "Liga escocesa"], null]);
  falha = "eng.2"; // uma falha não apaga o que já se sabia
  await f.lerLigas(T0);
  assert.deepEqual(provas(), ["Championship", "Liga escocesa"]);
});
