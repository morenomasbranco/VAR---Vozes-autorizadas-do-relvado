// Preparar jogo › títulos pré-preparados: para um jogo que ainda não acabou, os títulos que podem servir se ganhar a
// equipa da casa, se houver empate ou se ganhar a de fora, cada desfecho visto pelo lado de cada equipa (a vitória de
// uma é a derrota da outra). Têm em conta:
// - a época do ano em que o jogo se joga (epocas.js: Natal, Reis, Carnaval, Santos Populares…);
// - a forma das equipas (séries de vitórias, jejuns, invencibilidades) e a classificação (líder, ultrapassagens, cauda);
// - o que seria surpresa (o favorito pela tabela ou, sem ela, o clube grande contra um que não é);
// - as notícias que correm sobre cada equipa (treinador novo, lesões, reforços, contestação, aniversário);
// - a atualidade do país e do mundo (atualidade.js: uma tempestade com nome, uma greve, a lotaria…);
// - o dérbi, o palco e as alcunhas.
// Nada disto precisa de IA: os títulos feitos com IA (server/cenarios.js) juntam-se a estes. Nenhum título diz o
// resultado, o marcador ou o minuto, porque ninguém os sabe antes do jogo.
import { norm } from "./pesquisa.js";
import { equipa, v, cap, limpo, tirar, emCidade, deCidade, baralhar, EXTENSO } from "./titulos.js";
import { epocasDoJogo, emLisboa } from "./epocas.js";
import { titulosDoTema } from "./atualidade.js";

export const MAX_TITULO = 90; // regra do zerozero
// modalidades em que não há empates
export const SEM_EMPATE = new Set(["basquete", "voleibol", "hoquei_gelo", "futebol_americano", "praia"]);
const TRES_PONTOS = new Set(["futebol", "futsal", "hoquei"]);
const ORDINAL_F = ["", "primeira", "segunda", "terceira", "quarta", "quinta", "sexta", "sétima", "oitava", "nona"];
const ordF = (n) => ORDINAL_F[n] || `${n}.ª`;
const num = (n) => EXTENSO[n] ?? String(n);

// os clubes que, sem classificação à mão, são favoritos contra um que não esteja nesta lista
const GRANDES = new Set(["Benfica", "FC Porto", "Sporting", "Real Madrid", "Barcelona", "Atlético Madrid", "Manchester City", "Manchester United", "Liverpool",
  "Arsenal", "Chelsea", "Tottenham", "Bayern München", "Borussia Dortmund", "PSG", "Juventus", "Inter", "Milan", "Napoli", "Ajax", "PSV", "Flamengo", "Palmeiras"]);

// os que lutam por cima: ganharem a um grande não é um escândalo
const FORTES = new Set(["SC Braga", "Vitória SC", "Newcastle", "Aston Villa", "Bayer Leverkusen", "RB Leipzig", "Eintracht Frankfurt", "Roma", "Lazio", "Atalanta", "Fiorentina", "Bologna",
  "Marseille", "Monaco", "Lyon", "Lille", "Nice", "Lens", "Villarreal", "Athletic", "Betis", "Sevilla", "Real Sociedad", "Feyenoord", "Botafogo", "Fluminense", "Cruzeiro", "Corinthians",
  "São Paulo", "Santos", "Internacional", "Grêmio", "Atlético Mineiro", "Vasco da Gama"]);

// campeonato, taça (não há contas de pontos) ou particular. As provas da UEFA jogam-se em fase de liga até janeiro e em
// eliminatórias a partir de fevereiro
export function tipoDaProva(comp, ts = Date.now()) {
  const c = norm(comp || "");
  if (!c) return null;
  if (/particular|amigave|friendl/.test(c)) return "particular";
  if (/campeoes|champions|liga europa|europa league|conferencia|conference/.test(c)) { const m = emLisboa(ts).mes; return m >= 2 && m <= 6 ? "taca" : "liga"; }
  return /\btaca|\bcopa\b|coppa|coupe|pokal|\bcup\b|beker|trophy|play-?off|final|eliminat/.test(c) ? "taca" : "liga";
}

