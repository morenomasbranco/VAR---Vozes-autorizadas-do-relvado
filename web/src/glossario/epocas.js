// Preparar jogo › a época do ano em que o jogo se joga (Natal, passagem de ano, Reis, Carnaval, Páscoa, Santos
// Populares, São Martinho, Halloween, Black Friday, sexta-feira 13…) e os títulos que ela dá a cada desfecho.
// Cada época tem os dias em que se usa (calculados para o ano do jogo; o Carnaval e a Páscoa mudam todos os anos) e
// três conjuntos de títulos: o vencedor («vence»), o vencido («perde») e o empate («empata»). Os títulos escrevem-se sem
// resultado, porque são feitos antes do jogo, e só usam o que se sabe: as equipas, o palco e o dia.
import { v } from "./titulos.js";

const DIA = 86400e3;
// o dia, o dia da semana (0 = domingo) e a hora em Lisboa
const EM_LISBOA = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Lisbon", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", hourCycle: "h23" }); // um só: criar um por data gastava muita memória no servidor
export function emLisboa(ts) {
  const p = Object.fromEntries(EM_LISBOA
    .formatToParts(new Date(ts)).map((x) => [x.type, Number(x.value)]));
  const n = Date.UTC(p.year, p.month - 1, p.day) / DIA; // número do dia, para fazer contas
  return { ano: p.year, mes: p.month, dia: p.day, hora: p.hour, n, sem: new Date(n * DIA).getUTCDay() };
}
const nDia = (ano, mes, dia) => Date.UTC(ano, mes - 1, dia) / DIA;
const semanaDe = (n) => new Date(n * DIA).getUTCDay();
// domingo de Páscoa (calendário gregoriano)
export function pascoa(ano) {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  return nDia(ano, mes, ((h + l - 7 * m + 114) % 31) + 1);
}
// o enésimo dia da semana de um mês (n negativo conta do fim)
function enesimo(ano, mes, sem, n) {
  if (n > 0) { const p = nDia(ano, mes, 1); return p + ((sem - semanaDe(p) + 7) % 7) + 7 * (n - 1); }
  const u = nDia(ano, mes + 1, 1) - 1;
  return u - ((semanaDe(u) - sem + 7) % 7);
}

