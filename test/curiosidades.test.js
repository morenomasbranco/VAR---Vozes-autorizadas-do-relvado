import { test } from "node:test";
import assert from "node:assert/strict";
import { contextoEspn, contextoPt, curiosidadesEspn, curiosidadesPt, numero, ordinal, data } from "../server/curiosidades-dados.js";
import { createCuriosidades, mensagemIA } from "../server/curiosidades.js";

// um resumo da ESPN com o essencial (o mesmo formato do site.api.espn.com/…/summary)
const RESUMO = {
  header: { competitions: [{ competitors: [{ homeAway: "home", team: { id: "437", displayName: "FC Porto" } }, { homeAway: "away", team: { id: "1929", displayName: "Benfica" } }] }] },
  headToHeadGames: [{ team: { id: "437" }, events: [
    { id: "1", gameDate: "2026-04-05T19:30Z", homeTeamId: "1929", awayTeamId: "437", homeTeamScore: "1", awayTeamScore: "4", leagueName: "Liga Portugal" },
    { id: "2", gameDate: "2025-11-02T20:00Z", homeTeamId: "437", awayTeamId: "1929", homeTeamScore: "2", awayTeamScore: "2", leagueName: "Liga Portugal" },
    { id: "3", gameDate: "2025-03-01T20:00Z", homeTeamId: "437", awayTeamId: "1929", homeTeamScore: "0", awayTeamScore: "1", leagueName: "Liga Portugal" },
  ] }],
  boxscore: { form: [{ team: { id: "437" }, events: [{ gameResult: "W" }, { gameResult: "W" }, { gameResult: "D" }] }, { team: { id: "1929" }, events: [{ gameResult: "L" }, { gameResult: "W" }] }] },
  standings: { groups: [{ standings: { entries: [
    { team: { id: "437" }, stats: [{ name: "rank", value: 1 }, { name: "points", value: 22 }] },
    { team: { id: "1929" }, stats: [{ name: "rank", value: 3 }, { name: "points", value: 9 }] },
  ] } }] },
  gameInfo: { venue: { fullName: "Estádio do Dragão", address: { city: "Porto" } }, officials: [{ displayName: "João Pinheiro", position: { displayName: "Referee" } }] },
};

test("curiosidades (ESPN): historial, último encontro, maior diferença, forma, classificação, estádio e árbitro", () => {
  const c = curiosidadesEspn(RESUMO, { casa: "FC Porto", fora: "Benfica" }).map((x) => x.texto);
  assert.equal(c[0], "Nos últimos três jogos entre FC Porto e Benfica, FC Porto venceu um, Benfica venceu um e houve um empate.");
  assert.equal(c[1], "Último encontro: Benfica 1–4 FC Porto, a 5 de abril de 2026 (Liga Portugal).");
  // a maior diferença é a do último encontro: não se repete
  assert.ok(!c.some((x) => x.startsWith("A maior diferença")));
  assert.equal(c[2], "Forma nos últimos jogos (do mais recente para o mais antigo): FC Porto V V E; Benfica D V.");
  assert.ok(c.includes("Na classificação: FC Porto é primeiro, com 22 pontos; Benfica é terceiro, com nove pontos."));
  assert.ok(c.includes("Palco do jogo: Estádio do Dragão (Porto)."));
  assert.ok(c.includes("Árbitro: João Pinheiro."));
  assert.deepEqual(curiosidadesEspn({}, { casa: "A", fora: "B" }), []);
});

