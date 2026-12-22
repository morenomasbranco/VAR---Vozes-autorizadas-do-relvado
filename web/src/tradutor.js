// Tradução das notícias para a língua escolhida (e, em português, dos títulos estrangeiros que o servidor não conseguiu
// traduzir). É o browser de cada visitante que pede ao Google Tradutor público (grátis e sem chave) só os textos que tem
// no ecrã: não há nenhum tradutor instalado, e o servidor do site não faz os pedidos nem guarda as traduções. Elas vivem
// na página aberta e desaparecem quando se fecha.
// Se o Google recusar, descansa um minuto e o texto fica na língua em que está.
import { clubeFixo } from "./nomes-fixos.js";

const NO_GOOGLE = { pt: "pt-PT" }; // só «pt» dá português do Brasil
const ENDERECO = (de, para) => `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${de || "auto"}&tl=${NO_GOOGLE[para] || para}&dt=t`;
const MAX_CHARS = 3000; // por pedido
const MAX_LINHAS = 40;
const INTERVALO = 350; // entre pedidos
const PAUSA = 60e3;
const MAX_GUARDADAS = 4000;
const DUBLES = ["Benfica", "Juventus", "Arsenal"]; // nomes que nenhuma língua traduz

// «pt-PT» → «pt»; o que não for um código de língua («outro», «multi») fica por reconhecer pelo Google
const base = (l) => (/^[a-z]{2}(-|$)/i.test(l || "") ? l.slice(0, 2).toLowerCase() : "");
// os nomes entre ==…== vão sem os sinais, que voltam depois à volta do mesmo nome
const semMarcas = (t) => ({ limpo: t.replace(/==(.+?)==/g, "$1"), nomes: [...new Set([...t.matchAll(/==(.+?)==/g)].map((m) => m[1]))] });
const comMarcas = (t, nomes) => nomes.reduce((x, n) => (x.includes(`==${n}==`) ? x : x.replace(n, () => `==${n}==`)), t);

// «avisar» é chamado quando chegam traduções ou quando o Google deixa de responder; «buscar» e «esperar» trocam-se nos testes
export function criarTradutor({ avisar = () => {}, buscar = (...a) => fetch(...a), esperar = (ms) => new Promise((r) => { setTimeout(r, ms); }) } = {}) {
  const feitas = new Map(); // `${língua}|${texto}` → tradução
  let porFazer = new Map(); // a mesma chave → { para, de, texto }: o que a página mostra e ainda não está traduzido
  const vistos = new Map(); // o que apareceu no desenho da página que está a decorrer
  const emCurso = new Set(); // já seguiu para o Google
  let aCorrer = false, pausaAte = 0;

  async function pedido(linhas, de, para) {
    const r = await buscar(ENDERECO(de, para), { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" }, body: `q=${encodeURIComponent(linhas.join("\n"))}`, referrerPolicy: "no-referrer", credentials: "omit" });
    if (!r.ok) throw new Error(`Google ${r.status}`);
    const d = await r.json();
    const out = (d?.[0] || []).map((s) => s?.[0] || "").join("").split("\n").map((x) => x.trim());
    return out.length === linhas.length ? out : null; // o Google juntou ou partiu linhas
  }

  async function lote(itens, de, para) {
    const prep = itens.map((x) => semMarcas(x.texto));
    let out = await pedido(prep.map((p) => p.limpo), de, para);
    if (!out) {
      out = [];
      for (const p of prep) { out.push((await pedido([p.limpo], de, para))?.[0] || ""); await esperar(INTERVALO); }
    }
    // os clubes portugueses que saíram mudados («Académico» → «Academic»): a frase repete-se com outro clube no lugar deles
    const casos = [];
    prep.forEach((p, i) => {
      const mudados = p.nomes.filter((n) => out[i] && clubeFixo(n) && !out[i].includes(n));
      const livres = DUBLES.filter((d) => !p.limpo.includes(d));
      if (mudados.length && livres.length >= mudados.length) casos.push({ i, pares: mudados.map((n, j) => [n, livres[j]]) });
    });
    if (casos.length) {
      await esperar(INTERVALO);
      const r = await pedido(casos.map((c) => c.pares.reduce((t, [n, d]) => t.replaceAll(n, d), prep[c.i].limpo)), de, para).catch(() => null);
      casos.forEach((c, j) => { if (r && c.pares.every(([, d]) => r[j].includes(d))) out[c.i] = c.pares.reduce((t, [n, d]) => t.replaceAll(d, n), r[j]); });
    }
    itens.forEach((x, i) => { if (out[i]) feitas.set(x.k, comMarcas(out[i], prep[i].nomes)); });
  }

  async function correr() {
    if (aCorrer) return;
    aCorrer = true;
    try {
      while (porFazer.size) {
        // uma língua de origem e uma de destino por pedido; os textos com mudanças de linha não cabem na lista
        const [, primeiro] = porFazer.entries().next().value;
        const itens = [];
        let chars = 0;
        for (const [k, x] of porFazer) {
          if (x.para !== primeiro.para || x.de !== primeiro.de) continue;
          // sem se saber a língua, vai um texto por pedido: o Google só reconhece uma língua em cada um
          if (itens.length && (!x.de || itens.length >= MAX_LINHAS || chars + x.texto.length > MAX_CHARS)) break;
          itens.push({ k, texto: x.texto });
          chars += x.texto.length;
        }
        for (const x of itens) { porFazer.delete(x.k); emCurso.add(x.k); }
        try { await lote(itens, primeiro.de, primeiro.para); } catch {
          pausaAte = Date.now() + PAUSA;
          porFazer.clear(); // o que continuar no ecrã volta a ser pedido depois da pausa
          avisar();
          return;
        } finally { emCurso.clear(); }
        for (const k of feitas.keys()) { if (feitas.size <= MAX_GUARDADAS) break; feitas.delete(k); }
        avisar();
        if (porFazer.size) await esperar(INTERVALO);
      }
    } finally { aCorrer = false; }
  }

  return {
    // o texto na língua pedida; enquanto a tradução não chega, o texto como está
    texto(t, para, de) {
      if (!t || !para || base(de) === para) return t;
      const limpo = String(t).replace(/\s*\n+\s*/g, " ").trim();
      const k = `${para}|${limpo}`;
      if (feitas.has(k)) return feitas.get(k);
      if (Date.now() >= pausaAte && !emCurso.has(k)) vistos.set(k, { para, de: base(de), texto: limpo });
      return t;
    },
    // a tradução, se já chegou (sem a pedir): para a pesquisa
    jaTem: (t, para) => (t && feitas.get(`${para}|${String(t).replace(/\s*\n+\s*/g, " ").trim()}`)) || "",
    // chama-se depois de cada desenho da página: a fila passa a ser só o que lá está por traduzir. O que era de outra
    // língua ou de uma secção que já se fechou deixa de se pedir
    seguir() {
      porFazer = new Map(vistos);
      vistos.clear();
      if (porFazer.size && Date.now() >= pausaAte) correr();
    },
    emPausa: () => Date.now() < pausaAte,
  };
}
