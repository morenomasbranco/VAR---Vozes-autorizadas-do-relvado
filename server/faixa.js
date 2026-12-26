// A faixa do topo do site: os jogos que ainda vão começar hoje e os de amanhã (dias de Lisboa), com a hora, os emblemas, a
// competição e o canal. Os que já começaram saem daqui e aparecem nos «Jogos a decorrer». Junta quatro sítios:
// - a agenda da ESPN (as ligas do ligas.json) e os jogos de Portugal (server/pt), que o site já tem;
// - outras ligas da ESPN (TELEVISAO), lidas de três em três horas: dão a competição e os emblemas aos jogos da televisão que
//   não são das ligas do site (o Championship, a liga escocesa, a Champions asiática…);
// - a grelha de televisão do zerozero, que diz o canal.
// Entram os jogos com transmissão e, mesmo sem ela, os das ligas de futebol que o site segue e os das provas nacionais de
// Portugal. Os das distritais vêm à parte (distritais()), para a secção delas.
import { norm, slug, sleep, formatador } from "./util.js";
import { normalizeEvent } from "./sources/espn.js";
import { diasComJogos } from "./agenda.js";
import { palavras, simil, notaEquipa, modDaMarca } from "./sources/zapping.js";
import { paisDaLiga } from "./teams.js";

const ESPN = `${process.env.ESPN_BASE || "https://site.api.espn.com/apis/site/v2/sports"}/soccer`;
// as provas que costumam dar na televisão em Portugal e que não estão no ligas.json (endereço na ESPN, nome). Uma a uma: o
// quadro com o mundo inteiro (/soccer/all) tem quase 1 MB e nunca chegava a tempo ao servidor
export const TELEVISAO = [
  ["eng.2", "Championship"], ["eng.3", "League One"], ["eng.fa", "Taça de Inglaterra"], ["eng.league_cup", "Taça da Liga inglesa"],
  ["eng.w.1", "Liga inglesa feminina"], ["sco.1", "Liga escocesa"], ["sco.tennents", "Taça da Escócia"], ["sco.cis", "Taça da Liga escocesa"],
  ["esp.2", "LaLiga 2"], ["esp.copa_del_rey", "Taça do Rei"], ["esp.w.1", "Liga F"], ["ita.2", "Serie B"], ["ita.coppa_italia", "Taça de Itália"],
  ["ger.2", "2. Bundesliga"], ["ger.dfb_pokal", "Taça da Alemanha"], ["fra.2", "Ligue 2"], ["fra.coupe_de_france", "Taça de França"],
  ["ned.cup", "Taça dos Países Baixos"], ["bel.1", "Liga belga"], ["gre.1", "Liga grega"], ["aut.1", "Liga austríaca"],
  ["den.1", "Liga dinamarquesa"], ["arg.1", "Liga argentina"], ["mex.1", "Liga MX"], ["bra.2", "Série B do Brasil"],
  ["bra.copa_do_brazil", "Taça do Brasil"], ["bra.camp.paulista", "Campeonato Paulista"], ["bra.camp.carioca", "Campeonato Carioca"],
  ["conmebol.libertadores", "Taça Libertadores"], ["conmebol.sudamericana", "Taça Sul-Americana"], ["conmebol.recopa", "Recopa Sul-Americana"],
  ["conmebol.america", "Copa América"], ["usa.nwsl", "NWSL"], ["ksa.kings.cup", "Taça do Rei saudita"], ["afc.champions", "Champions asiática"],
  ["afc.cup", "Champions asiática 2"], ["afc.asian.cup", "Taça Asiática"], ["caf.champions", "Champions africana"], ["caf.nations", "CAN"],
  ["fifa.intercontinental_cup", "Taça Intercontinental"], ["fifa.cwc", "Mundial de Clubes"], ["fifa.world", "Mundial"],
  ["fifa.wwc", "Mundial feminino"], ["fifa.worldq.conmebol", "Mundial (qualificação)"], ["uefa.champions_qual", "Liga dos Campeões (qualificação)"],
  ["uefa.europa_qual", "Liga Europa (qualificação)"], ["uefa.europa.conf_qual", "Liga Conferência (qualificação)"], ["uefa.euro", "Europeu"],
  ["uefa.euroq", "Europeu (qualificação)"], ["uefa.euro_u21", "Europeu Sub-21"], ["uefa.weuro", "Europeu feminino"],
  ["uefa.w.nations", "Liga das Nações feminina"], ["club.friendly", "Particular"],
];
const RELER = 3 * 3600e3;
const CACHE = 60e3;
const POR_DIA = 120; // jogos por dia, no máximo (num domingo há centenas nas distritais)
const H = 3600e3;