// as séries de uma equipa: «forma» traz V, E e D do jogo mais recente para o mais antigo
export function seriesDe(forma) {
  const f = (forma || []).filter((x) => ["V", "E", "D"].includes(x));
  const seguidos = (ok) => { let n = 0; for (const x of f) { if (!ok(x)) break; n++; } return n; };
  return { n: f.length, vitorias: seguidos((x) => x === "V"), semPerder: seguidos((x) => x !== "D"), derrotas: seguidos((x) => x === "D"), semGanhar: seguidos((x) => x !== "V") };
}

// o que as notícias de uma equipa dizem que pode dar título
const PISTAS = [
  { id: "treinador", re: /(novo|nova) treinador|chicotada|(despedid|demitid|demite|despede|rescind|deixa o comando|saida)[^.]*(treinador|tecnico)|(treinador|tecnico)[^.]*(despedid|demitid|de saida|apresentad|substitu)|interino/ },
  { id: "lesoes", re: /\bles(ao|oes|ionad)|baixas?\b[^.]*(jogo|peso|equipa|onze)|falha (o jogo|a rececao|a deslocacao|o derbi|o classico)|(boletim|departamento) (clinico|medico)|\bcirurgia/ },
  { id: "contestacao", re: /contesta|assobi|lencos brancos|protest|em crise|\bcrise\b/ },
  { id: "aniversario", re: /aniversari|centenari|\bfaz \d+ anos|parabens/ },
  { id: "reforco", re: /\breforc[oa]\b|contrata(do|cao)?\b|assina (por|ate|contrato)|oficializ|\breforcos\b/ },
];
export function pistasDasNoticias(noticias = []) {
  const out = new Map();
  for (const n of noticias) {
    const t = norm(n?.t);
    const p = t && PISTAS.find((x) => x.re.test(t));
    if (p && !out.has(p.id)) out.set(p.id, { id: p.id, noticia: n.t });
  }
  return [...out.values()];
}

// o favorito («casa», «fora» ou null) e se é a tabela que o diz
export function favorito(ficha, tabela, equipas) {
  const g = { casa: GRANDES.has(ficha?.casa?.clube?.nome), fora: GRANDES.has(ficha?.fora?.clube?.nome) };
  const c = tabela?.casa, f = tabela?.fora;
  if (c?.pos && f?.pos && (c.j ?? 9) >= 4 && (f.j ?? 9) >= 4) {
    const longe = Math.abs(c.pos - f.pos) >= Math.max(5, Math.round((equipas || 18) / 3)) || (c.pts != null && f.pts != null && Math.abs(c.pts - f.pts) >= 10);
    if (longe) {
      const lado = c.pos < f.pos ? "casa" : "fora", outro = lado === "casa" ? "fora" : "casa";
      return g[outro] && !g[lado] ? null : lado; // um grande em má posição não é um «tomba-gigantes»
    }
  }
  if (g.casa === g.fora) return null;
  const lado = g.casa ? "casa" : "fora", outro = g.casa ? "fora" : "casa";
  return FORTES.has(ficha?.[outro]?.clube?.nome) ? null : lado;
}