// Cada época recebe o vencedor e o vencido (W e L pelo nome, Wa e La pela alcunha), o visitado e o visitante (H, A, Ha,
// Aa), «onde» («no Estádio da Luz», «em Braga»… ou vazio), «ondeL» (onde perdeu o vencido: «em casa», «em Braga», «fora»),
// «palco» (o estádio, com os artigos), «foraDeCasa» (venceu o visitante), «noite» (jogo depois das 18h), «dia» (do
// mês: a ceia de Natal já passou a 26) e «tresPontos» (jogo de campeonato em que a vitória vale três
// pontos). Um título que não se aplica fica de fora (falso).
const EPOCAS = [
  {
    id: "natal", nome: "Natal", dias: (a) => [nDia(a, 12, 8), nDia(a, 12, 26)],
    vence: (x) => [
      `${v(x.W, "põe", "põem")} a vitória no sapatinho`,
      `Natal feliz: ${v(x.W, "vence", "vencem")} ${x.L.t}`,
      x.dia < 25 && `${v(x.W, "abre", "abrem")} as prendas antes da hora`,
      x.dia < 25 && `${v(x.Wa, "passa", "passam")} a consoada a sorrir`,
      x.dia > 25 && `${v(x.W, "aproveita", "aproveitam")} os restos da consoada para vencer`,
      `Não há bacalhau que trave ${x.W.o}`,
      `${v(x.W, "enfeita", "enfeitam")} a árvore com mais um triunfo`,
      x.dia < 25 && `${v(x.W, "serve", "servem")} a vitória ainda quente na ceia de Natal`,
      x.foraDeCasa && x.onde && `${v(x.W, "faz", "fazem")} de Grinch ${x.onde}`,
      x.foraDeCasa && x.onde && `${v(x.W, "estraga", "estragam")} o Natal ${x.onde}`,
      !x.foraDeCasa && x.palco && `Pai Natal passa ${x.palco.por}: ${v(x.W, "vence", "vencem")} ${x.L.t}`,
      x.dia < 26 && !x.foraDeCasa && x.onde && x.noite && `Noite feliz ${x.onde}: ${v(x.W, "vence", "vencem")} ${x.L.t}`,
      !x.foraDeCasa && x.onde && `Estrela de Natal brilha ${x.onde}`,
    ],
    perde: (x) => [
      `Carvão no sapatinho: ${v(x.L, "perde", "perdem")} ${x.ondeL}`,
      `Natal amargo: ${v(x.L, "cai", "caem")} ${x.ondeL}`,
      `${v(x.L, "distribui", "distribuem")} prendas e ${x.L.pl ? "ficam" : "fica"} de mãos vazias`,
      `${x.dia > 25 ? "Ressaca de Natal" : "Consoada com azia"}: ${v(x.L, "tropeça", "tropeçam")} ${x.ondeL}`,
      `Bacalhau salgado ${x.L.para}`,
      `Nem o Pai Natal vale: ${v(x.L, "perde", "perdem")} ${x.W.com}`,
      `${v(x.L, "embrulha", "embrulham")} os pontos e ${x.L.pl ? "oferecem-nos" : "oferece-os"}`,
    ],
    empata: (x) => [
      `Prendas repartidas: ${x.H.t} e ${x.A.t} empatam`,
      `Espírito de Natal: ${x.H.t} e ${x.A.t} dividem tudo`,
      `Troca de prendas ${x.onde || "em campo"}: ${x.H.t} e ${x.A.t} empatam`,
      `Nem o Pai Natal desempata ${x.H.t} e ${x.A.t}`,
      x.dia < 26 && `Consoada a meias entre ${x.Ha.t} e ${x.Aa.t}`,
    ],
    empataCasa: (x) => [`Prenda por abrir: ${v(x.H, "não desfaz", "não desfazem")} o laço do empate`],
    empataFora: (x) => [`${v(x.A, "leva", "levam")} um empate no sapatinho`],
  },
  {
    id: "boxingday", nome: "Boxing Day", soPaises: ["Inglaterra", "Escócia"], dias: (a) => [nDia(a, 12, 26), nDia(a, 12, 26)],
    vence: (x) => [`Boxing Day de luxo: ${v(x.W, "vence", "vencem")} ${x.L.t}`, `${v(x.W, "desembrulha", "desembrulham")} a vitória no Boxing Day`],
    perde: (x) => [`Ressaca de Natal: ${v(x.L, "cai", "caem")} no Boxing Day`],
    empata: (x) => [`Boxing Day sem vencedor: ${x.H.t} e ${x.A.t} empatam`],
  },
  {
    id: "fimdeano", nome: "Passagem de ano", dias: (a) => [nDia(a, 12, 27), nDia(a, 12, 31)],
    vence: (x) => [
      `${v(x.W, "fecha", "fecham")} o ano a ganhar`,
      `${v(x.W, "despede-se", "despedem-se")} do ano com champanhe`,
      `Fogo de artifício antes da meia-noite: ${v(x.W, "vence", "vencem")} ${x.L.t}`,
      `${v(x.Wa, "come", "comem")} as 12 passas a sorrir`,
      !x.foraDeCasa && x.onde && `Réveillon antecipado ${x.onde}`,
      x.foraDeCasa && x.onde && `${v(x.W, "faz", "fazem")} o réveillon ${x.onde}`,
      `Ano velho, vitória nova: ${v(x.W, "supera", "superam")} ${x.L.t}`,
    ],
    perde: (x) => [
      `${v(x.L, "despede-se", "despedem-se")} do ano com uma derrota`,
      `Champanhe por abrir: ${v(x.L, "perde", "perdem")} ${x.ondeL}`,
      `${v(x.L, "entorna", "entornam")} o champanhe na despedida do ano`,
      `Doze passas, um desejo: ${v(x.L, "pede", "pedem")} vida nova depois da derrota`,
    ],
    empata: (x) => [
      `Brinde a dois: ${x.H.t} e ${x.A.t} fecham o ano empatados`,
      `Balanço do ano equilibrado: ${x.H.t} e ${x.A.t} empatam`,
      `Champanhe fica no frio: ${x.H.t} e ${x.A.t} empatam`,
    ],
  },
  {
    id: "anonovo", nome: "Ano novo", dias: (a) => [nDia(a, 1, 1), nDia(a, 1, 5)],
    vence: (x) => [
      `Ano novo, vitória nova ${x.W.para}`,
      `${v(x.W, "entra", "entram")} no novo ano com o pé direito`,
      `Resolução de ano novo cumprida: ${v(x.W, "vence", "vencem")} ${x.L.t}`,
      `${v(x.Wa, "abre", "abrem")} o ano em festa`,
      `Janeiro arranca a sorrir ${x.W.para}`,
    ],
    perde: (x) => [
      `${v(x.L, "entra", "entram")} no ano com o pé esquerdo`,
      `Ressaca de ano novo: ${v(x.L, "cai", "caem")} ${x.ondeL}`,
      `Resolução adiada: ${v(x.L, "começa", "começam")} o ano a perder`,
    ],
    empata: (x) => [
      `Ano novo, contas por fazer: ${x.H.t} e ${x.A.t} empatam`,
      `Ano começa com empate ${x.onde || "em campo"}`,
      `${x.H.t} e ${x.A.t} entram no ano a meio gás`,
    ],
  },
  {
    id: "reis", nome: "Dia de Reis", dias: (a) => [nDia(a, 1, 5), nDia(a, 1, 8)],
    vence: (x) => [
      `Dia de Reis coroa ${x.W.o}`,
      `${v(x.W, "leva", "levam")} a coroa ${x.onde ? x.onde : "em dia de Reis"}`,
      `Ouro, incenso e vitória ${x.W.para}`,
      `${v(x.W, "come", "comem")} a maior fatia do bolo-rei`,
      `Reis e senhores: ${v(x.Wa, "supera", "superam")} ${x.L.t}`,
    ],
    perde: (x) => [
      `Fava do bolo-rei calha ${x.L.a}`,
      `${v(x.L, "perde", "perdem")} a coroa ${x.ondeL}`,
      `Reis magros: ${v(x.L, "sai", "saem")} de mãos vazias`,
    ],
    empata: (x) => [
      `Bolo-rei a meias entre ${x.H.t} e ${x.A.t}`,
      `Dia de Reis sem rei: ${x.H.t} e ${x.A.t} empatam`,
    ],
  },
  {
    id: "mercado-inverno", nome: "Mercado de inverno", semPaises: ["Brasil", "Argentina", "Estados Unidos"], dias: (a) => [nDia(a, 1, 9), nDia(a, 2, 3)],
    vence: (x) => [
      `Melhor reforço de inverno: ${v(x.W, "soma", "somam")} mais uma vitória`,
      x.tresPontos && `${v(x.W, "contrata", "contratam")} três pontos no mercado de inverno`,
      `Saldos de janeiro: ${v(x.W, "leva", "levam")} a melhor sobre ${x.L.t}`,
    ],
    perde: (x) => [
      `Mercado aberto, defesa também: ${v(x.L, "perde", "perdem")} ${x.ondeL}`,
      `${v(x.L, "pede", "pedem")} reforços: derrota ${x.ondeL}`,
    ],
    empata: (x) => [`Negócio fechado a meias: ${x.H.t} e ${x.A.t} empatam`, `Sem acordo ${x.onde || "em campo"}: ${x.H.t} e ${x.A.t} empatam`],
  },
  {
    id: "carnaval", nome: "Carnaval", dias: (a) => [pascoa(a) - 51, pascoa(a) - 46],
    vence: (x) => [
      `É Carnaval, ninguém leva a mal: ${v(x.W, "vence", "vencem")} ${x.L.t}`,
      `${v(x.W, "desfila", "desfilam")} classe ${x.onde || "em campo"}`,
      `Corso de Carnaval sorri ${x.W.a}`,
      x.foraDeCasa && x.onde && `${v(x.W, "samba", "sambam")} ${x.onde}`,
      `${v(x.Wa, "faz", "fazem")} a festa em ritmo de samba`,
    ],
    perde: (x) => [
      `Caiu a máscara ${x.L.a}`,
      `Quarta-feira de cinzas chega mais cedo ${x.L.para}`,
      `${v(x.L, "sai", "saem")} do corso ${x.ondeL}`,
    ],
    empata: (x) => [`Mascarados de empate: ${x.H.t} e ${x.A.t} não se decidem`, `Carnaval sem rei: ${x.H.t} e ${x.A.t} empatam`],
  },
  {
    id: "namorados", nome: "Dia dos Namorados", dias: (a) => [nDia(a, 2, 13), nDia(a, 2, 15)],
    vence: (x) => [
      `Amor à primeira vista: ${v(x.W, "conquista", "conquistam")} a vitória`,
      `Flecha certeira: ${v(x.W, "vence", "vencem")} ${x.L.t}`,
      `${v(x.W, "namora", "namoram")} a vitória e ${x.W.pl ? "ficam" : "fica"} com ela`,
    ],
    perde: (x) => [`Coração partido: ${v(x.L, "perde", "perdem")} ${x.ondeL}`, `Cupido falha o alvo: ${v(x.L, "cai", "caem")} ${x.W.com}`],
    empata: (x) => [`Jantar a dois: ${x.H.t} e ${x.A.t} dividem a conta`, `Amor correspondido: ${x.H.t} e ${x.A.t} empatam`],
  },
  {
    id: "diadopai", nome: "Dia do Pai", dias: (a) => [nDia(a, 3, 18), nDia(a, 3, 20)],
    vence: (x) => [`${v(x.W, "dá", "dão")} uma lição de pai para filho`, `Prenda do Dia do Pai: ${v(x.W, "vence", "vencem")} ${x.L.t}`],
    perde: (x) => [`Raspanete em Dia do Pai: ${v(x.L, "perde", "perdem")} ${x.ondeL}`],
    empata: (x) => [`Tal pai, tal filho: ${x.H.t} e ${x.A.t} empatam`],
  },
  {
    id: "primavera", nome: "Primavera", semPaises: ["Brasil", "Argentina"], dias: (a) => [nDia(a, 3, 20), nDia(a, 3, 26)],
    vence: (x) => [`Primavera floresce ${x.W.para}`, `${v(x.W, "colhe", "colhem")} a primeira flor da primavera`],
    perde: (x) => [`Primavera cinzenta: ${v(x.L, "murcha", "murcham")} ${x.ondeL}`],
    empata: (x) => [`Primavera por florir: ${x.H.t} e ${x.A.t} empatam`],
  },
  {
    id: "mentiras", nome: "Dia das Mentiras", dias: (a) => [nDia(a, 4, 1), nDia(a, 4, 2)],
    vence: (x) => [`Não é mentira: ${v(x.W, "vence", "vencem")} ${x.L.t}`, `Verdade de 1 de abril: ${v(x.W, "bate", "batem")} ${x.L.t}`],
    perde: (x) => [`Parece mentira: ${v(x.L, "perde", "perdem")} ${x.ondeL}`],
    empata: (x) => [`Meias verdades: ${x.H.t} e ${x.A.t} empatam`],
  },
  {
    id: "pascoa", nome: "Páscoa", dias: (a) => [pascoa(a) - 7, pascoa(a) + 1],
    vence: (x) => [
      `${v(x.W, "encontra", "encontram")} o ovo de ouro ${x.onde || "da Páscoa"}`,
      `Aleluia: ${v(x.W, "vence", "vencem")} ${x.L.t}`,
      `Páscoa doce ${x.W.para}`,
      `Folar com sabor a vitória ${x.W.para}`,
    ],
    perde: (x) => [
      `Via-sacra dolorosa: ${v(x.L, "perde", "perdem")} ${x.ondeL}`,
      `Páscoa amarga: ${v(x.L, "cai", "caem")} ${x.ondeL}`,
      `${v(x.L, "parte", "partem")} os ovos todos ${x.ondeL}`,
    ],
    empata: (x) => [`Amêndoas repartidas: ${x.H.t} e ${x.A.t} empatam`, `Folar dividido ao meio entre ${x.H.t} e ${x.A.t}`],
  },
  {
    id: "abril", nome: "25 de Abril", soPortugal: true, dias: (a) => [nDia(a, 4, 24), nDia(a, 4, 26)],
    vence: (x) => [`Cravos ${x.W.para}`, `Revolução ${x.onde || "em campo"}: ${v(x.W, "vence", "vencem")} ${x.L.t}`, `E depois do adeus, a vitória: ${v(x.W, "supera", "superam")} ${x.L.t}`],
    perde: (x) => [`Cravos murchos ${x.L.para}`, `Regime derrubado: ${v(x.L, "cai", "caem")} ${x.ondeL}`],
    empata: (x) => [`Liberdade e igualdade: ${x.H.t} e ${x.A.t} empatam`],
  },
  {
    id: "trabalhador", nome: "Dia do Trabalhador", dias: (a) => [nDia(a, 4, 30), nDia(a, 5, 2)],
    vence: (x) => [`Trabalho bem feito: ${v(x.W, "vence", "vencem")} ${x.L.t}`, `${v(x.W, "pica", "picam")} o ponto e ${x.W.pl ? "vencem" : "vence"}`],
    perde: (x) => [`${v(x.L, "mete", "metem")} folga no 1.º de Maio`],
    empata: (x) => [`Horas extra sem prémio: ${x.H.t} e ${x.A.t} empatam`],
  },
  {
    id: "retafinal", nome: "Reta final da época", semPaises: ["Brasil", "Argentina", "Estados Unidos", "Noruega", "Suécia"], dias: (a) => [nDia(a, 4, 20), nDia(a, 5, 31)],
    vence: (x) => [`${v(x.W, "acelera", "aceleram")} na reta final`, `Sprint final: ${v(x.W, "vence", "vencem")} ${x.L.t}`],
    perde: (x) => [`${v(x.L, "derrapa", "derrapam")} na reta final`, `Fôlego curto na reta final: ${v(x.L, "perde", "perdem")} ${x.ondeL}`],
    empata: (x) => [`Reta final sem ultrapassagens: ${x.H.t} e ${x.A.t} empatam`],
  },
  {
    id: "diadamae", nome: "Dia da Mãe", dias: (a) => [enesimo(a, 5, 0, 1) - 1, enesimo(a, 5, 0, 1)],
    vence: (x) => [`Flores para a mãe e vitória ${x.W.para}`],
    perde: (x) => [`Só colo de mãe consola ${x.L.o}`],
    empata: (x) => [`Mãe não tem preferidos: ${x.H.t} e ${x.A.t} empatam`],
  },
  {
    id: "crianca", nome: "Dia da Criança", dias: (a) => [nDia(a, 5, 31), nDia(a, 6, 2)],
    vence: (x) => [`${v(x.W, "brinca", "brincam")} em Dia da Criança`, `Brincadeira de crianças: ${v(x.W, "vence", "vencem")} ${x.L.t}`],
    perde: (x) => [`Birra no fim: ${v(x.L, "perde", "perdem")} ${x.ondeL}`],
    empata: (x) => [`Recreio partilhado: ${x.H.t} e ${x.A.t} empatam`],
  },
  {
    id: "santos", nome: "Santos Populares", soPortugal: true, dias: (a) => [nDia(a, 6, 9), nDia(a, 6, 30)],
    vence: (x) => [
      `${v(x.W, "salta", "saltam")} a fogueira ${x.onde || "dos Santos Populares"}`,
      `Santos da casa fazem milagres: ${v(x.W, "vence", "vencem")} ${x.L.t}`,
      `${v(x.W, "puxa", "puxam")} a brasa à sua sardinha`,
      `Marcha popular em festa: ${v(x.W, "vence", "vencem")} ${x.L.t}`,
    ],
    perde: (x) => [`Sardinha queimada: ${v(x.L, "perde", "perdem")} ${x.ondeL}`, `Santos não ajudam ${x.L.o}`, x.dia > 19 && `${v(x.L, "leva", "levam")} com o martelo de São João`],
    empata: (x) => [`Bailarico a dois: ${x.H.t} e ${x.A.t} empatam`, `Manjerico repartido entre ${x.H.t} e ${x.A.t}`],
  },
  {
    id: "ferias", nome: "Verão e férias", semPaises: ["Brasil", "Argentina"], dias: (a) => [nDia(a, 7, 1), nDia(a, 8, 31)],
    vence: (x) => [`Verão quente: ${v(x.W, "vence", "vencem")} ${x.L.t}`, `${v(x.W, "surfa", "surfam")} a onda da vitória`, x.foraDeCasa && x.onde && `Férias de sonho: ${v(x.W, "vence", "vencem")} ${x.onde}`],
    perde: (x) => [`Escaldão de verão: ${v(x.L, "perde", "perdem")} ${x.ondeL}`, `${v(x.L, "continua", "continuam")} com a cabeça nas férias`],
    empata: (x) => [`Toalha partilhada: ${x.H.t} e ${x.A.t} empatam`, `Maré baixa ${x.onde || "em campo"}: ${x.H.t} e ${x.A.t} empatam`],
  },
  {
    id: "aulas", nome: "Regresso às aulas", dias: (a) => [nDia(a, 9, 8), nDia(a, 9, 20)],
    vence: (x) => [`${v(x.W, "dá", "dão")} uma aula ${x.onde || x.L.a}`, `Regresso às aulas com nota alta ${x.W.para}`, `Lição bem estudada: ${v(x.W, "vence", "vencem")} ${x.L.t}`],
    perde: (x) => [`${v(x.L, "chumba", "chumbam")} no regresso às aulas`, `Trabalho de casa por fazer: ${v(x.L, "perde", "perdem")} ${x.ondeL}`],
    empata: (x) => [`Trabalho de grupo: ${x.H.t} e ${x.A.t} empatam`, `Teste sem vencedor: ${x.H.t} e ${x.A.t} com a mesma nota`],
  },
  {
    id: "outono", nome: "Outono", semPaises: ["Brasil", "Argentina"], dias: (a) => [nDia(a, 9, 22), nDia(a, 9, 30)],
    vence: (x) => [`Outono dourado ${x.W.para}`, `${v(x.W, "faz", "fazem")} a vindima ${x.onde || "completa"}`],
    perde: (x) => [`${v(x.L, "cai", "caem")} como as folhas ${x.ondeL}`],
    empata: (x) => [`Outono morno: ${x.H.t} e ${x.A.t} empatam`],
  },
  {
    id: "hora", nome: "Mudança da hora", dias: (a) => [enesimo(a, 10, 0, -1) - 1, enesimo(a, 10, 0, -1)],
    vence: (x) => [`Mudou a hora, chegou a hora: ${v(x.W, "vence", "vencem")} ${x.L.t}`, `${v(x.W, "acerta", "acertam")} o relógio com uma vitória`],
    perde: (x) => [`${v(x.L, "atrasa-se", "atrasam-se")} na mudança da hora`],
    empata: (x) => [`Ponteiros iguais: ${x.H.t} e ${x.A.t} empatam`],
  },
  {
    id: "halloween", nome: "Halloween", dias: (a) => [nDia(a, 10, 28), nDia(a, 10, 31)],
    vence: (x) => [
      `Doçura ${x.W.para}, travessura ${x.L.para}`,
      x.foraDeCasa && x.onde && `${v(x.W, "assombra", "assombram")} ${x.L.t} ${x.onde}`,
      `Noite de bruxas sorri ${x.W.a}`,
    ],
    perde: (x) => [`Pesadelo de Halloween ${x.L.para}`, `${v(x.L, "vê", "veem")} fantasmas ${x.ondeL}`],
    empata: (x) => [`Bruxas equilibram ${x.H.t} e ${x.A.t}`, `Nem doçura nem travessura: ${x.H.t} e ${x.A.t} empatam`],
  },
  {
    id: "todosossantos", nome: "Todos os Santos", dias: (a) => [nDia(a, 11, 1), nDia(a, 11, 2)],
    vence: (x) => [`Todos os santos ajudam ${x.W.o}`, `Pão por Deus e vitória ${x.W.para}`],
    perde: (x) => [`Não há santo que valha ${x.L.a}`],
    empata: (x) => [`Pão por Deus dividido entre ${x.H.t} e ${x.A.t}`],
  },
  {
    id: "saomartinho", nome: "São Martinho", dias: (a) => [nDia(a, 11, 8), nDia(a, 11, 12)],
    vence: (x) => [`Verão de São Martinho ${x.W.para}`, `${v(x.W, "prova", "provam")} o vinho novo da vitória`, `Castanhas quentes e boas: ${v(x.W, "vence", "vencem")} ${x.L.t}`],
    perde: (x) => [`${v(x.L, "leva", "levam")} uma castanha ${x.ondeL}`, `São Martinho frio ${x.L.para}`],
    empata: (x) => [`Capa dividida ao meio: ${x.H.t} e ${x.A.t} empatam`, `Magusto a meias entre ${x.H.t} e ${x.A.t}`],
  },
  {
    id: "blackfriday", nome: "Black Friday", dias: (a) => { const s = enesimo(a, 11, 4, 4) + 1; return [s - 3, s + 3]; },
    vence: (x) => [`Black Friday: ${v(x.W, "leva", "levam")} a vitória na promoção`, `${v(x.W, "aproveita", "aproveitam")} os saldos ${x.onde || "de Black Friday"}`],
    perde: (x) => [`Black Friday amarga ${x.L.para}`, `Defesa em saldo: ${v(x.L, "perde", "perdem")} ${x.ondeL}`],
    empata: (x) => [`Leve um, pague um: ${x.H.t} e ${x.A.t} empatam`],
  },
  {
    id: "restauracao", nome: "Restauração da Independência", soPortugal: true, dias: (a) => [nDia(a, 11, 30), nDia(a, 12, 2)],
    vence: (x) => [`${v(x.W, "proclama", "proclamam")} a independência ${x.onde || "em campo"}`, `Conjurados de dezembro: ${v(x.Wa, "vence", "vencem")} ${x.L.t}`],
    perde: (x) => [`${v(x.L, "perde", "perdem")} o trono ${x.ondeL}`],
    empata: (x) => [`Reinos em tréguas: ${x.H.t} e ${x.A.t} empatam`],
  },
  {
    id: "sexta13", nome: "Sexta-feira 13", quando: (d) => d.dia === 13 && d.sem === 5,
    vence: (x) => [`Sexta-feira 13 de sorte ${x.W.para}`, `${v(x.W, "não vai", "não vão")} em superstições: vitória frente ${x.L.a}`],
    perde: (x) => [`Azar de sexta-feira 13: ${v(x.L, "perde", "perdem")} ${x.ondeL}`, `Gato preto cruza-se ${x.L.com}`],
    empata: (x) => [`Sexta-feira 13 sem sorte nem azar: ${x.H.t} e ${x.A.t} empatam`],
  },
];

// as épocas do ano em que cai o jogo (as mais curtas primeiro, que são as mais certeiras): «paises» são os das equipas
export function epocasDoJogo(ts = Date.now(), paises = []) {
  const d = emLisboa(ts);
  return EPOCAS.map((e) => ({ ...e, intervalo: e.dias?.(d.ano) || null }))
    .filter((e) => (e.quando ? e.quando(d) : d.n >= e.intervalo[0] && d.n <= e.intervalo[1]))
    .filter((e) => (!e.soPortugal || paises.includes("Portugal")) && (!e.soPaises || e.soPaises.some((p) => paises.includes(p))) && (!e.semPaises || !e.semPaises.some((p) => paises.includes(p))))
    .sort((a, b) => (a.intervalo ? a.intervalo[1] - a.intervalo[0] : 0) - (b.intervalo ? b.intervalo[1] - b.intervalo[0] : 0));
}
