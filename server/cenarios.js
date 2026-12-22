// Preparar jogo › títulos pré-preparados. O site escreve logo os que não precisam de IA (web/src/glossario/cenarios.js);
// daqui vêm os dados de que eles precisam e, quando há quota, os da IA:
// - a forma e a classificação das duas equipas: do resumo da ESPN ou do que o site tem de Portugal; se o jogo não está
//   em nenhum dos dois (escolhido à mão, por exemplo), só a classificação da liga na ESPN;
// - as notícias dos últimos dias sobre cada equipa e as mais fortes do momento, das que o site já recolheu;
// - a atualidade do país e do mundo (server/atualidade.js): os temas de que se fala agora;
// - com ?ia=1, títulos escritos por um modelo de linguagem (server/ia.js) a partir desses dados e da época do ano. Só
//   recebe factos do site e não pode dar o resultado, marcadores ou minutos; o que vier com isso é deitado fora. Ficam
//   guardados três horas para o mesmo jogo não gastar a quota outra vez.
import { pedirIA } from "./ia.js";
import { norm } from "./util.js";
import { contextoEspn, contextoPt, resumoEspn, data, ordinal } from "./curiosidades-dados.js";
import { tabelaEspn } from "./pt/web.js";
import { simil } from "./sources/zapping.js";
import { fichaDoJogo } from "../web/src/glossario/jogo.js";
import { leitura, SEM_EMPATE, MAX_TITULO } from "../web/src/glossario/cenarios.js";
import { regrasEmTexto } from "../web/src/glossario/regras-zerozero.js";
import { arrumar, ptbr } from "../web/src/glossario/escrita.js";

const PRAZO_DADOS = 10 * 60e3;
const PRAZO_TABELA = 30 * 60e3;
const PRAZO_IA = 3 * 3600e3;
const DIAS_NOTICIAS = 5;
const MAX_VOLTAS = 6; // pedidos de «novas ideias» à IA para o mesmo jogo
const VAZIO = { forma: { casa: [], fora: [] }, tabela: null, equipas: null };

/* ───── notícias ───── */
// nomes de clubes que também são palavras ou cidades: no texto não chegam, tem de ser o clube identificado na notícia
const AMBIGUOS = new Set(["nacional", "vitoria", "inter", "chaves", "real", "como", "nice", "lens", "sport", "santos", "estrela", "remo", "colon", "union", "tigre", "instituto", "brest", "metz", "oriental", "amora", "caldas", "independiente"]);
const texto = (it) => String(it.t?.pt || "").replace(/==/g, "").trim();
const escapar = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export function noticiasDe(itens, nomes, { agora = Date.now(), quantas = 6 } = {}) {
  const ns = [...new Set(nomes.filter(Boolean).map(norm))];
  const noTexto = ns.filter((n) => n.length >= 4 && !AMBIGUOS.has(n)).map((n) => new RegExp(`(^|[^a-z0-9])${escapar(n)}($|[^a-z0-9])`));
  const fala = (it) => (it.equipas || []).some((e) => ns.includes(norm(e.nome))) || noTexto.some((re) => re.test(norm(texto(it))));
  return noticiasBoas(itens, agora, DIAS_NOTICIAS * 24).filter(fala).sort((a, b) => peso(b, agora) - peso(a, agora)).slice(0, quantas).map(curta);
}
const noticiasBoas = (itens, agora, horas) => itens.filter((it) => !it.score && !it.board && it.src !== "resultados" && (it.imp || 0) >= 2 && agora - it.ts < horas * 3600e3 && texto(it).length > 15);
const peso = (it, agora) => (it.imp || 0) * 18 - (agora - it.ts) / 3600e3; // um ponto de importância vale 18 horas
const curta = (it) => ({ t: texto(it), url: it.url || null, ts: it.ts });