// tudo o que se sabe do jogo, pronto para os títulos (e para o pedido à IA)
export function leitura(ficha, jogo = {}, contexto = {}, agora = Date.now()) {
  if (!ficha?.casa || !ficha?.fora) return null;
  const ts = jogo.inicio || agora;
  const E = { casa: equipa(ficha.casa), fora: equipa(ficha.fora) };
  const est = E.casa.estadio;
  const cidadeCasa = emCidade(E.casa.cidade);
  const mesmaCidade = !!cidadeCasa && norm(tirar(E.casa.cidade)) === norm(tirar(E.fora.cidade));
  const tipo = tipoDaProva(jogo.comp || ficha.prova?.nome, ts);
  const paises = (ficha.paises || []).map((p) => p.n);
  const tabela = contexto.tabela?.casa?.pos && contexto.tabela?.fora?.pos ? contexto.tabela : null;
  return {
    E, est, cidadeCasa, mesmaCidade, tipo, mod: ficha.mod || "futebol", tabela, equipas: contexto.equipas || null,
    onde: est ? est.no : cidadeCasa || "", noite: !!jogo.inicio && !jogo.semHora && emLisboa(ts).hora >= 18,
    derbi: ["dérbi", "clássico"].find((t) => ficha.termos?.[0] === t) || null,
    tresPontos: tipo === "liga" && TRES_PONTOS.has(ficha.mod || "futebol"),
    dia: emLisboa(ts).dia, epocas: epocasDoJogo(ts, paises), paises, temas: contexto.noticias?.atualidade || [],
    series: { casa: seriesDe(contexto.forma?.casa), fora: seriesDe(contexto.forma?.fora) },
    favorito: favorito(ficha, tabela, contexto.equipas),
    pistas: { casa: pistasDasNoticias(contexto.noticias?.casa), fora: pistasDasNoticias(contexto.noticias?.fora) },
  };
}

/* ───── os títulos de cada desfecho ───── */
// junta títulos a uma lista, cada um com o que o inspirou (a etiqueta que aparece ao lado)
function caderno() {
  const lista = [];
  const por = (tag, nome) => (...ts) => {
    for (const x of ts) {
      if (!x) continue;
      const t = limpo(typeof x === "string" ? x : x.t);
      if (t.length <= MAX_TITULO && !lista.some((y) => y.t === t)) lista.push({ t, tag, nome, ...(x.porque ? { porque: x.porque } : {}) });
    }
  };
  return { lista, por };
}
// os títulos feitos com o contexto «x»; os que passam do tamanho por causa do nome do estádio fazem-se com a cidade
function aCaber(x, fazer) {
  const longos = fazer(x), curtos = fazer(x.curto || x);
  const tam = (t) => limpo(typeof t === "string" ? t : t?.t || "").length;
  return longos.map((t, i) => (t && tam(t) > MAX_TITULO ? curtos[i] : t));
}
// (as equipas das ligas norte-americanas já têm a alcunha como nome: «Lakers»)
const apelido = (e) => (e.nome.pl ? null : e.alcunhas[0] || null);
const alc = (e) => apelido(e) || e.nome;

// o que as épocas do ano precisam de saber, com o vencedor «w» ("casa", "fora" ou null no empate)
function paraEpoca(d, w) {
  const l = w === "casa" ? "fora" : "casa";
  const W = d.E[w || "casa"], L = d.E[l];
  const x = {
    W: W.nome, L: L.nome, Wa: alc(W), La: alc(L), H: d.E.casa.nome, A: d.E.fora.nome, Ha: alc(d.E.casa), Aa: alc(d.E.fora),
    onde: d.onde, palco: d.est, ondeL: l === "casa" ? "em casa" : d.onde || "fora", foraDeCasa: w === "fora", noite: d.noite, dia: d.dia, tresPontos: d.tresPontos,
  };
  return { ...x, curto: { ...x, onde: d.cidadeCasa || x.onde, ondeL: l === "casa" ? "em casa" : d.cidadeCasa || x.ondeL } };
}

