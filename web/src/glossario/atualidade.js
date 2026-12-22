// Preparar jogo › a atualidade do país e do mundo que pode dar título: uma tempestade com nome, uma greve, um apagão,
// eleições, a lotaria do Natal… Dos títulos dos jornais generalistas (server/atualidade.js) tiram-se os temas de que se
// está a falar agora: um tema só conta com notícias de pelo menos dois jornais nos últimos dois dias, e sai sozinho
// quando se deixa de falar dele (a tempestade da semana passada já não serve).
// Bom gosto: um tema com mortos, feridos ou desaparecidos não dá títulos, e as notícias de guerras, crimes e doenças
// nem chegam a ser vistas.
import { norm } from "./pesquisa.js";
import { v } from "./titulos.js";

export const HORAS_ATUAL = 48;
// notícias com que não se brinca
const SENSIVEL = /\bmort(e|es|o|os|a|as|al|ais)\b|\bmorr|\bmata(r|m|do|da|dos|das|ram)?\b|vitima|\bferid|desaparecid|homicid|assassin|\bcorpo\b|\bobito|\bluto\b|funeral|violacao|violador|\babus|agress|agredi|\bguerra|\bataque|atentad|terroris|bombarde|missil|misseis|\bdrones?\b|refen|refem|ucrania|\bgaza\b|israel|hamas|suicid|\bcancro|doenca|\bacidente|despist|colisao|naufrag|explos|afog|\bfac(a|ada)|tiros?\b|tirote|baleado|esfaque|violencia|trafic|\bdroga|racis|xenof|pedofil|raptad|rapto|sequestr|\bpris(ao|oes)\b|detid[oa]|crianca|bebe\b|hospitalizad|estado grave|desalojad/;
export const sensivel = (t) => SENSIVEL.test(norm(t));

// o país de que a notícia fala, quando não é Portugal (os temas do tempo, das greves e da política são do país do jogo)
const PAISES = [
  ["Espanha", /\bespanh|madrid|barcelona|catalunha|sevilha|valencia|galiza|andaluzia/], ["França", /\bfranc(a|es|eses|esa|esas)\b|\bparis\b/],
  ["Inglaterra", /reino unido|inglaterra|britanic|\blondres\b/], ["Itália", /\bitalia|\broma\b|\bmilao\b/], ["Alemanha", /\balemanha|\balema|berlim/],
  ["Brasil", /\bbrasil|sao paulo|rio de janeiro|\blula\b|bolsonaro/], ["Estados Unidos", /\beua\b|estados unidos|\btrump\b|florida|nova iorque|california|texas|washington/],
  [null, /\brussi|\bchina\b|chines|\bjapao|japones|\bindia\b|filipinas|indonesia|australia|\bmexico|argentina|\bchile\b|venezuela|turquia|marrocos|mocambique|angola|cabo verde|belgica|bruxelas|paises baixos|suecia|noruega|islandia|irlanda|grecia|polonia|hungria|romenia|canada|cuba|jamaica|haiti|coreia|taiwan|vietname|tailandia|bangladesh|paquistao|\birao\b/],
];
const paisDa = (t) => { const p = PAISES.find(([, re]) => re.test(t)); return p ? p[0] : "Portugal"; };