/* ───── IA ───── */
// os modelos do Groq para os títulos: os que escrevem melhor português primeiro. A quota do gpt-oss-120b é quase toda do
// «Neste dia» e a do qwen da tradução, por isso o gpt-oss-20b (mais fraco, mas com a quota livre) fica para o fim.
// Com mais do que o raciocínio mínimo, os gpt-oss gastam a resposta toda a pensar e não chegam a escrever os títulos
const MODELOS_TITULOS = () => [process.env.IA_GROQ_MODEL, { modelo: "openai/gpt-oss-120b", esforco: "low" }, "qwen/qwen3.8-27b", { modelo: "openai/gpt-oss-20b", esforco: "low" }].filter(Boolean);
const SISTEMA = `És o editor de desporto do zerozero e tens fama de fazer os títulos mais criativos da imprensa portuguesa. Preparas títulos de crónicas para um jogo que AINDA NÃO SE JOGOU, para cada desfecho possível, prontos a usar mal o jogo acabe.

Criatividade: trocadilhos, expressões populares, provérbios virados do avesso, referências à época do ano (Natal, Reis, Carnaval, Páscoa, Santos Populares…), às notícias que correm sobre as equipas ou sobre o desporto e à atualidade do país e do mundo (por exemplo, com uma tempestade nas notícias: «Tempestade afeta o Benfica: três pontos perdidos na Amoreira»; o assunto tem de estar no pedido). Nunca brinques com mortes, feridos, guerras, crimes, doenças ou tragédias. Varia a construção e a ideia: não repitas a mesma graça nem a mesma palavra-chave em mais de dois títulos.

Um título tem de se perceber à primeira, por quem não leu o pedido:
- diz sempre quem ganhou, quem perdeu ou que houve empate, com o nome, uma alcunha ou a cidade da equipa. Certo: «Prenda no sapatinho: Benfica vence Famalicão». Errado: «Cavaleiros sem neve: o gelo não se comporta»;
- a graça liga-se ao desfecho e a frase está correta e completa. Se a ideia não der uma frase natural, escolhe outra mais simples;
- nada de citações: ninguém disse nada, porque o jogo ainda não se jogou.
- só entram assuntos das duas equipas, da época do ano ou dos temas do pedido, e nunca como causa do resultado. Errado: «Viseu perde: ciberataque desanima a equipa»; «Braga vence: Mourinho fecha a porta a Endrick».

O que podes usar: só os factos que vêm no pedido (forma, classificação, notícias, atualidade, alcunhas, estádio, cidade, data). Nunca inventes nomes de jogadores ou de treinadores, séries, recordes, posições ou castigos. Como o jogo ainda não se jogou, nunca escrevas o resultado, quem marcou, o minuto, nem como foi o jogo (goleada, reviravolta, penáltis).

Português de Portugal, nunca do Brasil. Até 85 caracteres. As regras da casa:
${regrasEmTexto(["Títulos", "Nomes próprios", "Números"])}

Respondes APENAS com um objeto JSON com esta forma, três títulos em cada lista, cada um com o que o inspirou em duas a quatro palavras («Natal», «série de vitórias», «treinador novo»):
{"casa_vence": {"vencedor": [{"t": "…", "porque": "…"}], "vencido": […]}, "empate": […], "fora_vence": {"vencedor": […], "vencido": […]}}
«vencedor» são títulos centrados em quem ganha e «vencido» em quem perde.`;

const LETRAS = { V: "vitória", E: "empate", D: "derrota" };
// o pedido à IA: tudo o que se sabe do jogo, em texto
export function pedidoDosCenarios(q, ficha, contexto, noticias, agora = Date.now()) {
  const d = leitura(ficha, q, { ...contexto, noticias }, agora);
  const ts = q.inicio || agora;
  const temas = d.temas.filter((t) => !t.pais || d.paises.includes(t.pais));
  const semana = new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", weekday: "long" }).format(new Date(ts));
  const lado = (k, papel) => {
    const e = d.E[k], c = ficha[k].clube, t = d.tabela?.[k], f = contexto.forma?.[k] || [];
    return [
      `${papel}: ${e.nome.t}`,
      e.alcunhas.length && `  alcunhas: ${e.alcunhas.slice(0, 6).map((x) => x.t).join(", ")}`,
      c?.cidade && `  cidade: ${c.cidade}`,
      f.length && `  últimos jogos, do mais recente para o mais antigo: ${f.map((x) => LETRAS[x]).join(", ")}`,
      t && `  classificação: ${ordinal(t.pos)} lugar${t.pts != null ? `, ${t.pts} pontos` : ""}${contexto.equipas ? `, entre ${contexto.equipas} equipas` : ""}`,
      noticias[k]?.length && `  notícias dos últimos dias:\n${noticias[k].map((n) => `  - ${n.t}`).join("\n")}`,
    ].filter(Boolean).join("\n");
  };
  return [
    `Jogo: ${d.E.casa.nome.t} x ${d.E.fora.nome.t}${q.comp ? `, ${q.comp}` : ""}${d.mod !== "futebol" ? ` (${q.mod})` : ""}.`,
    `Dia do jogo: ${semana}, ${data(ts)}.${d.epocas.length ? ` Época do ano: ${d.epocas.map((e) => e.nome).join(", ")}.` : ""}`,
    d.est && `Palco: ${d.est.t}.`,
    d.derbi && `É um ${d.derbi}.`,
    d.favorito && `Favorito: ${d.E[d.favorito].nome.t} (se perder, é surpresa).`,
    lado("casa", "Equipa da casa"),
    lado("fora", "Equipa de fora"),
    temas.length && `Temas de que todo o país fala agora (no máximo um título de cada lista pega num deles, e só como imagem do que aconteceu à equipa: «Serviços mínimos: Braga vence Académico», em dias de greve):\n${temas.map((t) => `- ${t.nome}`).join("\n")}`,
    SEM_EMPATE.has(d.mod) ? "Nesta modalidade não há empates: deixa a lista «empate» vazia." : null,
  ].filter(Boolean).join("\n");
}

