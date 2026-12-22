// Preparar jogo: os jogos por realizar nos próximos dias, para se escolher um antes de ele começar. Vêm de três sítios:
// - ESPN: os jogos por começar que o ciclo dos resultados em direto já vai lendo (ver()), e a semana seguinte de cada
//   liga do ligas.json, pedida de seis em seis horas (o basquetebol e as outras ligas com jogos todos os dias, só dois dias).
//   A ESPN recusa intervalos de datas (400), por isso pede-se um dia de cada vez, só os que têm jogos no calendário da liga;
// - Portugal (server/pt): os jogos agendados que o site tem, dos nacionais às distritais;
// - a grelha do Zapping do zerozero: os jogos com transmissão que os outros dois não têm (modalidades, por exemplo).
import { norm, sleep } from "./util.js";
import { normalizeEvent, scoreboardUrl } from "./sources/espn.js";
import { palavras, similPalavras } from "./sources/zapping.js";
import { reconhecerClube } from "../web/src/glossario/jogo.js";

const DIAS = 7;
const RELER = 6 * 3600e3;
const CACHE = 2 * 60e3;
const ymd = (t) => new Date(t).toISOString().slice(0, 10).replace(/-/g, "");
// a modalidade entre parênteses no Zapping («Benfica (Andebol)») → a do site; as que não estão aqui (escalões,
// femininos) ficam de fora
const MOD_TV = { basket: "basquetebol", basquetebol: "basquetebol", andebol: "andebol", futsal: "futsal", hoquei: "hoquei_patins", volei: "voleibol", voleibol: "voleibol" };
const modDoZapping = (q) => (q ? MOD_TV[norm(q).split(/[\s(]/)[0]] || null : "futebol");
// o «escolher à mão» usa os nomes das modalidades do glossário
const MOD_SITE = { basquete: "basquetebol", hoquei: "hoquei_patins" };
// a mesma equipa: quase as mesmas palavras, ou o mesmo clube do glossário («Sport Lisboa e Benfica» é o «Benfica»; as
// equipas B e os escalões não)
const escalao = (n) => (norm(n).match(/\b(b|sub ?-?\d{2}|juniores|juvenis|feminin[oa]|[a-z]\.? ?fem)\b/) || [""])[0];
// o que se compara de cada nome fica guardado: num sábado à tarde há centenas de jogos à mesma hora
const NOMES = new Map();
function lido(n) {
  let x = NOMES.get(n);
  if (!x) {
    if (NOMES.size > 5000) NOMES.clear();
    NOMES.set(n, x = { ps: palavras(n), escalao: escalao(n), clube: reconhecerClube(n) });
  }
  return x;
}
const igual = (x, y) => {
  if (x === y) return true;
  const a = lido(x), b = lido(y);
  if (a.escalao !== b.escalao) return false;
  if (a.clube && b.clube) return a.clube === b.clube;
  return similPalavras(a.ps, b.ps) >= 0.6;
};
const mesmo = (x, h, a) => igual(x.h, h) && igual(x.a, a);

async function buscarEspn(url) {
  const r = await fetch(url, { headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0 VAR" }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw Object.assign(new Error(`a ESPN respondeu ${r.status}`), { status: r.status });
  return r.json();
}

// os dias com jogos entre «de» e «ate» (AAAAMMDD), pelo calendário que vem no scoreboard da liga: uma lista de dias, ou
// (nas taças) as fases com o primeiro e o último dia, que se pedem inteiras
export function diasComJogos(j, de, ate) {
  const out = new Set();
  const cal = (j?.leagues || []).flatMap((l) => l.calendar || []);
  const todos = [];
  for (let t = Date.parse(`${de.slice(0, 4)}-${de.slice(4, 6)}-${de.slice(6)}T12:00Z`); ymd(t) <= ate; t += 86400e3) todos.push(ymd(t));
  const dia = (s) => { const t = Date.parse(s); return t ? ymd(t) : null; };
  for (const c of cal) {
    if (typeof c === "string") { const d = dia(c); if (d && d >= de && d <= ate) out.add(d); continue; }
    for (const f of c?.entries?.length ? c.entries : [c]) {
      const i = dia(f?.startDate), n = dia(f?.endDate) || i;
      if (i) for (const d of todos) if (d >= i && d <= n) out.add(d);
    }
  }
  return [...out].sort();
}

export function createAgenda({ ligas = [], portugal = () => [], zapping = () => [], log = () => {}, buscar = buscarEspn } = {}) {
  const espn = new Map(); // id do jogo na ESPN (ou no Sofascore) → jogo por realizar
  const estado = { lidas: 0, dias: 0, falhadas: {}, ultima: null };
  let cache = { ts: 0, lista: [] };

  // cada jogo que o ciclo dos resultados lê: os que estão por começar entram, os que começaram saem
  function ver(m, lg, agora = Date.now()) {
    if (!m?.id || lg?.extra) return; // (as outras ligas do mundo só aparecem quando os jogos começam)
    if (m.state !== "pre" || !m.start || m.start < agora - 15 * 60e3 || !m.home || !m.away) { espn.delete(m.id); return; }
    if (lg.so && !lg.so.some((t) => norm(m.home) === norm(t) || norm(m.away) === norm(t))) return;
    espn.set(m.id, {
      id: `ag:${m.id}`, h: m.home, a: m.away, comp: lg.nome, mod: lg.mod || "futebol", pais: lg.bandeira || null, inicio: m.start,
      ...(lg.espn && /^\d+$/.test(m.id) ? { espn: { slug: lg.espn, id: m.id } } : {}),
    });
  }

  async function lerSemana(agora = Date.now()) {
    for (const lg of ligas.filter((l) => l.espn)) {
      const dias = lg.espn.startsWith("soccer/") ? DIAS : 2;
      try {
        const ler = (j) => { for (const ev of j.events || []) ver(normalizeEvent(ev), lg, agora); return j; };
        const atual = ler(await buscar(scoreboardUrl(lg)));
        // (a ESPN arruma os jogos pela data americana: os desta madrugada ainda são de ontem)
        for (const d of diasComJogos(atual, ymd(agora - 5 * 3600e3), ymd(agora + dias * 86400e3))) {
          await sleep(buscar === buscarEspn ? 700 : 0);
          ler(await buscar(`${scoreboardUrl(lg)}?dates=${d}`));
          estado.dias++;
        }
        estado.lidas++;
        delete estado.falhadas[lg.nome];
      } catch (e) { estado.falhadas[lg.nome] = e.message; } // ficam os jogos que o ciclo dos resultados já trouxe
      await sleep(buscar === buscarEspn ? 1500 : 0);
    }
    estado.ultima = Date.now();
    cache.ts = 0;
  }

  // todos os jogos por realizar, do mais próximo para o mais distante, sem repetidos
  function lista(agora = Date.now()) {
    if (agora - cache.ts < CACHE && agora >= cache.ts) return cache.lista;
    const out = [...espn.values()].filter((j) => j.inicio > agora - 15 * 60e3 && j.inicio < agora + (DIAS + 1) * 86400e3);
    // o mesmo jogo por outra fonte: a mesma modalidade, a horas parecidas (sem hora marcada, no mesmo dia), e as duas equipas
    const repetido = (j, janela) => out.some((x) => x.mod === j.mod && Math.abs(x.inicio - j.inicio) <= janela && mesmo(x, j.h, j.a));
    for (const j of portugal(DIAS, agora)) if (!repetido(j, j.semHora ? 24 * 3600e3 : 3 * 3600e3)) out.push(j);
    for (const t of zapping()) {
      const mod = modDoZapping(t.qualificador);
      if (!mod || !t.inicio || t.inicio < agora || t.inicio > agora + DIAS * 86400e3) continue;
      const j = { id: `tv:${norm(t.casa)}|${norm(t.fora)}|${t.inicio}`, h: t.casa, a: t.fora, comp: null, mod, pais: null, inicio: t.inicio };
      if (!repetido(j, 3 * 3600e3)) out.push(j);
    }
    out.sort((a, b) => a.inicio - b.inicio);
    cache = { ts: agora, lista: out };
    return out;
  }

  // o jogo por realizar entre estas equipas (escritas como no site ou de outra maneira parecida); com a hora do jogo,
  // o mais próximo dela (a mesma equipa masculina e feminina pode jogar com a mesma adversária na mesma semana)
  function achar({ h, a, mod = null, inicio = null }, agora = Date.now()) {
    const longe = (j) => (inicio ? Math.abs(j.inicio - inicio) : 0);
    const l = lista(agora).filter((j) => !mod || j.mod === (MOD_SITE[mod] || mod)).sort((x, y) => longe(x) - longe(y));
    return l.find((j) => j.h === h && j.a === a) || l.find((j) => mesmo(j, h, a)) || null;
  }

  async function start() {
    await sleep(90e3); // depois de os resultados em direto terem arrancado
    for (;;) {
      try { await lerSemana(); } catch (e) { log(`[Agenda] ${e.message}`); }
      await sleep(RELER);
    }
  }
  return { ver, lerSemana, lista, achar, start, estado: () => ({ ...estado, espn: espn.size }) };
}