// Cada tema: a expressão que o reconhece (no título sem acentos), se é de um país só («local») e os títulos de cada
// desfecho, com o mesmo contexto das épocas do ano (epocas.js) e «n» (o nome da tempestade, com um espaço antes)
const TEMAS = [
  {
    id: "tempestade", nome: (n) => `tempestade${n}`, local: true,
    re: /\b(tempestade|temporal|furacao|ciclone)\b|\bdepressao\b.*\b(chuva|vento|mau tempo|avisos?|agitacao|ipma|protecao civil)\b|\b(chuva|vento|mau tempo|avisos?|ipma|protecao civil)\b.*\bdepressao\b/,
    fora: /tempestade (perfeita|politica|mediatica|num copo)|depois da tempestade/, comNome: true,
    vence: (x) => [
      `${v(x.W, "resiste", "resistem")} à tempestade${x.n} e ${x.W.pl ? "vencem" : "vence"} ${x.L.t}`,
      `Bonança depois da tempestade${x.n}: ${v(x.W, "vence", "vencem")} ${x.L.t}`,
      x.foraDeCasa && x.onde ? `Tempestade${x.n} passa ${x.palco ? x.palco.por : x.onde}: ${v(x.W, "leva", "levam")} tudo à frente` : `Nem a tempestade${x.n} trava ${x.W.o}`,
    ],
    perde: (x) => [
      `Tempestade${x.n} afeta ${x.L.o}: ${x.tresPontos ? "três pontos perdidos" : "derrota"} ${x.ondeL}`,
      `${v(x.L, "mete", "metem")} água ${x.ondeL} em dias de tempestade`,
      `Tempestade${x.n} em cima ${x.L.de}: derrota ${x.ondeL}`,
    ],
    empata: (x) => [`Tempestade${x.n} não desfaz a igualdade: ${x.H.t} e ${x.A.t} empatam`, `Abrigo partilhado em dias de tempestade: ${x.H.t} e ${x.A.t} empatam`],
  },
  {
    id: "chuva", nome: () => "mau tempo", local: true, menos: ["tempestade"],
    re: /\bmau tempo\b|\bchuva (forte|intensa|persistente)\b|\baviso (amarelo|laranja|vermelho)\b|\bavisos? (do ipma|meteorologicos?)\b|\binundac|\bcheias\b|agitacao maritima/,
    vence: (x) => [`Nem o mau tempo trava ${x.W.o}`, `Sol na eira ${x.W.para}: vitória sobre ${x.L.o}`, `${v(x.W, "abre", "abrem")} o guarda-chuva e ${x.W.pl ? "vencem" : "vence"} ${x.L.t}`],
    perde: (x) => [`Aviso vermelho ${x.L.para}: derrota ${x.ondeL}`, `${v(x.L, "mete", "metem")} água ${x.ondeL}`, `Previsão de mau tempo confirma-se ${x.L.para}`],
    empata: (x) => [`Céu nublado ${x.onde || "em campo"}: ${x.H.t} e ${x.A.t} empatam`, `Guarda-chuva a meias entre ${x.H.t} e ${x.A.t}`],
  },
  {
    id: "frio", nome: () => "vaga de frio", local: true,
    re: /\b(vaga|onda) de frio\b|\bfrio (polar|intenso|extremo)\b|\bqueda de neve\b|\bneve\b.*\b(serra|estrada|cota|aviso|norte)|temperaturas negativas/,
    vence: (x) => [`${v(x.W, "quebra", "quebram")} o gelo e ${x.W.pl ? "vencem" : "vence"} ${x.L.t}`, `Vaga de frio não gela ${x.W.o}`, x.foraDeCasa && x.palco && `${v(x.W, "gela", "gelam")} ${x.palco.o}`],
    perde: (x) => [`${v(x.L, "gela", "gelam")} ${x.ondeL}`, `Vaga de frio atinge ${x.L.o}: derrota ${x.ondeL}`],
    empata: (x) => [`Igualdade congelada: ${x.H.t} e ${x.A.t} empatam`, `Ninguém quebra o gelo ${x.onde || "em campo"}`],
  },
  {
    id: "calor", nome: () => "onda de calor", local: true, re: /\bonda de calor\b|\bcalor (extremo|intenso)\b|temperaturas (recorde|muito altas)|noites? tropica/,
    vence: (x) => [`${v(x.W, "aguenta", "aguentam")} o calor e ${x.W.pl ? "vencem" : "vence"} ${x.L.t}`, `Calor a mais ${x.L.para}: ${v(x.W, "vence", "vencem")}`],
    perde: (x) => [`${v(x.L, "derrete", "derretem")} ${x.ondeL}`, `Escaldão ${x.L.para} em plena onda de calor`],
    empata: (x) => [`Nem o calor aquece a decisão: ${x.H.t} e ${x.A.t} empatam`, `Sombra dividida: ${x.H.t} e ${x.A.t} empatam`],
  },
  {
    id: "greve", nome: () => "greve", local: true, re: /\bgreves?\b/, fora: /greve de fome/,
    vence: (x) => [`${v(x.W, "não adere", "não aderem")} à greve e ${x.W.pl ? "vencem" : "vence"} ${x.L.t}`, `Serviços mínimos chegam: ${v(x.W, "vence", "vencem")} ${x.L.t}`, `Sem greve às vitórias: ${v(x.W, "vence", "vencem")} ${x.L.t}`],
    perde: (x) => [`${v(x.L, "entra", "entram")} em greve ${x.ondeL}`, `Nem serviços mínimos: ${v(x.L, "perde", "perdem")} ${x.ondeL}`],
    empata: (x) => [`Greve de vencedores: ${x.H.t} e ${x.A.t} empatam`, `Serviços mínimos ${x.onde || "em campo"}: ${x.H.t} e ${x.A.t} empatam`],
  },
  {
    id: "apagao", nome: () => "apagão", local: true, re: /\bapagao\b|falha (geral )?(de|no fornecimento de) (energia|eletricidade)|\bsem (luz|eletricidade)\b/,
    vence: (x) => [`${v(x.W, "tem", "têm")} luz própria: vitória sobre ${x.L.o}`, `Apagão não chega ${x.W.a}: vitória sobre ${x.L.o}`, x.foraDeCasa && x.onde && `${v(x.W, "apaga", "apagam")} as luzes ${x.onde}`],
    perde: (x) => [`Apagão ${x.L.de} ${x.ondeL}`, `${v(x.L, "fica", "ficam")} às escuras ${x.ondeL}`],
    empata: (x) => [`Sem faísca ${x.onde || "em campo"}: ${x.H.t} e ${x.A.t} empatam`, `${x.H.t} e ${x.A.t} às escuras: ninguém encontra a vitória`],
  },
  {
    id: "eleicoes", nome: () => "eleições", local: true, re: /\beleic(ao|oes)\b|\bpresidenciais\b|\blegislativas\b|\bautarquicas\b|\bsondagens?\b|campanha eleitoral|debates? (presidencia|televisiv)|\bcandidat[oa]s? a belem\b/,
    vence: (x) => [`Maioria absoluta: ${v(x.W, "vence", "vencem")} ${x.L.t}`, `${v(x.W, "ganha", "ganham")} à primeira volta`, `Sondagens confirmadas: ${v(x.W, "vence", "vencem")} ${x.L.t}`],
    perde: (x) => [`Voto de protesto: ${v(x.L, "perde", "perdem")} ${x.ondeL}`, `${v(x.L, "perde", "perdem")} o debate ${x.ondeL}`],
    empata: (x) => [`Empate técnico entre ${x.H.t} e ${x.A.t}`, `Sem maioria ${x.onde || "em campo"}: ${x.H.t} e ${x.A.t} empatam`],
  },
  {
    id: "governo", nome: () => "política", local: true, menos: ["eleicoes"], re: /mocao de (censura|confianca)|(ministr[oa]|governo)\b.*\b(demit|demissao|remodela|cai\b)|\b(demissao|remodelacao)\b.*\b(ministr|governo)/,
    vence: (x) => [`Moção de confiança aprovada: ${v(x.W, "vence", "vencem")} ${x.L.t}`, `${v(x.W, "governa", "governam")} ${x.onde || "o jogo"}`],
    perde: (x) => [`Moção de censura ${x.L.a}: derrota ${x.ondeL}`],
    empata: (x) => [`Acordo de regime ${x.onde || "em campo"}: ${x.H.t} e ${x.A.t} empatam`],
  },
  {
    id: "orcamento", nome: () => "Orçamento do Estado", local: true, re: /orcamento do estado|\boe ?20\d\d\b/,
    vence: (x) => [`Contas certas ${x.W.para}: vitória sobre ${x.L.o}`, `Orçamento aprovado: ${v(x.W, "vence", "vencem")} ${x.L.t}`],
    perde: (x) => [`Défice de pontos: ${v(x.L, "perde", "perdem")} ${x.ondeL}`, `Orçamento chumbado ${x.L.para}`],
    empata: (x) => [`Contas equilibradas: ${x.H.t} e ${x.A.t} empatam`],
  },
  {
    id: "combustiveis", nome: () => "preço dos combustíveis", local: true, re: /\bcombustiveis\b|\bgasolina\b|\bgasoleo\b/,
    vence: (x) => [`Depósito cheio: ${v(x.W, "vence", "vencem")} ${x.L.t}`, `${v(x.W, "acelera", "aceleram")} sem olhar ao preço: vitória sobre ${x.L.o}`],
    perde: (x) => [`${v(x.L, "fica", "ficam")} sem combustível ${x.ondeL}`, `Luz da reserva acesa ${x.L.para}`],
    empata: (x) => [`A meio do depósito: ${x.H.t} e ${x.A.t} empatam`],
  },
  {
    id: "voos", nome: () => "aeroportos", local: true, re: /\bvoos?\b.*\b(cancelad|atras|suspens)|\baeroporto\b.*\b(filas|atras|cancel|caos)|\b(filas|caos)\b.*\baeroporto/,
    vence: (x) => [`${v(x.W, "levanta", "levantam")} voo: vitória sobre ${x.L.o}`, `Embarque prioritário ${x.W.para}: vitória sobre ${x.L.o}`],
    perde: (x) => [`${v(x.L, "fica", "ficam")} em terra: derrota ${x.ondeL}`, `Voo cancelado ${x.L.para}: derrota ${x.ondeL}`],
    empata: (x) => [`Vitória em lista de espera: ${x.H.t} e ${x.A.t} empatam`],
  },
  {
    id: "irs", nome: () => "IRS", local: true, re: /\birs\b.*\b(reembols|entrega|prazo|declarac)|\breembolsos?\b.*\birs\b/,
    vence: (x) => [`${v(x.W, "recebe", "recebem")} o reembolso em pontos`, `Declaração entregue: ${v(x.W, "vence", "vencem")} ${x.L.t}`],
    perde: (x) => [`${v(x.L, "acerta", "acertam")} contas ${x.ondeL} e ${x.L.pl ? "saem" : "sai"} a perder`],
    empata: (x) => [`Deduções à parte, contas iguais: ${x.H.t} e ${x.A.t} empatam`],
  },
  {
    id: "lotaria", nome: () => "lotaria", re: /\beuromilhoes\b|\bjackpot\b|\blotaria\b|\bel gordo\b|\btaluda\b/,
    vence: (x) => [`Sai a taluda ${x.W.a}: vitória sobre ${x.L.o}`, `Jackpot ${x.W.para} ${x.onde}`, `${v(x.W, "tem", "têm")} o bilhete premiado: vitória sobre ${x.L.o}`],
    perde: (x) => [`Bilhete branco ${x.L.para}: derrota ${x.ondeL}`, `Sorte grande passa ao lado ${x.L.de}`],
    empata: (x) => [`Prémio dividido: ${x.H.t} e ${x.A.t} empatam`, `Só saiu a terminação: ${x.H.t} e ${x.A.t} empatam`],
  },
  {
    id: "eclipse", nome: () => "eclipse", re: /\beclipse\b/, fora: /eclipse politic/,
    vence: (x) => [`${v(x.W, "eclipsa", "eclipsam")} ${x.L.t} ${x.onde}`, `Eclipse total: ${v(x.W, "vence", "vencem")} ${x.L.t}`],
    perde: (x) => [`Eclipse ${x.L.de} ${x.ondeL}`],
    empata: (x) => [`Eclipse parcial: ${x.H.t} e ${x.A.t} empatam`],
  },
  {
    id: "lua", nome: () => "missão à Lua", re: /\bartemis\b|\bmissao\b.*\blua\b|\blua\b.*\b(missao|astronautas)\b/,
    vence: (x) => [`${v(x.W, "chega", "chegam")} à Lua: vitória sobre ${x.L.o}`, `${v(x.W, "entra", "entram")} em órbita ${x.onde}`],
    perde: (x) => [`Houston, temos um problema: ${v(x.L, "perde", "perdem")} ${x.ondeL}`],
    empata: (x) => [`Sem gravidade ${x.onde || "em campo"}: ${x.H.t} e ${x.A.t} empatam`],
  },
  {
    id: "oscares", nome: () => "Óscares", re: /\boscares\b|\bglobos de ouro\b/,
    vence: (x) => [`E o Óscar vai para ${x.W.o}`, `Final de filme: ${v(x.W, "vence", "vencem")} ${x.L.t}`],
    perde: (x) => [`${v(x.L, "sai", "saem")} sem estatueta ${x.ondeL}`],
    empata: (x) => [`Estatueta dividida: ${x.H.t} e ${x.A.t} empatam`],
  },
  {
    id: "eurovisao", nome: () => "Eurovisão", re: /\beurovisao\b|festival da cancao/,
    vence: (x) => [`Doze pontos ${x.W.para}: vitória sobre ${x.L.o}`, `${v(x.W, "canta", "cantam")} vitória ${x.onde}`],
    perde: (x) => [`${v(x.L, "desafina", "desafinam")} ${x.ondeL}`],
    empata: (x) => [`Dueto afinado: ${x.H.t} e ${x.A.t} empatam`],
  },
  {
    id: "conclave", nome: () => "conclave", re: /\bconclave\b/,
    vence: (x) => [`Fumo branco ${x.W.para}: vitória sobre ${x.L.o}`], perde: (x) => [`Fumo negro ${x.L.para} ${x.ondeL}`], empata: (x) => [`Fumo negro ${x.onde || "em campo"}: ${x.H.t} e ${x.A.t} sem vencedor`],
  },
  {
    id: "bolsa", nome: () => "economia", re: /\bbolsas?\b.*\b(cai|caem|queda|afund|recorde|sobe|sobem|disparam?)\b|\binflacao\b|\beuribor\b|\btaxas? de juro\b|\btarifas\b.*\b(trump|eua|ue)\b/,
    vence: (x) => [`Ações em alta: ${v(x.W, "vence", "vencem")} ${x.L.t}`, `${v(x.W, "cobra", "cobram")} juros altos ${x.L.a}`],
    perde: (x) => [`Ações em queda: ${v(x.L, "perde", "perdem")} ${x.ondeL}`],
    empata: (x) => [`Mercado estável: ${x.H.t} e ${x.A.t} empatam`],
  },
];
const TEMA = new Map(TEMAS.map((t) => [t.id, t]));