function doVencedor(d, w) {
  const l = w === "casa" ? "fora" : "casa";
  const W = d.E[w].nome, L = d.E[l].nome, Wa = apelido(d.E[w]), La = apelido(d.E[l]);
  const s = d.series[w], tw = d.tabela?.[w], tl = d.tabela?.[l];
  const { lista, por } = caderno();
  const x = paraEpoca(d, w);
  for (const e of d.epocas) por("epoca", e.nome)(...aCaber(x, (y) => e.vence(y)));
  for (const t of d.temas) por("atualidade", t.nome)(...aCaber(x, (y) => titulosDoTema(t, "vence", y, d.paises)));

  const forma = por("forma", "forma");
  if (s.vitorias >= 2) forma(s.vitorias < s.n ? `${v(W, "não para", "não param")}: ${ordF(s.vitorias + 1)} vitória seguida` : null, `${v(W, "soma e segue", "somam e seguem")}: mais uma vitória`, Wa && `${v(Wa, "embala", "embalam")} de vez`);
  else if (s.semPerder >= 4) forma(`${v(W, "continua", "continuam")} sem perder`, `Invencibilidade para durar: ${v(W, "vence", "vencem")} ${L.t}`);
  if (s.semGanhar >= 3) forma(`Fim do jejum: ${v(W, "volta", "voltam")} a vencer`, `${v(W, "respira", "respiram")} fundo: acabou a seca de vitórias`, s.semGanhar < s.n && `${v(W, "põe", "põem")} fim a ${num(s.semGanhar)} jogos sem vencer`);
  else if (s.derrotas >= 1 && s.n > 1) forma(`${v(W, "dá", "dão")} resposta à última derrota`, `Remédio santo: ${v(W, "vence", "vencem")} e ${W.pl ? "curam" : "cura"} as feridas`);

  if (d.tipo === "liga" && tw && tl) {
    const tab = por("tabela", "classificação");
    if (tl.pos === 1) tab(`${v(W, "derruba", "derrubam")} o líder ${L.t}`, `Há luta no topo: ${v(W, "vence", "vencem")} o líder`);
    if (tw.pos === 1) tab(`Passo de líder: ${v(W, "vence", "vencem")} ${L.t}`, `${v(W, "veste", "vestem")} o fato de líder`);
    if (d.tresPontos && tw.pos > tl.pos && tw.pts != null && tl.pts != null) {
      if (tw.pts + 3 > tl.pts) tab(`${v(W, "ultrapassa", "ultrapassam")} ${L.o} na tabela`, `Pisca para a esquerda: ${v(W, "deixa", "deixam")} ${L.o} para trás`);
      else if (tw.pts + 3 === tl.pts) tab(`${v(W, "apanha", "apanham")} ${L.o} na tabela`);
    }
    if (d.equipas >= 10 && tw.pos >= d.equipas - 2) tab(`Balão de oxigénio: ${v(W, "vence", "vencem")} ${L.t}`, `${v(W, "agarra-se", "agarram-se")} à vida na luta pela permanência`);
    else if (tw.pos > 1 && tw.pos <= 4 && tl.pos !== 1) tab(`${v(W, "não larga", "não largam")} a perseguição ao topo`);
  }
  if (d.tipo === "taca") por("tabela", "taça")(`Cheira a taça: ${v(W, "vence", "vencem")} ${L.t}`, `Sonho da Taça sorri ${W.a}`);

  if (d.favorito === l) por("surpresa", "surpresa")(
    `Tomba-gigantes ${d.onde || "em campo"}: ${v(W, "vence", "vencem")} ${L.t}`,
    `David volta a vencer Golias: ${v(W, "derruba", "derrubam")} ${L.t}`,
    `Ninguém apostava nisto: ${v(W, "vence", "vencem")} ${L.t}`,
    Wa && `${v(Wa, "rasga", "rasgam")} o guião e ${Wa.pl ? "vencem" : "vence"} ${L.t}`,
    `Terramoto ${d.onde || "na jornada"}: ${v(W, "faz", "fazem")} cair ${L.o}`,
  );
  if (d.favorito === w) por("surpresa", "favorito")(
    `Sem surpresas: ${v(W, "vence", "vencem")} ${L.t}`,
    `${v(W, "faz", "fazem")} valer o favoritismo`,
    `${v(W, "cumpre", "cumprem")} a obrigação e ${W.pl ? "seguem" : "segue"} caminho`,
  );
  if (d.derbi) por("derbi", d.derbi)(`${cap(d.derbi)} com dono: ${W.t}`, `${v(W, "manda", "mandam")} no ${d.derbi}`, d.mesmaCidade && `A cidade tem dono: ${W.t}`);

  const N = { treinador: `Treinador muda, vento também: ${v(W, "vence", "vencem")} ${L.t}`, lesoes: `Com baixas e sem desculpas: ${v(W, "vence", "vencem")} ${L.t}`,
    contestacao: `${v(W, "cala", "calam")} a contestação com uma vitória`, aniversario: `Parabéns a você: ${v(W, "vence", "vencem")} em dias de festa`, reforco: `Melhor reforço é a vitória: ${v(W, "supera", "superam")} ${L.t}` };
  por("noticias", "notícias")(...d.pistas[w].map((p) => ({ t: N[p.id], porque: p.noticia })));

  const palco = por("palco", "palco");
  if (w === "fora") palco(d.est && `${v(W, "cala", "calam")} ${d.est.o}`, !d.mesmaCidade && d.cidadeCasa && `${v(W, "sai", "saem")} ${deCidade(d.cidadeCasa)} a sorrir`, Wa && `${v(Wa, "faz", "fazem")} a festa em casa alheia`);
  else palco(d.est && `${cap(d.est.t)} em festa: ${v(W, "vence", "vencem")} ${L.t}`, d.est && `${v(W, "impõe", "impõem")} a lei ${d.est.no}`, `Em casa ${W.pl ? "mandam" : "manda"} ${W.t}`);
  por("geral", "geral")(
    Wa && La && `${v(Wa, "supera", "superam")} ${La.t}`,
    `Missão cumprida: ${v(W, "vence", "vencem")} ${L.t}`,
    `${v(W, "vence", "vencem")} ${L.t} e ${W.pl ? "ganham" : "ganha"} novo fôlego`,
  );
  return lista;
}

