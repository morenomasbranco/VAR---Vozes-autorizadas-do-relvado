// A memória do servidor, para ele estar sempre de pé:
// - uma só reserva para todas as imagens e pedaços de vídeo guardados (capas, miniaturas, Instagram, logótipos, fotografias
//   das notícias, vídeos do Telegram), com um teto em MB para o conjunto. Antes, cada lista contava só o número de
//   imagens, e juntas podiam passar muito do que o alojamento dá. O que sai da reserva volta a ser pedido à fonte;
// - um vigia que larga metade da reserva quando o processo se aproxima do limite do contentor;
// - os erros que ninguém apanhou ficam registados em vez de terminarem o processo;
// - os números da memória, para o /api/diagnostico.
import fs from "node:fs";
import v8 from "node:v8";

export const MB = 1048576;
const TETO = (Number(process.env.CACHE_MB) || 48) * MB;

const tudo = new Map(); // «lista#n\0chave» → { v, n }, do usado há mais tempo para o usado agora
const porLista = {}; // lista → bytes
let bytes = 0;

const peso = (v) => 200 + (Buffer.isBuffer(v) ? v.length : v?.buf?.length || v?.img?.buf?.length || 0);
function tirar(k) {
  const x = tudo.get(k);
  if (!x) return false;
  tudo.delete(k);
  bytes -= x.n;
  porLista[k.slice(0, k.indexOf("#"))] -= x.n;
  return true;
}

// uma lista dentro da reserva, usada como um Map: get, set, has, delete, clear, keys e size
let n0 = 0;
export function reserva(lista) {
  const pre = `${lista}#${++n0}\0`;
  porLista[lista] ??= 0;
  return {
    get(k) {
      const x = tudo.get(pre + k);
      if (!x) return undefined;
      tudo.delete(pre + k); // usado agora: passa para o fim da fila
      tudo.set(pre + k, x);
      return x.v;
    },
    has: (k) => tudo.has(pre + k),
    set(k, v) {
      tirar(pre + k);
      const n = peso(v);
      tudo.set(pre + k, { v, n });
      bytes += n;
      porLista[lista] += n;
      while (bytes > TETO && tudo.size > 1) tirar(tudo.keys().next().value);
      return this;
    },
    delete: (k) => tirar(pre + k),
    keys: () => [...tudo.keys()].filter((k) => k.startsWith(pre)).map((k) => k.slice(pre.length)),
    clear() { for (const k of this.keys()) tirar(pre + k); },
    get size() { return this.keys().length; },
  };
}

/* ───── erros que ninguém apanhou ───── */
// o diagnóstico é público: a mensagem e a primeira linha do nosso código, sem o que vem depois do «?» nos endereços nem
// nada que pareça uma chave
export const semSegredos = (t) => String(t).replace(/(https?:\/\/[^\s?"')]+)\?[^\s"')]*/g, "$1?…").replace(/\b(Bearer|key|token|secret|password)\b(["'\s:=]+)[^\s"',}]+/gi, "$1$2…").replace(/[A-Za-z0-9_|+/=-]{32,}/g, (m) => (/[0-9]/.test(m) && !m.includes("server/") ? "…" : m));
const resumo = (e) => {
  const onde = String(e?.stack || "").split("\n").find((l) => /server\//.test(l) && !/node_modules/.test(l));
  return semSegredos(`${e?.name && e.name !== "Error" ? `${e.name}: ` : ""}${e?.message || e}`.slice(0, 300)) + (onde ? ` (${onde.match(/server\/[^):]+:\d+/)?.[0] || "?"})` : "");
};
const falhas = []; // as últimas, para o diagnóstico
export function apanharFalhas(log = console.log) {
  const anotar = (tipo) => (e) => {
    const erro = resumo(e);
    falhas.unshift({ quando: new Date().toISOString(), tipo, erro });
    falhas.length = Math.min(falhas.length, 5);
    log(`[Falha apanhada] ${tipo}: ${erro}`);
  };
  process.on("unhandledRejection", anotar("promessa"));
  process.on("uncaughtException", (e) => {
    anotar("exceção")(e);
    if (e?.syscall === "listen") process.exit(1); // sem porta não há site: que o alojamento volte a tentar
  });
}

/* ───── tempo real ───── */
// manda uma mensagem a todas as páginas abertas. Uma página que deixou de ler sem fechar a ligação (telemóvel com o ecrã
// apagado, rede perdida) fica com tudo o que se lhe manda à espera na memória do servidor: ao fim de 512 KB desliga-se.
// O browser volta a ligar-se sozinho quando acordar, e a página relê o que mudou entretanto
export const ATRASO_MAX = 512 * 1024;
export function enviarATodos(clientes, msg) {
  for (const res of clientes) {
    if (res.writableLength > ATRASO_MAX) { clientes.delete(res); res.destroy(); }
    else res.write(msg);
  }
}

/* ───── vigia ───── */
const emMB = (b) => Math.round(b / MB);
const lerNumero = (fs_) => { for (const f of fs_) { try { const n = Number(fs.readFileSync(f, "utf8")); if (n > 0 && n < 2 ** 50) return n; } catch { /* não existe neste sistema */ } } return null; };
// o que o alojamento dá ao contentor inteiro (o Node, o ffmpeg e o tesseract juntos)
const CONTENTOR = lerNumero(["/sys/fs/cgroup/memory.max", "/sys/fs/cgroup/memory/memory.limit_in_bytes"]);
const apertos = { vezes: 0, ultimo: null };
// acima de 80% do contentor, larga a metade mais antiga da reserva: é a única memória que se pode dispensar
export function aliviar(rss, contentor = CONTENTOR) {
  if (!contentor || rss < contentor * 0.8) return false;
  apertos.vezes++;
  apertos.ultimo = new Date().toISOString();
  const meta = bytes / 2;
  while (bytes > meta && tudo.size) tirar(tudo.keys().next().value);
  globalThis.gc?.();
  return true;
}
let heapMaximo = 0;
// a curva desde o arranque, para se ver numa só leitura se a memória cresce sem parar: [minutos, heap, processo], de 10
// em 10 minutos no primeiro dia; depois fica um ponto em cada dois, para nunca passar de umas centenas
const curva = [];
let passo = 10;
export function anotar(min, heap, rss) {
  if (curva.length && min - curva.at(-1)[0] < passo) return;
  curva.push([Math.round(min), emMB(heap), emMB(rss)]);
  if (curva.length > 144) { for (let i = curva.length - 2; i > 0; i -= 2) curva.splice(i, 1); passo *= 2; }
}
export const vigiar = (ms = 10e3) => setInterval(() => {
  const m = process.memoryUsage();
  heapMaximo = Math.max(heapMaximo, m.heapUsed);
  aliviar(m.rss);
  anotar(process.uptime() / 60, m.heapUsed, m.rss);
}, ms).unref();

/* ───── números ───── */
// em MB: a memória do processo agora, o máximo desde o arranque e os limites (o do Node e o do contentor)
export function memoria() {
  const m = process.memoryUsage();
  return {
    usada: emMB(m.rss), maximo: emMB(process.resourceUsage().maxRSS * 1024), heap: emMB(m.heapUsed), heapMaximo: emMB(Math.max(heapMaximo, m.heapUsed)), limiteHeap: emMB(v8.getHeapStatistics().heap_size_limit), contentor: CONTENTOR && emMB(CONTENTOR), apertos, curva,
    reserva: emMB(bytes), tetoReserva: emMB(TETO), listas: Object.fromEntries(Object.entries(porLista).map(([k, n]) => [k, emMB(n)])), falhas,
  };
}