// os temas de que os jornais estão a falar: títulos [{ t, fonte, ts, url }] → [{ id, pais, n, nome, titular, url, jornais }],
// do mais falado para o menos
export function temasDaAtualidade(titulares = [], agora = Date.now()) {
  const recentes = titulares.filter((x) => x?.t && agora - x.ts < HORAS_ATUAL * 3600e3 && x.ts <= agora + 3600e3).map((x) => ({ ...x, k: norm(x.t) }));
  const out = [];
  for (const tema of TEMAS) {
    const grupos = new Map(); // país → notícias
    for (const x of recentes) {
      if (!tema.re.test(x.k) || tema.fora?.test(x.k)) continue;
      const pais = tema.local ? paisDa(x.k) : "";
      if (pais === null) continue;
      if (!grupos.has(pais)) grupos.set(pais, []);
      grupos.get(pais).push(x);
    }
    for (const [pais, l] of grupos) {
      const jornais = new Set(l.map((x) => x.fonte)).size;
      if (jornais < 2 || l.some((x) => sensivel(x.t))) continue;
      l.sort((a, b) => b.ts - a.ts);
      // o nome da tempestade: o que mais aparece («depressão Charles» → «tempestade Charles»)
      let n = "";
      if (tema.comNome) {
        const nomes = new Map();
        for (const x of l) { const m = x.t.match(/(?:[Tt]empestade|[Dd]epressão|[Ff]uracão|[Cc]iclone)\s+(?:tropical\s+)?([A-ZÀ-Ý][a-zà-ÿ]{2,})/); if (m) nomes.set(m[1], (nomes.get(m[1]) || 0) + 1); }
        const m = [...nomes].sort((a, b) => b[1] - a[1])[0];
        if (m) n = ` ${m[0]}`;
      }
      out.push({ id: tema.id, pais: pais || null, n, nome: tema.nome(n), titular: l[0].t, url: l[0].url || null, jornais });
    }
  }
  return out.filter((t) => !TEMA.get(t.id).menos?.some((id) => out.some((y) => y.id === id && y.pais === t.pais))).sort((a, b) => b.jornais - a.jornais);
}

// os títulos de um tema para um desfecho («vence», «perde» ou «empata»), se o tema disser respeito ao país do jogo (os
// que não se aplicam ao jogo ficam a null, para a lista ter sempre a mesma ordem)
export function titulosDoTema(tema, desfecho, x, paises = []) {
  const t = TEMA.get(tema?.id);
  if (!t || (tema.pais && !paises.includes(tema.pais))) return [];
  return t[desfecho]({ ...x, n: tema.n || "" }).map((titulo) => (titulo ? { t: titulo, porque: tema.titular } : null));
}
export const _temas = TEMAS;
