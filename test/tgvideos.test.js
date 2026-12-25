// Vídeos dos canais do Telegram: só entram os de futebol
import test from "node:test";
import assert from "node:assert/strict";
import { lerPagina, eDeFutebol } from "../server/sources/tgvideos.js";
import { extrair } from "../server/videos.js";
import { eFutebol } from "../server/sources/streamain.js";

const msg = (n, texto) => `<div class="tgme_widget_message_wrap js-widget_message_wrap"><div class="tgme_widget_message" data-post="twclipshdeuropa/${n}"><a class="tgme_widget_message_video_player"><i class="tgme_widget_message_video_thumb" style="background-image:url('https://cdn1.telesco.pe/file/${n}.jpg')"></i><video src="https://cdn1.telesco.pe/file/${n}.mp4"></video></a>${texto ? `<div class="tgme_widget_message_text js-message_text" dir="auto">${texto}</div>` : ""}<time datetime="2026-12-25T00:06:00+00:00"></time></div></div>`;

test("Telegram: um vídeo sem texto não entra (não há maneira de saber o que é)", () => {
  const [semTexto, golo] = lerPagina(msg(7789, "") + msg(7790, "Gol do Flamengo!<br/>Flamengo 1x0 Santos"), "twclipshdeuropa");
  assert.equal(semTexto.post_id, "tg:twclipshdeuropa:7789");
  assert.equal(eDeFutebol(semTexto.title), false);
  assert.equal(golo.title, "Gol do Flamengo! — Flamengo 1x0 Santos");
  assert.equal(eDeFutebol(golo.title), true);
});

test("Telegram: com texto, entra tudo menos outros desportos, risos e insultos", () => {
  // títulos reais do canal; nenhum destes tem uma palavra de futebol óbvia
  for (const t of ["Rodri está presente na cerimônia.", "Em 2007, Kaká conquistava a Bola de Ouro", "Vitor Roque está expulso. — Entrem: @twclipshdeuropa", "Declarações de Alex Telles",
    "Chegada do Ney nos Donos da Bola.", "VILA NOVA SUBIU PARA SÉRIE A 2027 APÓS 41 ANOS!!! 🇧🇷", "MEDALHA DE VICE-CAMPEÃO PARA O GRÊMIO!!! 🥈", "Gol Ferran Torres - PSG 1 X 0 Mamelodi Sundows"]) assert.equal(eDeFutebol(t), true, t);
  for (const t of ["Vai se fuder kkkkkkk fdp burro!!", "DIEGO LOPES É CAMPEÃO DO BMF — Entrem: @Twclipshdeuropa", "NBA: que afundanço", "kkkkkk", "😂😂😂", ""]) assert.equal(eDeFutebol(t), false, t);
  assert.equal(eDeFutebol("Golaço do Flamengo kkkkkkk"), true); // com risos, mas de futebol
});

test("Telegram: a publicidade do canal sai do título", () => {
  const ler = (t) => lerPagina(msg(1, t), "twclipshdeuropa")[0].title;
  assert.equal(ler("Gol Ferran Torres - PSG 1 X 0 Mamelodi Sundows<br/><br/>Entrem: @twclipshdeuropa"), "Gol Ferran Torres - PSG 1 X 0 Mamelodi Sundows");
  assert.equal(ler("Entrem: <a href=\"https://t.me/x\">@Twclipshdeuropa</a><br/>Que golaço"), "Que golaço"); // a publicidade antes do título
  assert.equal(ler("Source ✤ Via<br/>@flamengo"), ""); // só créditos: é como não ter texto
  assert.equal(ler("PALMEIRAS CAMPEÃO!!! 🏆<br/>(Versão Globo)"), "PALMEIRAS CAMPEÃO!!! 🏆 — (Versão Globo)");
  for (const t of ["Siga o jogo: Benfica 1-0 Porto", "Canal 11: resumo do jogo", "Entra Messi, sai Suárez", "Fonte de inspiração"]) assert.equal(ler(t), t); // não são publicidade
});

test("vídeos: o marcador escrito antes do jogo («Gol Neymar (Golaço)- Vitória 1 x 2 Santos»)", () => {
  const lido = (t) => { const e = extrair(t); return [e.player, e.home_team, e.score, e.away_team]; };
  assert.deepEqual(lido("Gol Ferran Torres - PSG 1 X 0 Mamelodi Sundows"), ["Ferran Torres", "PSG", "1-0", "Mamelodi Sundows"]);
  assert.deepEqual(lido("Gol Ferran Torres - PSG 1 X 0 Mamelodi Sundows — ( Versão Globo )"), ["Ferran Torres", "PSG", "1-0", "Mamelodi Sundows"]);
  assert.deepEqual(lido("Gol Yuri Alberto- Remo 0 x 2 Corinthians (Versão Globo)"), ["Yuri Alberto", "Remo", "0-2", "Corinthians"]);
  assert.deepEqual(lido("Gol Neymar (Golaço)- Vitória 1 x 2 Santos"), ["Neymar", "Vitória", "1-2", "Santos"]);
  assert.deepEqual(lido("Gol Gastón Benavídez (GC) - Athletico-PR 1 x 1 São Paulo"), ["Gastón Benavídez", "Athletico-PR", "1-1", "São Paulo"]);
  // o que já se lia continua igual
  assert.deepEqual(lido("GOAL Benfica 1-0 Porto - Pavlidis 67'"), ["Pavlidis", "Benfica", "1-0", "Porto"]);
  assert.deepEqual(lido("Gol do Palmeiras! — Palmeiras 1x0 Santos"), [null, "Palmeiras", "1-0", "Santos"]);
  assert.deepEqual(lido("Golo do Benfica - Benfica 1-0 Porto"), [null, "Benfica", "1-0", "Porto"]);
  assert.equal(extrair("Great save by Diogo Costa vs Sporting").opponent, "Sporting");
  assert.equal(extrair("Virgil van Dijk red card vs Arsenal 34'").player, "Virgil van Dijk");
  for (const t of ["Vitor Roque está expulso.", "Declarações de Alex Telles", "Pênalti para o Palmeiras."]) assert.equal(extrair(t).player, null, t);
});

test("«Boxing Day» é uma jornada de futebol, não é boxe", () => {
  assert.equal(eFutebol("Boxing Day: Arsenal goal vs Everton"), true);
  assert.equal(eFutebol("Boxing: goal of the night"), false);
});