// o que só se sabe depois do jogo, e que a IA às vezes inventa apesar de o pedido o proibir: os golos, como foi o jogo e a
// conquista de um troféu (com o texto já sem acentos)
const INVENTADO = /\bgolos?\b|\bgolead|\bgolei|\ba zeros?\b|\bnulo\b|reviravolta|cambalhota|\bpenalt|grandes penalidades|\bdescontos\b|prolongamento|\bexpuls|\b(taca|trofeu|campe(ao|oes))\b/;
// um título da IA limpo, ou null se não serve (longo, com resultado ou minuto, com «hoje», com factos inventados)
export function limparTitulo(t) {
  const s = arrumar(ptbr(String(t || "").replace(/==|<\/?[ib]>|[*_`]/g, "").replace(/^["“«]([^"”»]*)["”»]$/, "$1"))).replace(/\s*\.$/, "").trim();
  if (s.length < 12 || s.length > MAX_TITULO || /\n/.test(s)) return null;
  if (/«[^»]*\s[^»]*»|"[^"]*\s[^"]*"|“[^”]*\s[^”]*”/.test(s)) return null; // uma citação antes do jogo é inventada
  if (/\d+\s?[-–x]\s?\d+|\d+\s?['’′]|\baos \d+ minutos\b|\b(hoje|ontem|amanhã)\b/i.test(s) || INVENTADO.test(norm(s))) return null;
  return s[0].toUpperCase() + s.slice(1);
}
// a palavra que denuncia um tema: a mais comprida do nome («Dia de Reis» → «reis»)
const palavraDoTema = (nome) => norm(nome).split(/[^a-z0-9]+/).reduce((a, b) => (b.length > a.length ? b : a), "");
// a resposta da IA na forma dos cenários do site: { casa: { casa, fora }, empate: { geral }, fora: { fora, casa } }
// «temas» são os nomes da época do ano e dos assuntos do pedido: de cada um, só um título por lista.
// «nomes» são os nomes, as alcunhas, as cidades e o estádio das equipas: um título que não diga nenhum não se percebe
const VAGAS = new Set(["clube", "futebol", "sport", "sporting", "desportivo", "futsal", "estadio", "municipal", "pavilhao", "arena", "complexo", "parque", "campo", "das", "dos"]);
export function lerCenarios(j, { semEmpate = false, temas = [], nomes = [] } = {}) {
  const vistos = new Set();
  const inteiros = nomes.map(norm).filter(Boolean), soltas = inteiros.flatMap((n) => n.split(/[^a-z0-9]+/)).filter((p) => p.length >= 3 && !VAGAS.has(p));
  const dizQuem = (t) => { const s = ` ${norm(t).replace(/[^a-z0-9]+/g, " ")} `; return !nomes.length || [...inteiros, ...soltas].some((n) => s.includes(` ${n.replace(/[^a-z0-9]+/g, " ")} `)); };
  const palavras = temas.map(palavraDoTema).filter((p) => p.length >= 4);
  const umPorTema = (l) => {
    const usados = new Set();
    return l.filter((x) => {
      const seus = palavras.filter((p) => norm(x.t).includes(p));
      if (seus.some((p) => usados.has(p))) return false;
      seus.forEach((p) => usados.add(p));
      return true;
    });
  };
  const lst = (l) => umPorTema((Array.isArray(l) ? l : []).map((x) => (typeof x === "string" ? { t: x } : x)).map((x) => {
    const t = limparTitulo(x?.t ?? x?.titulo);
    if (!t || vistos.has(norm(t)) || !dizQuem(t)) return null;
    vistos.add(norm(t));
    return { t, tag: "ia", nome: String(x.porque || "").replace(/==/g, "").trim().slice(0, 40) || "ideia" };
  }).filter(Boolean)).slice(0, 5);
  const c = j?.casa_vence || {}, f = j?.fora_vence || {};
  return {
    casa: { casa: lst(c.vencedor), fora: lst(c.vencido) },
    empate: { geral: semEmpate ? [] : lst(j?.empate) },
    fora: { fora: lst(f.vencedor), casa: lst(f.vencido) },
  };
}
const quantos = (c) => Object.values(c).flatMap((x) => Object.values(x)).reduce((n, l) => n + l.length, 0);

// o erro da IA em português, para quem usa o site
export function mensagemCenarios(e) {
  if (e?.codigo === "quota" || /\b429\b|sem quota|rate limit/i.test(String(e?.message))) return "A IA gratuita chegou ao limite de hoje: ficam os títulos do VAR, que não dependem dela.";
  if (e?.codigo === "sem-chave") return "A IA não está configurada no servidor: ficam os títulos do VAR, que não dependem dela.";
  return "A IA não respondeu agora: ficam os títulos do VAR, que não dependem dela.";
}

// «dadosDoJogo(q)» devolve { espn: { slug, id } | null, pt: info | null } e «itens()» as notícias guardadas
export function createCenarios({ log = () => {}, dadosDoJogo = () => ({}), itens = () => [], ligas = [], atualidade = null, espn = resumoEspn, tabela = tabelaEspn, ia = pedirIA } = {}) {
  const dados = new Map(); // jogo → { ts, contexto }
  const tabelas = new Map(); // liga → { ts, linhas }
  const escritos = new Map(); // jogo e volta → { ts, dados } ou { promessa }
  const guardar = (m, k, x) => { m.set(k, x); if (m.size > 300) m.delete(m.keys().next().value); };

  // a classificação da liga na ESPN, quando não se sabe mais nada do jogo: a prova escrita ou, sem prova, a primeira
  // divisão do país das duas equipas
  async function pelaLiga(q, ficha) {
    const c = norm(q.comp);
    const futebol = ligas.filter((l) => l.espn?.startsWith("soccer/"));
    const pc = ficha.casa?.clube?.pais?.b, pf = ficha.fora?.clube?.pais?.b;
    const lg = c ? futebol.find((l) => norm(l.nome) === c || norm(l.nome_en) === c) : pc && pc === pf ? futebol.find((l) => l.bandeira === pc && /\.1$/.test(l.espn)) : null;
    if (!lg || (q.mod && q.mod !== "futebol")) return null;
    let t = tabelas.get(lg.espn);
    if (!t || Date.now() - t.ts > PRAZO_TABELA) {
      const grupos = await tabela({ slug: lg.espn.replace("soccer/", "") });
      t = { ts: Date.now(), linhas: grupos.length === 1 ? grupos[0].linhas : [] };
      tabelas.set(lg.espn, t);
    }
    const linha = (nomes) => {
      const [l, nota] = t.linhas.map((x) => [x, Math.max(...nomes.filter(Boolean).map((n) => simil(x.equipa, n)))]).sort((a, b) => b[1] - a[1])[0] || [];
      return l && nota >= 0.6 ? { pos: l.pos, pts: l.pts, j: l.j } : null;
    };
    const casa = linha([q.h, ficha.casa?.clube?.nome]), fora = linha([q.a, ficha.fora?.clube?.nome]);
    return casa && fora && casa.pos !== fora.pos ? { ...VAZIO, tabela: { casa, fora }, equipas: t.linhas.length } : null;
  }

  async function contextoDe(q, ficha, k) {
    const c = dados.get(k);
    if (c && Date.now() - c.ts < PRAZO_DADOS) return c.contexto;
    const onde = dadosDoJogo(q) || {};
    let contexto = null;
    try {
      if (onde.espn) contexto = contextoEspn(await espn(onde.espn.slug, onde.espn.id));
      else if (onde.pt) contexto = contextoPt(onde.pt);
    } catch (e) { log(`[Títulos] ${q.h} x ${q.a}: ${e.message}`); }
    if (!contexto?.tabela) {
      try { const l = await pelaLiga(q, ficha); if (l) contexto = { ...l, forma: contexto?.forma || l.forma }; } catch (e) { log(`[Títulos] classificação para ${q.h} x ${q.a}: ${e.message}`); }
    }
    contexto ||= VAZIO;
    guardar(dados, k, { ts: Date.now(), contexto });
    return contexto;
  }

  function daIA(q, ficha, contexto, noticias, k) {
    const c = escritos.get(k);
    if (c?.dados && Date.now() - c.ts < PRAZO_IA) return Promise.resolve(c.dados);
    if (c?.promessa) return c.promessa;
    const pedido = `${pedidoDosCenarios(q, ficha, contexto, noticias)}${q.volta ? `\n\nJá tens uma primeira lista de títulos para este jogo: foge às ideias mais óbvias e procura outras (lista ${q.volta + 1}).` : ""}`;
    const promessa = ia({ sistema: SISTEMA, pedido, temperatura: 0.9, uso: "títulos", esforco: "medium", modelosGroq: MODELOS_TITULOS() })
      .then((r) => {
        const d0 = leitura(ficha, q, { ...contexto, noticias }, Date.now());
        const cenarios = lerCenarios(r.json, { semEmpate: SEM_EMPATE.has(ficha.mod), temas: [...d0.epocas, ...d0.temas].map((t) => t.nome), nomes: ["casa", "fora"].flatMap((k) => [d0.E[k].nome.t, k === "casa" ? q.h : q.a, ...d0.E[k].alcunhas.map((x) => x.t), ficha[k].clube?.cidade]).concat(d0.est?.t).filter(Boolean) });
        if (!quantos(cenarios)) throw new Error("a IA não trouxe títulos que sirvam");
        const d = { cenarios, motor: r.motor };
        guardar(escritos, k, { ts: Date.now(), dados: d });
        return d;
      })
      .catch((e) => { escritos.delete(k); log(`[Títulos] IA para ${q.h} x ${q.a}: ${e.detalhe || e.message}`); throw e; });
    guardar(escritos, k, { promessa });
    return promessa;
  }

  // o pedido limpo, a ficha do jogo (glossário) e a chave com que se guarda
  function ler(p) {
    const t = (x, n) => String(x || "").trim().slice(0, n);
    const ini = Number(p.inicio);
    const q = {
      h: t(p.h, 80), a: t(p.a, 80), comp: t(p.comp, 100), mod: t(p.mod, 40) || "futebol", paisNome: t(p.pais, 60) || null,
      // uma data a mais de um ano de distância é engano
      inicio: Number.isFinite(ini) && ini > 0 && Math.abs(ini - Date.now()) < 370 * 86400e3 ? ini : null, volta: Math.min(MAX_VOLTAS, Math.max(0, Math.trunc(Number(p.volta)) || 0)),
    };
    if (!q.h || !q.a) throw Object.assign(new Error("faltam as duas equipas"), { status: 400 });
    return { q, ficha: fichaDoJogo(q), k: [q.h, q.a, q.comp, q.mod, q.inicio ? new Date(q.inicio).toISOString().slice(0, 10) : ""].map(norm).join("|") };
  }

  async function cenarios(p = {}) {
    const { q, ficha, k } = ler(p);
    const contexto = await contextoDe(q, ficha, k);
    const todas = itens();
    const casa = noticiasDe(todas, [q.h, ficha.casa.clube?.nome]), fora = noticiasDe(todas, [q.a, ficha.fora.clube?.nome]);
    const usadas = new Set([...casa, ...fora].map((n) => n.t));
    const agora = Date.now();
    const gerais = noticiasBoas(todas, agora, 36).filter((it) => it.imp >= 4 && !usadas.has(texto(it))).sort((a, b) => peso(b, agora) - peso(a, agora)).slice(0, 6).map(curta);
    const noticias = { casa, fora, gerais, atualidade: atualidade?.temas(agora) || [] };
    const out = { contexto, noticias, ia: null, iaErro: null };
    if (p.ia) {
      try { out.ia = await daIA(q, ficha, contexto, noticias, `${k}|${q.volta}`); } catch (e) { out.iaErro = mensagemCenarios(e); }
    }
    return out;
  }
  // os títulos da IA para este jogo já estão escritos (ou a ser escritos)? Então o pedido não gasta quota
  cenarios.guardado = (p) => {
    try { const { q, k } = ler(p); const c = escritos.get(`${k}|${q.volta}`); return !!c && (!!c.promessa || Date.now() - c.ts < PRAZO_IA); } catch { return false; }
  };
  return cenarios;
}
