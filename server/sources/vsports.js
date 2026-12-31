// Vídeos oficiais da Liga Portugal (VSPORTS, vsports.pt): cada golo da Liga Portugal Betclic, da Liga 2 e das
// taças é publicado ali poucos minutos depois de acontecer, com o formato fixo
// «GOLO! Braga, J. Wind aos 83', Braga 1-0 Estoril», e os resumos no fim de cada jogo.
// É um site público português, que não bloqueia servidores de alojamento como o Reddit.
import { sleep, lerTexto, formatador, soltar } from "../util.js";
import { simil } from "./zapping.js";

const PAGINA = process.env.VSPORTS_PAGINA || "https://vsports.pt/";
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", "#39": "'", "#039": "'" };
const decode = (s) => String(s || "").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&([a-z#0-9]+);/gi, (m, n) => ENT[n] ?? m);
const texto = (h) => decode(String(h || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

// «2026-09-14 22:34:05», hora de Lisboa → instante
function deLisboa(s) {
  const m = String(s).match(/(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})/);
  if (!m) return null;
  const palpite = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
  const fuso = formatador("en-GB", { timeZone: "Europe/Lisbon", timeZoneName: "longOffset" }).format(new Date(palpite));
  const o = fuso.match(/GMT([+-])(\d{2}):(\d{2})/);
  return palpite - (o ? (o[1] === "-" ? -1 : 1) * (+o[2] * 60 + +o[3]) * 60000 : 0);
}

// título → equipas, resultado, jogador, minuto e categoria
export function lerTitulo(t) {
  const g = t.match(/^GOLO!\s*(.+?),\s*(.+?)\s+aos\s+(\d+)'?(?:\s*\+\s*(\d+)'?)?,\s*(.+?)\s+(\d+)\s*-\s*(\d+)\s+(.+)$/i);
  if (g) {
    const [, equipa, jogador, min, extra, home, hs, as, away] = g;
    const autogolo = /\(p\.?\s?b\.?\)/i.test(jogador);
    const casa = simil(equipa, home) >= simil(equipa, away);
    return {
      categoria: "goal",
      info: {
        home_team: home.trim(), away_team: away.trim(), score: `${hs}-${as}`, scorer_side: casa ? "home" : "away",
        player: `${jogador.replace(/\s*\(p\.?\s?b\.?\)\s*/i, "").trim()}${autogolo ? " (a.g.)" : ""}`, minute: extra ? `${min}+${extra}` : min, opponent: null,
      },
    };
  }
  const r = t.match(/^(.*?)(?:\s*\([^)]*\))?:?\s*Resumo\s+(.+?)\s+(\d+)\s*-\s*(\d+)\s+(.+)$/i);
  if (r) return { categoria: "highlight", competicao: r[1].trim() || null, info: { home_team: r[2].trim(), away_team: r[5].trim(), score: `${r[3]}-${r[4]}`, scorer_side: null, player: null, minute: null, opponent: null } };
  return { categoria: null, info: null };
}

// a competição, pelo endereço do jogo (…/vsports/jogo/i-liga/estoril-alverca/30495), com o nome que o site lhe dá
const COMPETICAO = { "i-liga": "Liga Portugal", "ii-liga": "Liga 2", "taca-portugal": "Taça de Portugal", "taca-liga": "Taça da Liga", supertaca: "Supertaça" };
const RECENTE = 24 * 3600e3; // só interessa o último dia: ao arrancar, não se descarregam as imagens da jornada inteira

// Cada vídeo é um cartão «<a class="video-btn" data-title="…" data-share="…/vod/…-136082" data-embed="<iframe … src='…'>"
// data-match="…">», com a imagem lá dentro e a hora a seguir. A página repete os cartões (computador e telemóvel).
export function lerPagina(html) {
  const out = new Map();
  for (const c of String(html || "").split(/<a\b(?=[^>]*\bclass="[^"]*\bvideo-btn\b)/i).slice(1)) {
    const attr = (n) => decode(c.match(new RegExp(`\\b${n}="([^"]*)"`, "i"))?.[1]);
    const titulo = texto(attr("data-title"));
    const href = attr("data-share").replace(/[?#].*$/, "");
    const id = href.match(/^https:\/\/vsports\.pt\/vsports\/vod\/[\w-]*?-?(\d+)$/)?.[1];
    const quando = deLisboa(c.match(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/)?.[0] || "");
    if (!id || !quando || out.has(id) || !/^GOLO!|\bResumo\s/i.test(titulo)) continue;
    const { categoria, info, competicao } = lerTitulo(titulo);
    const img = c.match(/<img\b[^>]*?\b(?:data-src|src)="(https:\/\/[^"]+\.(?:jpe?g|png|webp))"/i)?.[1];
    // o leitor que a própria VSPORTS dá para pôr noutros sites
    const leitor = c.match(/<iframe\b[^>]*?\bsrc='(https:\/\/vsports\.pt\/vsports\/embd\/[\w-]+)/i)?.[1];
    out.set(id, {
      fonte: "vsports",
      post_id: `vsports:vod:${id}`,
      crosspost_of: null,
      canal: "vsports",
      regiao: "pt",
      title: titulo,
      reddit_url: href, // ligação para a publicação original
      video_url: href,
      hls: null, mp4: null, height: null, iframe: leitor ? `${leitor}?autostart=true` : null,
      thumbnail: img ? decode(img) : null,
      author: "VSPORTS",
      flair: "",
      created_time: quando,
      categoria, info,
      competicao: COMPETICAO[attr("data-match").match(/\/jogo\/([\w-]+)\//)?.[1]] || competicao || null,
    });
  }
  return [...out.values()];
}

export function startVsports(add, log, estado = {}) {
  if (process.env.VSPORTS === "0") return;
  const ritmo = Math.max(10, Number(process.env.VSPORTS_SEGUNDOS) || 20) * 1000;
  (async () => {
    log(`[VSPORTS] golos e resumos oficiais da Liga Portugal, a cada ${ritmo / 1000} s`);
    let espera = ritmo;
    for (;;) {
      try {
        const res = await fetch(PAGINA, { headers: { "User-Agent": UA, "Accept-Language": "pt-PT,pt;q=0.9" } });
        if (!res.ok) throw new Error(`o VSPORTS respondeu ${res.status}`);
        const lidos = soltar(lerPagina(await lerTexto(res)));
        if (!lidos.length) throw new Error("não encontrei vídeos na página (o VSPORTS pode ter mudado o formato)");
        // um de cada vez, do mais antigo para o mais recente
        for (const v of lidos.sort((a, b) => a.created_time - b.created_time)) if (Date.now() - v.created_time < RECENTE) await add(v);
        Object.assign(estado, { ok: true, erro: null, ultimo: Date.now(), comVideo: lidos.length });
        espera = ritmo;
      } catch (e) {
        Object.assign(estado, { ok: false, erro: e.message });
        espera = Math.min(10 * 60e3, espera * 2);
        log(`[VSPORTS] ${e.message}`);
      }
      await sleep(espera);
    }
  })();
}