export const diaLisboa = (ts) => formatador("en-CA", { timeZone: "Europe/Lisbon" }).format(new Date(ts));
// hoje e amanhã em Lisboa (de meio-dia em meio-dia, para a mudança da hora não saltar um dia)
export const doisDias = (agora) => { const hoje = diaLisboa(agora); return [hoje, diaLisboa(Date.parse(`${hoje}T12:00Z`) + 24 * H)]; };

// as provas nacionais que entram mesmo sem canal, com o nome da liga no ligas.json (para o filtro das ligas do site)
const NACIONAIS = [
  [/^(liga portugal 2|liga 2|segunda liga|ii liga)/, "Liga 2"],
  [/^(primeira liga|liga portugal|liga betclic)$/, "Liga Portugal"],
  [/^liga 3/, "Liga 3"], [/^campeonato de portugal/, null], [/^(liga bpi|campeonato nacional feminino)/, "Liga BPI"],
  [/^taca de portugal/, "Taça de Portugal"], [/^taca da liga/, null], [/^supertaca/, "Supertaça"], [/revelacao|next gen/, "Liga Portugal Next Gen"],
];
const nacional = (j) => (j.distrital || (j.mod || "futebol") !== "futebol" ? null : NACIONAIS.find(([re]) => re.test(norm(j.compNome || j.comp))) || null);

const FEM = /\bfem|women|\bwsl\b|nwsl|\bliga (f|bpi)\b|rainha/;
const JOVENS = /\bsub[ -]?\d|\bs\d{2}\b|\bjun(\b|iores|\.)|juvenis|iniciados|\bu-?\d{2}\b/;
const ESCALAO = /\bb\b|\bii\b/;
const marcas = (texto) => { const t = norm(texto); return `${FEM.test(t) ? "f" : ""}${JOVENS.test(t) ? "j" : ""}`; };

// o que se escreve quando só se sabe a modalidade («Futsal Jun.A S19» → «Futsal · Sub-19»)
const NOME_MOD = { futebol: "Futebol", futsal: "Futsal", basquetebol: "Basquetebol", andebol: "Andebol", voleibol: "Voleibol", hoquei_patins: "Hóquei em patins", hoquei_gelo: "Hóquei no gelo", futebol_americano: "Futebol americano" };
export function rotuloDaMarca(q) {
  if (!q) return NOME_MOD.futebol;
  const t = norm(q), mod = modDaMarca(q);
  const so = /^(fem|jun|juv|inic|sub|s\d|u\d|sen|rev)/.test(t);
  const base = mod ? NOME_MOD[mod] : so ? NOME_MOD.futebol : q.replace(/\s+/g, " ").trim().slice(0, 30);
  const sub = t.match(/\b(?:s|sub[ -]?|u-?)(\d{2})\b/)?.[1];
  return [base, FEM.test(t) ? "feminino" : null, sub ? `Sub-${sub}` : /\bjun/.test(t) ? "juniores" : null].filter(Boolean).join(" · ");
}

