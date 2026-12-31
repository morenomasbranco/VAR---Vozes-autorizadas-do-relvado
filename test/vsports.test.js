// Os vídeos oficiais da Liga Portugal (VSPORTS), com os cartões que a página publica mesmo
import { test } from "node:test";
import assert from "node:assert/strict";
import { lerPagina, lerTitulo } from "../server/sources/vsports.js";
import { createVideos } from "../server/videos.js";

const cartao = ({ id, slug, t, jogo, quando = "2026-12-30 21:41:10", img = `https://vsports-images.ams3.cdn.digitaloceanspaces.com/images/thumbnails/video/vsports/liga/2627/${id}_1798666872_16_9_sponsor_1_360p.jpeg` }) => `<div class="card mb-4 px-2">
  <a class="video-btn" data-toggle="modal" data-target="#exampleModal" data-src="https://vsports.pt/vsports/modal/${slug}-${id}" data-title="${t}" data-desc="Golo! Estoril 1, Alverca 1." data-share="https://vsports.pt/vsports/vod/${slug}-${id}"
  data-embed="<iframe width='100%' height='100%' id='vsports-embd-${id}' src='https://vsports.pt/vsports/embd/${slug}-${id}?autostart=false' frameborder='0' allowfullscreen ></iframe><script src='//vsports.pt/video/vsports-embd-scripts?vid=${id}'></script>" data-views="52" data-match="https://vsports.pt/vsports/jogo/${jogo}">
  <div class="card-overlay-container"><img class="card-img-top lozad" data-src="${img}" alt="${t}"></div></a>
  <div class="card-body"><div class="card-tag text-muted mb-2">52 <span class="fas fa-eye"></span> | ${quando}</div><div class="card-title">${t} | <a href="https://vsports.pt/vsports/jogo/${jogo}"><small>VER JOGO</small></a></div></div></div>`;
const GOLO = { id: 136082, slug: "golo-alverca-s-baseya-60-estoril-1-1-alverca", t: "GOLO! Alverca, S. Baseya aos 60&#039;, Estoril 1-1 Alverca", jogo: "i-liga/estoril-alverca/30495" };
const RESUMO = { id: 136096, slug: "liga-meu-super-16-jornada-resumo-lourosa-fc-3-3-u-leiria", t: "Liga Meu Super (16ª Jornada): Resumo Lourosa FC 3-3 U. Leiria", jogo: "ii-liga/lourosa-fc-u-leiria/30796", quando: "2026-12-30 22:41:59" };
// a página abre com um cartão de história do jogo, sem título, e repete cada vídeo
const HISTORIA = `<a class="video-btn" href="https://stories.vsports.pt/vsports/jogo/i-liga/estoril-alverca/30495/story?utm_campaign=site_carr" target="_blank"><img class="card-img-top" src="https://vsports-images.ams3.cdn.digitaloceanspaces.com/images/thumbnails/matchstory/liga/2627/30495_16_9_360p_777748ea.jpeg" alt=""></a><div class="card-title"> Estoril 1-1 Alverca</div>`;

test("a página da VSPORTS: cada golo e resumo uma vez, com o leitor oficial, a imagem, a hora e a competição", () => {
  const l = lerPagina(HISTORIA + cartao(GOLO) + cartao(RESUMO) + cartao(GOLO));
  assert.equal(l.length, 2);
  const [g, r] = l;
  assert.deepEqual([g.post_id, g.title, g.categoria, g.competicao], ["vsports:vod:136082", "GOLO! Alverca, S. Baseya aos 60', Estoril 1-1 Alverca", "goal", "Liga Portugal"]);
  assert.deepEqual([g.info.home_team, g.info.away_team, g.info.score, g.info.player, g.info.minute, g.info.scorer_side], ["Estoril", "Alverca", "1-1", "S. Baseya", "60", "away"]);
  assert.equal(g.video_url, "https://vsports.pt/vsports/vod/golo-alverca-s-baseya-60-estoril-1-1-alverca-136082");
  assert.equal(g.iframe, "https://vsports.pt/vsports/embd/golo-alverca-s-baseya-60-estoril-1-1-alverca-136082?autostart=true");
  assert.match(g.thumbnail, /136082_1798666872_16_9_sponsor_1_360p\.jpeg$/);
  assert.equal(new Date(g.created_time).toISOString(), "2026-12-30T21:41:10.000Z"); // hora de Lisboa, no inverno igual à UTC
  assert.deepEqual([r.categoria, r.competicao, r.info.home_team, r.info.score, r.info.away_team], ["highlight", "Liga 2", "Lourosa FC", "3-3", "U. Leiria"]);
});