// o formato que a ESPN dá hoje (visto pela sonda): lastFiveGames, seasonseries e a classificação com a equipa em texto
const d = (dia) => `2026-10-${String(dia).padStart(2, "0")}T18:00Z`;
const RESUMO_ATUAL = {
  header: { id: "777", competitions: [{ competitors: [{ homeAway: "home", team: { id: "21581" } }, { homeAway: "away", team: { id: "2250" } }] }] },
  lastFiveGames: [
    { team: { id: "21581" }, events: [{ gameResult: "L", gameDate: d(20) }, { gameResult: "W", gameDate: d(25) }, { gameResult: "L", gameDate: d(13) }] },
    // fora de ordem de propósito: a forma ordena-se pela data
    { team: { id: "2250" }, events: [{ gameResult: "D", gameDate: d(5) }, { gameResult: "W", gameDate: d(26) }, { gameResult: "W", gameDate: d(19) }, { gameResult: "W", gameDate: d(12) }, { gameResult: "W", gameDate: d(1) }] },
  ],
  seasonseries: [{ events: [
    { id: "555", date: "2026-08-10T18:00Z", statusType: { completed: true }, competitors: [{ homeAway: "home", team: { id: "2250" }, score: "3" }, { homeAway: "away", team: { id: "21581" }, score: "0" }] },
    { id: "777", date: "2026-10-28T20:00Z", statusType: { completed: false }, competitors: [{ homeAway: "home", team: { id: "21581" } }, { homeAway: "away", team: { id: "2250" } }] },
  ] }],
  standings: { groups: [{ standings: { entries: [
    { team: "Sporting CP", id: "2250", stats: [{ name: "rank", value: 2 }, { name: "points", value: 21 }] },
    { team: "Casa Pia", id: "21581", stats: [{ name: "rank", value: 12 }, { name: "points", value: 8 }] },
  ] } }] },
  gameInfo: { venue: { fullName: "Estádio Municipal de Rio Maior", address: { city: "Rio Maior" } } },
};

test("curiosidades (ESPN, formato atual): jogos desta época, forma por data, séries e classificação", () => {
  const c = curiosidadesEspn(RESUMO_ATUAL, { casa: "Casa Pia", fora: "Sporting CP" }).map((x) => x.texto);
  assert.deepEqual(c, [
    "Último encontro: Sporting CP 3–0 Casa Pia, a 10 de agosto de 2026.",
    "Forma nos últimos jogos (do mais recente para o mais antigo): Casa Pia V D D; Sporting CP V V V E V.",
    "Sporting CP vem de três vitórias seguidas.",
    "Na classificação: Casa Pia é 12.º, com oito pontos; Sporting CP é segundo, com 21 pontos.",
    "Palco do jogo: Estádio Municipal de Rio Maior.",
  ]);
});

test("curiosidades (Portugal): classificação, forma, golos e jogos desta época", () => {
  const c = curiosidadesPt({
    comp: "Pró-Nacional", serie: null, jornada: 3, equipas: 16, casa: "SC Ucha", fora: "UD Polvoreira", local: "Campo de Ucha",
    linhas: { casa: { pos: 16, pts: 1, j: 1, gm: 1, gs: 1, forma: ["e"] }, fora: { pos: 1, pts: 3, j: 1, gm: 2, gs: 0, forma: ["v"] } },
    entre: [{ casa: "UD Polvoreira", fora: "SC Ucha", hs: 2, as: 0, inicio: Date.parse("2026-10-14T14:00:00Z") }],
  }).map((x) => x.texto);
  assert.equal(c[0], "Na classificação (Pró-Nacional, 3.ª jornada): SC Ucha é 16.º, com um ponto (último); UD Polvoreira é primeiro, com três pontos (lidera).");
  assert.equal(c[1], "Forma nos últimos jogos (do mais recente para o mais antigo): SC Ucha E; UD Polvoreira V.");
  assert.equal(c[2], "Golos nesta época: SC Ucha marcou um e sofreu um num jogo; UD Polvoreira marcou dois e não sofreu golos num jogo.");
  assert.equal(c[3], "Já se defrontaram esta época: UD Polvoreira 2–0 SC Ucha (14 de outubro de 2026).");
  assert.equal(c[4], "Palco do jogo: Campo de Ucha.");
  assert.deepEqual(curiosidadesPt(null), []);
});

