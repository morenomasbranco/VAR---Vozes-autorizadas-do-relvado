// Os vídeos do mesmo jogo num só cartão, com os títulos que a Sport TV e o Streamain publicam mesmo
import { test } from "node:test";
import assert from "node:assert/strict";
import { extrair } from "../server/videos.js";
import { lerPagina, entregar } from "../server/sources/sporttv.js";
import { juntarVideos, eqTok } from "../web/src/equipas.js";

const T = Date.UTC(2026, 11, 31, 0, 0), MIN = 60e3;
const video = (title, haMin, extra = {}) => { const i = extrair(title); return { video_id: title, title, created_time: T - haMin * MIN, ...i, teams: i.home_team && i.away_team ? { home: i.home_team, away: i.away_team } : null, ...extra }; };
const TITULOS = ["Flash Interview Luís Tralhão (U. Leiria)", "I Liga (#16) | Estoril 1-1 Alverca: Flash Interview Sérgio Ferreira", "II Liga (16ªJ): Resumo Lourosa FC 3-3 U. Leiria", "I Liga (#16) | Estoril 1-1 Alverca: Flash Interview M. Turk",
  "Flash Interview Ricardo Silva (Lourosa FC)", "Resumo Alargado: Lusitânia de Lourosa FC 3-3 U. Leiria", "Resumo Alargado: Estoril Praia 1-1 FC Alverca", "I Liga (16ªJ): Resumo Estoril 1-1 Alverca", "Golo! Lusitânia de Lourosa FC [3] - 3 U. Leiria 87'",
  "Golo! Estoril Praia 1 - [1] FC Alverca 60'", "Golo! Lusitânia de Lourosa FC 0 - [1] U. Leiria 43'", "Tondela, Flash Interview, Zé Ricardo", "II Liga (16ªJ): Resumo Penafiel 2-3 Tondela", "Golo! CD Feirense 2 - [3] CD Tondela 90+4'", "Golo! CD Feirense 0 - [1] CD Tondela 7'"];
const junta = (videos, inicio = []) => {
  const grupos = new Map(inicio.map((g) => [g.key, g]));
  const semJogo = juntarVideos(videos, { grupos, t: T, recente: 180 * MIN, jogoDoVideo: () => null, grupoDoJogo: () => null });
  return { semJogo, grupos: [...grupos.values()] };
};

test("os títulos da Sport TV: a competição, o «Resumo» e a entrevista não fazem parte do nome da equipa", () => {
  const ler = (t) => { const x = extrair(t); return [x.home_team, x.score, x.away_team, x.player, x.minute, x.detalhe, x.equipa]; };
  assert.deepEqual(ler("I Liga (#16) | FC Porto 3-1 Nacional: Flash Interview Francesco Farioli"), ["FC Porto", "3-1", "Nacional", null, null, "Flash Interview Francesco Farioli", null]);
  assert.deepEqual(ler("II Liga (16ªJ): Resumo Penafiel 2-3 Tondela"), ["Penafiel", "2-3", "Tondela", null, null, null, null]);
  assert.deepEqual(ler("Golo! CD Feirense 2 - [3] CD Tondela 90+4'").slice(0, 3), ["CD Feirense", "2-3", "CD Tondela"]);
  assert.deepEqual(ler("Ipswich Town vs Chelsea Match Highlights - Premier League – Matchday 18 - beIN SPORTS").slice(0, 3), ["Ipswich Town", null, "Chelsea"]);
  assert.deepEqual(["Flash Interview Brian Araújo (Lourosa FC)", "Tondela, Flash Interview, Zé Ricardo", "Benfica, Golo, Pavlidis, 25m, 1-1"].map((t) => extrair(t).equipa), ["Lourosa FC", "Tondela", "Benfica"]);
  // continuam como estavam: o marcador depois do resultado, e um jogador antes do «vs»
  assert.deepEqual(ler("Benfica [2] - 1 Porto - Pavlidis 67'").slice(0, 5), ["Benfica", "2-1", "Porto", "Pavlidis", "67"]);
  assert.deepEqual([extrair("Rodri red card vs Arsenal 34'").player, extrair("Rodri red card vs Arsenal 34'").home_team], ["Rodri", null]);
});

test("a página da Sport TV diz a competição de cada vídeo", () => {
  const cartao = (id, t) => `<a href="/videos/1/x/video/1_${id}/x" title="${t}"><img></a>`;
  assert.deepEqual(lerPagina(cartao("aaaaaaaa", "I Liga (#16) | Estoril 1-1 Alverca: Flash Interview M. Turk") + cartao("bbbbbbbb", "II Liga (16ªJ): Resumo Lourosa FC 3-3 U. Leiria") + cartao("cccccccc", "Golo! Casa Pia AC [2] - 2 FC Famalicão 90+5'")).map((v) => v.competicao), ["Liga Portugal", "Liga 2", null]);
});

