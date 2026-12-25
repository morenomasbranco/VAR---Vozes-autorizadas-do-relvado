// Vídeos dos canais do Telegram: só entram os de futebol
import test from "node:test";
import assert from "node:assert/strict";
import { lerPagina, eDeFutebol } from "../server/sources/tgvideos.js";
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

test("«Boxing Day» é uma jornada de futebol, não é boxe", () => {
  assert.equal(eFutebol("Boxing Day: Arsenal goal vs Everton"), true);
  assert.equal(eFutebol("Boxing: goal of the night"), false);
});