test("curiosidades: números e datas como o zerozero os escreve", () => {
  assert.equal(numero(3), "três");
  assert.equal(numero(2, true), "duas");
  assert.equal(numero(14), "14");
  assert.equal(ordinal(9), "nono");
  assert.equal(ordinal(10), "10.º");
  assert.equal(data(Date.parse("2026-10-04T15:00:00Z")), "4 de outubro de 2026");
});

test("curiosidades: os dados vêm logo e a pesquisa na web só a pedido; sem quota, a explicação em português", async () => {
  let pedidosEspn = 0;
  const c = createCuriosidades({ dadosDoJogo: () => ({ espn: { slug: "soccer/por.1", id: "999" } }), espn: async () => { pedidosEspn++; return RESUMO; } });
  const r = await c({ h: "FC Porto", a: "Benfica" });
  assert.ok(r.dados.length >= 5);
  assert.equal(r.web, null);
  await c({ h: "FC Porto", a: "Benfica" });
  assert.equal(pedidosEspn, 1, "os dados ficam guardados uns minutos");
  // pesquisa na web sem nenhuma chave de IA: a explicação, sem o erro técnico
  const antes = { g: process.env.GROQ_API_KEY, ge: process.env.GEMINI_API_KEY, cl: process.env.ANTHROPIC_API_KEY };
  try {
    delete process.env.GROQ_API_KEY; delete process.env.GEMINI_API_KEY; delete process.env.ANTHROPIC_API_KEY;
    const w = await c({ h: "FC Porto", a: "Benfica", naWeb: true });
    assert.ok(w.dados.length >= 5);
    assert.equal(w.web, null);
    assert.match(w.webErro, /não está configurada/);
  } finally {
    for (const [k, v] of [["GROQ_API_KEY", antes.g], ["GEMINI_API_KEY", antes.ge], ["ANTHROPIC_API_KEY", antes.cl]]) { if (v == null) delete process.env[k]; else process.env[k] = v; }
  }
  assert.match(mensagemIA(Object.assign(new Error("x"), { codigo: "quota" })), /limite gratuito de hoje/);
  assert.match(mensagemIA(new Error("Groq (openai/gpt-oss-20b) respondeu 429: Rate limit reached")), /limite gratuito de hoje/);
  assert.match(mensagemIA(new Error("fetch failed")), /não respondeu agora/);
});

test("títulos pré-preparados: a forma e a classificação das duas equipas, da ESPN e de Portugal", () => {
  const c = contextoEspn(RESUMO);
  assert.deepEqual(c.forma, { casa: ["V", "V", "E"], fora: ["D", "V"] });
  assert.deepEqual(c.tabela, { casa: { pos: 1, pts: 22, j: null }, fora: { pos: 3, pts: 9, j: null } });
  assert.equal(c.equipas, 2);
  // as formas vêm do jogo mais recente para o mais antigo, mesmo que a ESPN as dê por outra ordem
  assert.deepEqual(contextoEspn(RESUMO_ATUAL).forma.casa.slice(0, 3), ["V", "D", "D"]);
  // com grupos separados, as posições não se comparam
  const dois = { ...RESUMO, standings: { groups: RESUMO.standings.groups[0].standings.entries.map((e) => ({ standings: { entries: [e] } })) } };
  assert.equal(contextoEspn(dois).tabela, null);
  assert.deepEqual(contextoEspn({}), { forma: { casa: [], fora: [] }, tabela: null, equipas: null });
  const pt = contextoPt({ equipas: 16, linhas: { casa: { pos: 2, pts: 20, j: 9, forma: ["V", "E"] }, fora: { pos: 12, pts: 8, j: 9, forma: ["D"] } } });
  assert.deepEqual(pt, { forma: { casa: ["V", "E"], fora: ["D"] }, tabela: { casa: { pos: 2, pts: 20, j: 9 }, fora: { pos: 12, pts: 8, j: 9 } }, equipas: 16 });
  assert.deepEqual(contextoPt(null), { forma: { casa: [], fora: [] }, tabela: null, equipas: null });
});
