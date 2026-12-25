// A página noutro endereço (Vercel) só fala com o servidor se ele confiar nesse endereço
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { outroEndereco } from "../server/enderecos.js";

const NOVO = "https://verifiedactionreports.vercel.app";

test("endereços: o do Vercel é aceite, os outros não", () => {
  assert.equal(outroEndereco({ method: "GET", headers: { origin: NOVO } }).cabecalhos["Access-Control-Allow-Origin"], NOVO);
  for (const origin of ["https://outro.vercel.app", "https://verifiedactionreports.vercel.app.mau.com", "http://verifiedactionreports.vercel.app", "null", undefined]) {
    assert.equal(outroEndereco({ method: "GET", headers: { origin } }).cabecalhos["Access-Control-Allow-Origin"], undefined, origin);
  }
  assert.equal(outroEndereco({ method: "GET", headers: { origin: "https://var.pt" } }, "https://a.pt, https://var.pt/").cabecalhos["Access-Control-Allow-Origin"], "https://var.pt");
});

test("endereços: a pergunta do browser antes de enviar dados leva resposta, só para quem é aceite", () => {
  const pergunta = (origin) => outroEndereco({ method: "OPTIONS", headers: { origin, "access-control-request-method": "POST" } });
  assert.equal(pergunta(NOVO).terminar, true);
  assert.match(pergunta(NOVO).cabecalhos["Access-Control-Allow-Methods"], /POST/);
  assert.equal(pergunta(NOVO).cabecalhos["Access-Control-Allow-Headers"], "Content-Type");
  assert.equal(pergunta("https://outro.pt").terminar, false);
  assert.equal(outroEndereco({ method: "POST", headers: { origin: NOVO } }).terminar, false);
});

test("vercel.json: publica só a página (um serviço) e pede os dados ao servidor", () => {
  const v = JSON.parse(fs.readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
  // sem isto o Vercel vê vários projetos no repositório (o Dockerfile e a cópia antiga VAR-12-6-5 6) e recusa-se a publicar
  assert.deepEqual(Object.keys(v.services), ["app"]);
  assert.equal(v.services.app.outputDirectory, "web/dist");
  for (const k of ["framework", "buildCommand", "installCommand", "outputDirectory"]) assert.equal(v[k], undefined, `${k} só pode estar dentro do serviço`);
  const servidor = v.services.app.buildCommand.match(/VITE_API_URL=(https:\/\/\S+)/)[1];
  assert.equal(v.rewrites[0].destination, `${servidor}/api/:caminho*`);
  assert.deepEqual(v.rewrites.at(-1), { source: "/(.*)", destination: { service: "app" } });
});