test("a hora de cada vídeo da Sport TV é a do próprio cartão, não a do seguinte", () => {
  // o cartão como a página o traz, com o título comprido que empurrava a hora do seguinte para fora do alcance
  const cartao = (id, t, ha) => `<a href="/videos/1/mais-recentes/video/1_${id}/x" class="flex flex-col gap-1 video-item" data-v-5547f775><img src="https://cdnapisec.kaltura.com/x" alt="">${"<div class=\"p\" data-v-5547f775></div>".repeat(30)}<div class="new-label mr-2">Novo</div><div class="video-item-duration">2:54</div>
    <div class="video-headline">${t}</div><div class="video-description"><div>${ha}</div></div><div class="video-hashtags"><div class="video-hashtags-label"><!--[--><!--]--></div></div></a>`;
  const l = lerPagina(cartao("aaaaaaaa", "Flash Interview Luís Tralhão (U. Leiria)", "há 20 minutos") + cartao("bbbbbbbb", "Resumo Alargado: CD Feirense 2-3 CD Tondela", "há 6 horas"));
  assert.deepEqual(l.map((v) => [v.title, Math.round((Date.now() - v.created_time) / MIN)]), [["Flash Interview Luís Tralhão (U. Leiria)", 20], ["Resumo Alargado: CD Feirense 2-3 CD Tondela", 360]]);
});

test("depois de um arranque, um ficheiro que demora não atrasa os outros vídeos", async () => {
  const chegaram = [], ini = Date.now();
  await entregar(Array.from({ length: 28 }, (_, i) => ({ post_id: i })), (v) => chegaram.push(v), { prazo: 20, procurar: async (v) => {
    await new Promise((ok) => { setTimeout(ok, v.post_id % 2 ? 1 : 300); });
    return { hls: "a.m3u8" };
  } });
  assert.equal(chegaram.length, 28);
  assert.deepEqual([chegaram.filter((v) => v.hls).length, chegaram.filter((v) => v.hls === null).length], [14, 14]);
  assert.ok(Date.now() - ini < 1500, `demorou ${Date.now() - ini} ms`);
});

test("os vídeos do mesmo jogo ficam num só cartão, com o nome completo e a competição", () => {
  const { grupos, semJogo } = junta(TITULOS.map((t, i) => video(t, 10 + i * 10, t.startsWith("I Liga (16") ? { competition: "Liga Portugal" } : {})));
  assert.deepEqual(grupos.map((g) => [g.h, g.a, g.vids.length, g.comp]).sort(), [["CD Feirense", "CD Tondela", 4, null], ["Estoril Praia", "FC Alverca", 5, "Liga Portugal"], ["Lusitânia de Lourosa FC", "U. Leiria", 6, null]]);
  assert.equal(semJogo.length, 0);
  for (const g of grupos) assert.deepEqual(g.vids.map((v) => v.created_time), g.vids.map((v) => v.created_time).sort((a, b) => b - a)); // do mais recente para o mais antigo
});

test("a chave do cartão não muda quando sai mais um vídeo do mesmo jogo", () => {
  const antes = junta([video("Golo! Estoril Praia 1 - [1] FC Alverca 60'", 60)]), depois = junta([video("I Liga (16ªJ): Resumo Estoril 1-1 Alverca", 5), video("Golo! Estoril Praia 1 - [1] FC Alverca 60'", 60)]);
  assert.equal(antes.grupos[0].key, depois.grupos[0].key);
});

test("os vídeos vão para o jogo com resultados quando ele existe, e jogos diferentes não se misturam", () => {
  const jogo = { key: "g:x", jogo: { score: { h: "Estoril", a: "FC Alverca" } }, live: false, vids: [], ult: T };
  const { grupos, semJogo } = junta([video("I Liga (#16) | Estoril 1-1 Alverca: Flash Interview M. Turk", 5), video("Flash Interview João Gião (Alverca)", 6), video("Golo! SL Benfica [1] - 0 Sporting CP 5'", 7), video("Golo! SL Benfica B [1] - 0 Sporting CP B 5'", 8),
    video("Benfica, Golo, Pavlidis, 5m, 1-0", 9), video("Flash Interview Rui Ferreira (Marítimo)", 9), video("Golaço do meio-campo", 9), video("Golo! Casa Pia AC [2] - 2 FC Famalicão 90+5'", 300)], [jogo]);
  assert.deepEqual(grupos.map((g) => [g.key === "g:x" ? "jogo" : g.h, g.vids.length]).sort(), [["SL Benfica B", 1], ["SL Benfica", 2], ["jogo", 2]]);
  assert.deepEqual(semJogo.map((v) => v.title).sort(), ["Flash Interview Rui Ferreira (Marítimo)", "Golaço do meio-campo"]);
  assert.deepEqual(eqTok("Middlesbrough"), eqTok("Boro"));
});