function doVencido(d, l) {
  const w = l === "casa" ? "fora" : "casa";
  const W = d.E[w].nome, L = d.E[l].nome, La = apelido(d.E[l]);
  const s = d.series[l], tw = d.tabela?.[w], tl = d.tabela?.[l];
  const { lista, por } = caderno();
  const x = paraEpoca(d, w);
  for (const e of d.epocas) por("epoca", e.nome)(...aCaber(x, (y) => e.perde(y)));
  for (const t of d.temas) por("atualidade", t.nome)(...aCaber(x, (y) => titulosDoTema(t, "perde", y, d.paises)));

  const forma = por("forma", "forma");
  if (s.vitorias >= 3) forma(s.vitorias < s.n ? `Acabou-se a série: ${v(L, "cai", "caem")} depois de ${num(s.vitorias)} vitórias seguidas` : `Acabou-se o embalo: ${v(L, "volta", "voltam")} a perder`);
  else if (s.semPerder >= 4) forma(`Caiu a invencibilidade: ${v(L, "perde", "perdem")} ${x.ondeL}`, `${v(L, "volta", "voltam")} a conhecer o sabor da derrota`);
  if (s.derrotas >= 2) forma(s.derrotas < s.n && `${v(L, "continua", "continuam")} em queda livre: ${ordF(s.derrotas + 1)} derrota seguida`, `Crise sem fim à vista: ${v(L, "perde", "perdem")} outra vez`);
  else if (s.semGanhar >= 3) forma(`Vitória continua fugida: ${v(L, "perde", "perdem")} ${x.ondeL}`, `Jejum prolongado ${L.para}`);

  if (d.tipo === "liga" && tw && tl) {
    const tab = por("tabela", "classificação");
    if (tl.pos === 1) tab(`Líder escorrega: ${v(L, "perde", "perdem")} ${x.ondeL}`, `Abanão no topo: ${v(L, "cai", "caem")} ${W.com}`);
    if (d.equipas >= 10 && tl.pos >= d.equipas - 2) tab(`Aflição na cauda da tabela: ${v(L, "perde", "perdem")} ${x.ondeL}`, `Luz vermelha: ${v(L, "afunda-se", "afundam-se")} na tabela`);
    if (d.tresPontos && tl.pos > tw.pos && tl.pts != null && tw.pts != null && tl.pts + 3 >= tw.pts) tab(`Fuga na tabela: ${v(L, "perde", "perdem")} ${W.com}`, `${v(L, "falha", "falham")} a aproximação ${W.a}`);
    if (tl.pos > 1 && tl.pos <= 4) tab(`${v(L, "perde", "perdem")} terreno na luta pelo topo`);
  }
  if (d.tipo === "taca") por("tabela", "taça")(`Taça amarga ${L.para}`);

  if (d.favorito === l) por("surpresa", "surpresa")(
    `Balde de água fria: ${v(L, "perde", "perdem")} ${x.ondeL}`,
    `Favoritismo não entrou em campo: ${v(L, "cai", "caem")} ${W.com}`,
    `${v(L, "tropeça", "tropeçam")} onde ninguém esperava`,
    `Escândalo ${d.onde || "em campo"}: ${v(L, "perde", "perdem")} ${W.com}`,
  );
  if (d.favorito === w) por("surpresa", "favorito")(
    `Não houve milagre: ${v(L, "perde", "perdem")} ${W.com}`,
    `Montanha demasiado alta ${L.para}`,
    La && `${v(La, "cai", "caem")} com honra frente ${W.a}`,
  );
  if (d.derbi) por("derbi", d.derbi)(`${v(L, "perde", "perdem")} o ${d.derbi} e a festa`, `${cap(d.derbi)} de má memória ${L.para}`);

  const N = { treinador: `Muda o banco, não muda a sorte: ${v(L, "perde", "perdem")} ${x.ondeL}`, lesoes: `${v(L, "paga", "pagam")} a fatura das baixas`,
    contestacao: `Contestação sobe de tom: ${v(L, "perde", "perdem")} ${x.ondeL}`, aniversario: `Festa estragada: ${v(L, "perde", "perdem")} ${x.ondeL}`, reforco: `Nem os reforços valem: ${v(L, "perde", "perdem")} ${x.ondeL}` };
  por("noticias", "notícias")(...d.pistas[l].map((p) => ({ t: N[p.id], porque: p.noticia })));

  const palco = por("palco", "palco");
  if (l === "casa") palco(`${v(L, "tropeça", "tropeçam")} em casa`, d.est && `Silêncio ${d.est.no}: ${v(L, "perde", "perdem")} ${W.com}`);
  else palco(!d.mesmaCidade && d.cidadeCasa && `${v(L, "sai", "saem")} ${deCidade(d.cidadeCasa)} de mãos vazias`, d.est && `${v(L, "não passa", "não passam")} ${d.est.no}`);
  por("geral", "geral")(La && `${La.t} de cabeça baixa`, `${v(L, "sai", "saem")} de mãos a abanar`, `${d.noite ? "Noite" : "Dia"} para esquecer: ${v(L, "perde", "perdem")} ${W.com}`);
  return lista;
}