// «A.F. Viana do Castelo 1ª Divisão (AF Viana do Castelo)» → «1ª Divisão · AF Viana do Castelo»: num cartão pequeno, a divisão
// tem de vir primeiro
export function provaCurta(comp) {
  const [, nome, af] = String(comp || "").match(/^(.+) \((AF [^)]+)\)$/) || [];
  if (!af) return comp || null;
  const terra = af.slice(3).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return `${nome.replace(new RegExp(`^(a\\.? ?f\\.? ?)?${terra}\\s*[-–:]?\\s*`, "i"), "").trim() || nome} · ${af}`;
}

export function createFaixa({ agenda, zapping = () => [], portugal = () => [], diretos = () => [], emblemas = null, logoPt = () => null, log = () => {}, buscar = null } = {}) {
  let outras = []; // jogos por começar das ligas TELEVISAO
  const estado = { jogos: 0, lido: null, falhadas: [], erro: null };
  const cache = new Map();
  const ler = buscar || (async (url) => {
    const r = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(25000) });
    if (!r.ok) throw new Error(`a ESPN respondeu ${r.status}`);
    return r.json();
  });

  // (a ESPN arruma os jogos pela data americana, por isso começa-se no dia de há cinco horas)
  // Devolve as ligas que falharam: dessas fica o que já se sabia, e volta-se a pedi-las daí a pouco
  const porLiga = new Map(); // liga → jogos por começar
  async function lerLigas(agora = Date.now(), ligas = TELEVISAO) {
    const dia = (d) => new Date(agora - 5 * H + d * 24 * H).toISOString().slice(0, 10).replace(/-/g, "");
    const falhadas = [];
    let erro = null;
    for (const liga of ligas) {
      const [end, nome] = liga;
      try {
        // como na agenda: o calendário da liga diz os dias com jogos, e pedem-se só esses (a ESPN não aceita vários de uma vez)
        const quadro = await ler(`${ESPN}/${end}/scoreboard`), eventos = new Map((quadro.events || []).map((e) => [e.id, e]));
        for (const d of diasComJogos(quadro, dia(0), dia(2))) {
          if (!buscar) await sleep(400);
          for (const e of (await ler(`${ESPN}/${end}/scoreboard?dates=${d}`)).events || []) eventos.set(e.id, e);
        }
        const pais = paisDaLiga(`soccer/${end}`)?.replace(/^x-.*/, "") || (end.startsWith("uefa.") ? "eu" : "un");
        porLiga.set(end, [...eventos.values()].map(normalizeEvent).filter((m) => m.state === "pre" && m.start && m.start < agora + 72 * H && m.home && m.away)
          .map((m) => ({ id: `ag:${m.id}`, h: m.home, a: m.away, lh: m.homeLogo || null, la: m.awayLogo || null, comp: nome, mod: "futebol", inicio: m.start, pais })));
      } catch (e) { falhadas.push(liga); erro = e.message; }
      if (!buscar) await sleep(700);
    }
    outras = [...porLiga.values()].flat();
    Object.assign(estado, { jogos: outras.length, lido: Date.now(), falhadas: falhadas.map((l) => l[0]), erro });
    cache.clear();
    return falhadas;
  }

  // o emblema de um clube pelo diretório da ESPN: só quando o nome é mesmo o dele («Benfica de Castelo Branco» não é o
  // Benfica). Fora do futebol, só os clubes portugueses: o Magdeburgo do andebol não é o do futebol
  function emblema(nome, mod) {
    const n = String(nome || "").replace(/\s+B$/, "");
    const t = emblemas?.find?.(n);
    return t?.logo && simil(t.nome, n) >= 0.6 && (mod === "futebol" || t.pais === "pt") ? t.logo : null;
  }
  // por ordem de confiança (o site passa ao seguinte quando uma imagem não abre): a ESPN, o Sofascore, a página do clube
  const logos = (nome, mod, lido) => (/espncdn/.test(lido || "") ? [lido] : [...new Set([emblema(nome, mod), lido, logoPt(nome)].filter(Boolean))]);

  // o mesmo jogo, escrito de duas maneiras: a mesma modalidade e as duas equipas parecidas. À mesma hora aceita-se mais
  // (a grelha escreve «AFS - FC Porto» para o AVS - Porto B); a horas diferentes, as equipas têm de ser mesmo as mesmas
  function nota(t, j) {
    if (t.mod !== j.mod || t.marcas !== j.marcas) return 0;
    const dif = Math.abs(t.inicio - j.inicio), sem = t.semHora || j.semHora;
    if (sem ? diaLisboa(t.inicio) !== diaLisboa(j.inicio) : dif > 3 * H) return 0;
    const h = notaEquipa(t.ph, j.ph), a = notaEquipa(t.pa, j.pa);
    if (h < 0.5 || a < 0.5 || h + a < 1.3) return 0;
    if ((sem || dif > 20 * 60e3) && (h + a < 1.5 || ESCALAO.test(norm(t.h)) !== ESCALAO.test(norm(j.h)) || ESCALAO.test(norm(t.a)) !== ESCALAO.test(norm(j.a)))) return 0;
    return h + a - (sem ? 0.2 : dif / (12 * H));
  }
  const melhor = (t, lista) => {
    let x = null, n = 0;
    for (const j of lista) { const y = nota(t, j); if (y > n) { n = y; x = j; } }
    return x;
  };
  const preparar = (j) => ({ ...j, mod: j.mod || "futebol", ph: palavras(j.h), pa: palavras(j.a), marcas: marcas(`${j.compNome || j.comp || ""} ${j.marca || ""}`) });

  function dentro(j, agora, dias) {
    if (!j.inicio || !dias.includes(diaLisboa(j.inicio))) return false;
    return j.semHora ? j.inicio > agora - 3 * H : j.inicio > agora; // (sem hora marcada, a FPF põe as 15:00)
  }
  const sair = (j) => ({
    id: j.id, h: j.h, a: j.a, lh: j.logosH, la: j.logosA, comp: provaCurta(j.comp) || rotuloDaMarca(j.marca), pais: j.pais || null, mod: j.mod, inicio: j.inicio, dia: diaLisboa(j.inicio),
    ...(j.semHora ? { semHora: true } : {}), ...(j.liga ? { liga: j.liga } : {}), ...(j.tv ? { tv: j.tv } : {}),
  });
  const porHora = (a, b) => (a.dia < b.dia ? -1 : a.dia > b.dia ? 1 : !!a.semHora - !!b.semHora || a.inicio - b.inicio);
  // no máximo POR_DIA em cada dia; «mais» diz quantos ficaram de fora
  function cortar(lista) {
    const n = {}, mais = {}, jogos = [];
    for (const j of lista.sort(porHora)) { n[j.dia] = (n[j.dia] || 0) + 1; if (n[j.dia] <= POR_DIA) jogos.push(j); else mais[j.dia] = n[j.dia] - POR_DIA; }
    return { jogos, mais };
  }
  const guardado = (chave, agora, fazer) => {
    const g = cache.get(chave);
    if (g && agora >= g.ts && agora - g.ts < CACHE) return g.r;
    const r = fazer();
    if (cache.size > 60) cache.clear();
    cache.set(chave, { ts: agora, r });
    return r;
  };
  const canal = (t) => ({ canal: t.canal, nome: t.nome, logo: t.logo || null, cor: t.cor || null });

  const jogos = (agora = Date.now()) => guardado("geral", agora, () => {
    const dias = doisDias(agora), lista = [];
    const entra = (l) => l.filter((j) => dentro(j, agora, dias)).map(preparar);
    for (const j of entra(agenda.daEspn())) lista.push({ ...j, liga: slug(j.comp), segue: j.mod === "futebol" });
    const pt = entra(portugal(2, agora));
    for (const j of pt) {
      const nac = nacional(j), igual = nac ? melhor(j, lista) : null;
      if (igual) continue; // a Liga Portugal e a Taça também vêm da ESPN
      lista.push({ ...j, segue: !!nac, ...(nac?.[1] ? { liga: slug(nac[1]) } : {}) });
    }
    const ids = new Set(lista.map((j) => j.id));
    for (const j of entra(outras)) if (!ids.has(j.id)) lista.push({ ...j, segue: false });
    for (const t of zapping()) {
      const mod = modDaMarca(t.qualificador) || (/^(fem|jun|juv|inic|sub|s\d|rev)/.test(norm(t.qualificador)) ? "futebol" : `outra:${norm(t.qualificador)}`);
      const x = { id: `tv:${norm(t.casa)}|${norm(t.fora)}|${t.inicio}`, h: t.casa, a: t.fora, comp: null, marca: t.qualificador, mod, pais: null, inicio: t.inicio };
      if (!dentro(x, agora, dias)) continue;
      const p = preparar(x), j = melhor(p, lista);
      if (j) { j.tv ||= canal(t); if (j.semHora) { j.inicio = t.inicio; j.semHora = false; } } else lista.push({ ...p, tv: canal(t) });
    }
    return cortar(lista.filter((j) => j.tv || j.segue).map((j) => sair({ ...j, logosH: logos(j.h, j.mod, j.lh), logosA: logos(j.a, j.mod, j.la) })));
  });

  // os jogos das distritais (todos, com ou sem transmissão), só da associação e da competição pedidas. O canal vem da grelha
  // de televisão ou das transmissões marcadas nos canais de YouTube das associações, quando o título traz as duas equipas
  const distritais = ({ org = null, comp = null } = {}, agora = Date.now()) => guardado(`d|${org || ""}|${comp || ""}`, agora, () => {
    const dias = doisDias(agora);
    const lista = portugal(2, agora).filter((j) => j.distrital && (!org || j.org === org) && (!comp || j.compId === comp) && dentro(j, agora, dias)).map(preparar);
    for (const t of zapping()) {
      const mod = modDaMarca(t.qualificador);
      if (!mod || t.inicio <= agora) continue;
      const j = melhor(preparar({ h: t.casa, a: t.fora, marca: t.qualificador, mod, inicio: t.inicio }), lista);
      if (j) j.tv ||= canal(t);
    }
    for (const v of diretos()) {
      if (!v.inicio || v.inicio < agora - H) continue;
      const titulo = palavras(v.titulo);
      const j = lista.find((x) => !x.tv && Math.abs(x.inicio - v.inicio) <= (x.semHora ? 12 : 1) * H && [x.ph, x.pa].every((p) => p.some((w) => w.length >= 4) && p.every((w) => titulo.includes(w))));
      if (j) j.tv = { canal: v.canal || "YouTube", nome: "YouTube", logo: "https://www.google.com/s2/favicons?domain=youtube.com&sz=64", cor: "#FF0000", url: v.url };
    }
    return cortar(lista.map((j) => sair({ ...j, logosH: [j.lh, logoPt(j.h, j.org)].filter(Boolean).slice(0, 2), logosA: [j.la, logoPt(j.a, j.org)].filter(Boolean).slice(0, 2) })));
  });

  async function start() {
    await sleep(40e3); // no primeiro minuto o servidor está a ler tudo ao mesmo tempo
    for (let ligas = TELEVISAO, n = 0; ;) {
      ligas = await lerLigas(Date.now(), ligas);
      if (ligas.length) log(`[Faixa] ${ligas.length} ligas da ESPN por ler: ${estado.erro}`);
      if (ligas.length && n < 5) { await sleep(2 ** n++ * 60e3); continue; } // só as que falharam: 1, 2, 4… minutos
      await sleep(RELER);
      ligas = TELEVISAO; n = 0;
    }
  }
  return { jogos, distritais, lerLigas, start, estado: () => ({ ...estado }) };
}
