// Preparar jogo: a atualidade do país e do mundo (sem desporto), para os títulos pré-preparados. Não faz pedidos: usa os
// títulos que os jornais generalistas já trazem no feed e que o VAR deita fora por não serem de desporto (sources/rss.js).
// Guarda dois dias em memória; ao arrancar, enche-se com o que os feeds tiverem.
import { norm } from "./util.js";
import { HORAS_ATUAL, sensivel, temasDaAtualidade } from "../web/src/glossario/atualidade.js";

const MAX = 1500;
export function createAtualidade() {
  const lista = new Map(); // título sem acentos → { t, fonte, ts, url }
  let cache = { ts: 0, temas: [] };

  function juntar({ titulo, fonte, ts, url = null, lang = "pt" }) {
    const t = String(titulo || "").replace(/\s+/g, " ").trim();
    if (lang !== "pt" || t.length < 20 || t.length > 200 || !fonte || !(Date.now() - ts < HORAS_ATUAL * 3600e3)) return false;
    const k = `${fonte}|${norm(t)}`;
    if (lista.has(k)) return false;
    lista.set(k, { t, fonte, ts, url });
    if (lista.size > MAX) lista.delete(lista.keys().next().value);
    return true;
  }
  function recentes(agora = Date.now()) {
    for (const [k, x] of lista) if (agora - x.ts > HORAS_ATUAL * 3600e3) lista.delete(k);
    return [...lista.values()].sort((a, b) => b.ts - a.ts);
  }
  // os temas de que se fala (relidos no máximo uma vez por minuto)
  function temas(agora = Date.now()) {
    if (Math.abs(agora - cache.ts) > 60e3) cache = { ts: agora, temas: temasDaAtualidade(recentes(agora), agora) };
    return cache.temas;
  }
  // as notícias para a IA: primeiro as dos temas, depois as mais recentes, no máximo três de cada jornal; sem as sensíveis
  function titulares(agora = Date.now(), quantas = 14) {
    const out = temas(agora).map((x) => x.titular);
    const porJornal = new Map();
    for (const x of recentes(agora)) {
      if (out.length >= quantas) break;
      const n = porJornal.get(x.fonte) || 0;
      if (n >= 3 || sensivel(x.t) || out.includes(x.t)) continue;
      porJornal.set(x.fonte, n + 1);
      out.push(x.t);
    }
    return out.slice(0, quantas);
  }
  const estado = () => ({ guardadas: lista.size, jornais: [...new Set([...lista.values()].map((x) => x.fonte))], temas: temas() });
  return { juntar, temas, titulares, estado };
}