function doEmpate(d) {
  const H = d.E.casa.nome, A = d.E.fora.nome, Ha = apelido(d.E.casa), Aa = apelido(d.E.fora);
  const g = caderno(), c = caderno(), f = caderno();
  const x = paraEpoca(d, null);
  for (const e of d.epocas) {
    g.por("epoca", e.nome)(...aCaber(x, (y) => e.empata(y)));
    if (e.empataCasa) c.por("epoca", e.nome)(...e.empataCasa(x));
    if (e.empataFora) f.por("epoca", e.nome)(...e.empataFora(x));
  }
  for (const t of d.temas) g.por("atualidade", t.nome)(...aCaber(x, (y) => titulosDoTema(t, "empata", y, d.paises)));
  if (d.derbi) g.por("derbi", d.derbi)(`${cap(d.derbi)} sem dono: ${H.t} e ${A.t} empatam`);
  if (d.tipo === "liga" && d.tabela) {
    const dif = Math.abs((d.tabela.casa.pts ?? 99) - (d.tabela.fora.pts ?? 0));
    if (Math.max(d.tabela.casa.pos, d.tabela.fora.pos) <= 4) g.por("tabela", "classificação")(`Topo em banho-maria: ${H.t} e ${A.t} empatam`);
    if (d.tabela.casa.pts != null && dif === 0) g.por("tabela", "classificação")(`Nem a tabela os separa: ${H.t} e ${A.t} empatam`);
    if (d.equipas >= 10 && Math.min(d.tabela.casa.pos, d.tabela.fora.pos) >= d.equipas - 4) g.por("tabela", "classificação")(`Aflitos de braço dado: ${H.t} e ${A.t} empatam`);
  }
  if (d.tipo === "taca") g.por("tabela", "taça")(`Braço de ferro na Taça: ${H.t} e ${A.t} empatam`);
  g.por("palco", "palco")(d.onde && `${d.tresPontos ? "Pontos repartidos" : "Tudo igual"} ${d.onde}`, d.onde && `Ninguém manda ${d.onde}`);
  g.por("geral", "geral")(
    `Ninguém ri, ninguém chora: ${H.t} e ${A.t} empatam`, Ha && Aa && `${Ha.t} e ${Aa.t} anulam-se`, `Braço de ferro sem vencedor entre ${H.t} e ${A.t}`,
  );
  for (const [lado, cad] of [["casa", c], ["fora", f]]) {
    const outro = lado === "casa" ? "fora" : "casa";
    const E = d.E[lado].nome, O = d.E[outro].nome, s = d.series[lado], t = d.tabela?.[lado];
    if (d.favorito === lado) cad.por("surpresa", "surpresa")(`Empate com sabor a derrota ${E.para}`, `${v(E, "marca passo", "marcam passo")} frente ${O.a}`);
    if (d.favorito === outro) cad.por("surpresa", "surpresa")(`${v(E, "trava", "travam")} ${O.t}: empate com sabor a vitória`, `${v(E, "faz", "fazem")} frente ${O.a}`);
    if (s.vitorias >= 3) cad.por("forma", "forma")(`Travão na série de vitórias: ${v(E, "empata", "empatam")} ${O.com}`);
    else if (s.semPerder >= 4) cad.por("forma", "forma")(`${v(E, "continua", "continuam")} sem perder`);
    if (s.semGanhar >= 3) cad.por("forma", "forma")(`${v(E, "continua", "continuam")} sem vencer`, s.semGanhar < s.n && `Já lá vão ${num(s.semGanhar + 1)}: ${v(E, "continua", "continuam")} sem vencer`);
    if (s.derrotas >= 2) cad.por("forma", "forma")(`${v(E, "estanca", "estancam")} a sangria com um empate`);
    if (d.tipo === "liga" && t?.pos === 1) cad.por("tabela", "classificação")(`Líder a meio gás: ${v(E, "empata", "empatam")} ${O.com}`);
    if (d.tipo === "liga" && t && d.equipas >= 10 && t.pos >= d.equipas - 2) cad.por("tabela", "classificação")(`Um ponto na luta pela vida: ${v(E, "empata", "empatam")} ${O.com}`);
    cad.por("palco", "palco")(...(lado === "casa"
      ? [d.tresPontos ? `${v(E, "deixa", "deixam")} pontos em casa` : `${v(E, "não desfaz", "não desfazem")} a igualdade em casa`]
      : [`${v(E, "arranca", "arrancam")} um empate ${d.onde || "fora de casa"}`, !d.mesmaCidade && d.tresPontos && d.cidadeCasa && `${v(E, "traz", "trazem")} um ponto ${deCidade(d.cidadeCasa)}`]));
  }
  return { geral: g.lista, casa: c.lista, fora: f.lista };
}