test("a VSPORTS só aceita o leitor e as ligações do próprio site, e um vídeo sem hora fica de fora", () => {
  const mau = cartao(GOLO).replace("src='https://vsports.pt/vsports/embd/", "src='https://outro.example/vsports/embd/");
  assert.equal(lerPagina(mau)[0].iframe, null);
  assert.equal(lerPagina(cartao(GOLO).replace('data-share="https://vsports.pt/', 'data-share="https://outro.example/')).length, 0);
  assert.equal(lerPagina(cartao({ ...GOLO, quando: "" })).length, 0);
});

test("os títulos da VSPORTS: descontos e autogolos", () => {
  const ler = (t) => { const { info: i } = lerTitulo(t); return [i.home_team, i.score, i.away_team, i.player, i.minute, i.scorer_side]; };
  assert.deepEqual(ler("GOLO! Benfica, D. Lukébakio aos 90'+1', Benfica 3-1 Sporting"), ["Benfica", "3-1", "Sporting", "D. Lukébakio", "90+1", "home"]);
  assert.deepEqual(ler("GOLO! U. Leiria, Guilherme (p.b.) aos 43', Lourosa FC 0-1 U. Leiria"), ["Lourosa FC", "0-1", "U. Leiria", "Guilherme (a.g.)", "43", "away"]);
});

const semImagem = (v) => ({ ...v, thumbnail: null });
const daSportTv = (n, title, created_time, extra = {}) => ({ fonte: "sporttv", post_id: `sporttv:1_cccccccc${n}`, canal: "sporttv", regiao: "mundo", title, video_url: `https://www.sporttv.pt/videos/1/x/video/1_cccccc0${n}/x`, reddit_url: "https://www.sporttv.pt/", hls: "https://exemplo.invalid/a.m3u8", mp4: null, iframe: null, created_time, ...extra });

test("o mesmo golo ou resumo na VSPORTS e na Sport TV é um só vídeo, e toca o ficheiro da Sport TV", async () => {
  const videos = createVideos(), [g, r] = lerPagina(cartao(GOLO) + cartao(RESUMO)).map(semImagem);
  const agora = Date.now(), H = 3600e3;
  Object.assign(g, { created_time: agora - 5 * H }); Object.assign(r, { created_time: agora - 4 * H });
  await videos.add(g); await videos.add(r);
  const [a, b] = [g, r].map((x) => videos.latest().find((v) => v.video_url === x.video_url));
  assert.deepEqual(a.embed, { tipo: "iframe", src: g.iframe, parado: true }); // só abre com um toque
  // a Sport TV, com a hora arredondada, põe-nos quase uma hora depois
  await videos.add(daSportTv(1, "Golo! Estoril Praia 1 - [1] FC Alverca 60'", agora - 4.1 * H));
  await videos.add(daSportTv(2, "II Liga (16ªJ): Resumo Lourosa FC 3-3 U. Leiria", agora - 3.1 * H));
  assert.deepEqual([a.sources.length, b.sources.length], [2, 2]);
  assert.deepEqual([a.player, a.embed.tipo, b.embed.tipo], ["S. Baseya", "hls", "hls"]);
  // ao contrário (primeiro a Sport TV, que nos golos não diz a competição), a VSPORTS completa o que falta
  const outros = createVideos(); await outros.add(daSportTv(5, "Golo! Estoril Praia 1 - [1] FC Alverca 60'", agora - 4.1 * H)); await outros.add(g);
  assert.deepEqual(outros.latest().map((v) => [v.player, v.competition, v.scorer_side, v.sources.length]), [["S. Baseya", "Liga Portugal", "away", 2]]);
  // o resumo alargado é outro vídeo, e outro golo do mesmo jogo também
  await videos.add(daSportTv(3, "Resumo Alargado: Lusitânia de Lourosa FC 3-3 U. Leiria", agora - 3 * H));
  await videos.add(daSportTv(4, "Golo! Estoril Praia [1] - 0 FC Alverca 3'", agora - 5.1 * H));
  assert.deepEqual([a.sources.length, b.sources.length], [2, 2]);
});