/* ───── a escolha ───── */
// até «quantos» títulos: primeiro os da época do ano e os da atualidade (dois de cada), depois um de cada assunto; «volta» («Outras ideias») anda
// para a frente dentro de cada assunto, até os ter mostrado todos
const COTA = [["epoca", 2], ["atualidade", 2], ["noticias", 1], ["surpresa", 1], ["tabela", 1], ["forma", 1], ["derbi", 1], ["palco", 1], ["geral", 1]];
export function escolher(lista, chave = "", volta = 0, quantos = 7) {
  const out = [], sobras = [];
  for (const [tag, cota] of COTA) {
    const g = baralhar(lista.filter((x) => x.tag === tag), `${chave}|${tag}`);
    const r = g.length ? (volta * cota) % g.length : 0;
    const rodada = [...g.slice(r), ...g.slice(0, r)];
    out.push(...rodada.slice(0, cota));
    sobras.push(...rodada.slice(cota));
  }
  return [...out, ...sobras].slice(0, quantos);
}

// os três desfechos do jogo, cada um com os títulos do lado de cada equipa:
// [{ id: "casa" | "empate" | "fora", nome, lados: [{ id, nome, papel, titulos: [{ t, tag, nome, porque }] }] }]
export function cenariosDoJogo(ficha, jogo = {}, contexto = {}, { volta = 0, agora = Date.now(), quantos = 7 } = {}) {
  const d = leitura(ficha, jogo, contexto, agora);
  if (!d) return [];
  const n = { casa: d.E.casa.nome, fora: d.E.fora.nome };
  const chave = `${n.casa.t}|${n.fora.t}`;
  const ganha = (w) => {
    const l = w === "casa" ? "fora" : "casa";
    return {
      id: w, nome: v(n[w], "vence", "vencem"),
      lados: [
        { id: w, nome: n[w].t, papel: "vitória", titulos: escolher(doVencedor(d, w), `${chave}|v${w}`, volta, quantos) },
        { id: l, nome: n[l].t, papel: "derrota", titulos: escolher(doVencido(d, l), `${chave}|d${l}`, volta, quantos) },
      ],
    };
  };
  const out = [ganha("casa")];
  if (!SEM_EMPATE.has(d.mod)) {
    const e = doEmpate(d);
    out.push({
      id: "empate", nome: "Empate",
      lados: [
        { id: "geral", nome: "As duas equipas", papel: "empate", titulos: escolher(e.geral, `${chave}|e`, volta, quantos) },
        { id: "casa", nome: n.casa.t, papel: "empate", titulos: escolher(e.casa, `${chave}|ec`, volta, 3) },
        { id: "fora", nome: n.fora.t, papel: "empate", titulos: escolher(e.fora, `${chave}|ef`, volta, 3) },
      ],
    });
  }
  out.push(ganha("fora"));
  return out;
}

// depois do jogo: os títulos da época do ano e da atualidade («temas») que servem ao resultado que houve (juntam-se às
// sugestões normais)
export function titulosDaEpoca(ficha, jogo = {}, { volta = 0, agora = Date.now(), quantos = 4, temas = [] } = {}) {
  const hs = Number(jogo.hs), as = Number(jogo.as);
  if (jogo.vivo || jogo.hs == null || jogo.as == null || Number.isNaN(hs) || Number.isNaN(as)) return [];
  const d = leitura(ficha, jogo, { noticias: { atualidade: temas } }, agora);
  if (!d || !(d.epocas.length || temas.length)) return [];
  const so = (l) => l.filter((x) => x.tag === "epoca" || x.tag === "atualidade");
  const w = hs === as ? null : hs > as ? "casa" : "fora";
  const lista = w ? [...so(doVencedor(d, w)), ...so(doVencido(d, w === "casa" ? "fora" : "casa"))] : so(doEmpate(d).geral);
  const g = baralhar(lista, `${ficha.casa.nome}|${ficha.fora.nome}|${hs}|${as}`);
  const r = g.length ? (volta * quantos) % g.length : 0;
  return [...g.slice(r), ...g.slice(0, r)].slice(0, quantos);
}
