// Transmissões em direto no YouTube das associações de futebol, do Canal 11 e da FPF (secção Distritais).
//
// Cada associação tem um canal de YouTube onde transmite jogos. O servidor:
//   1. sabe o canal de cada uma (o youtube.json, se lá estiver; senão procura no YouTube o nome da associação e fica
//      com o primeiro canal cujo nome bate certo; o que encontrou fica guardado em data/youtube-canais.json);
//   2. de poucos em poucos minutos, abre o separador «Diretos» (/streams) de cada canal, onde o YouTube põe as
//      transmissões a decorrer e todas as que estão agendadas (com a hora). Só essas contam: as que já acabaram ficam
//      de fora. Se o separador não se deixar ler, usa a página «/live» (que só mostra uma transmissão).
// Os canais das associações estão em CANAIS_CONHECIDOS; as que lá não estão são procuradas pelo nome.
// Não precisa de chave. Os pedidos ao YouTube são espaçados (um a cada YOUTUBE_SEGUNDOS, 5 s por omissão), por isso
// cada canal é revisto a cada 2 minutos.
import fs from "node:fs";
import { sleep, norm, soltar } from "../util.js";
import { ASSOCIACOES } from "./catalogo.js";
import { buscarPor, viaDisponivel, estadoEncaminhamento } from "../ponte.js";

const FICHEIRO = new URL("../../data/youtube-canais.json", import.meta.url);
const CONFIG = new URL("../../youtube.json", import.meta.url);
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
// sem isto, os pedidos vindos da Europa vão parar à página de consentimento de cookies do YouTube
const CABECALHOS = { "User-Agent": UA, "Accept-Language": "pt-PT,pt;q=0.9", Accept: "text/html,*/*;q=0.8", Cookie: "CONSENT=YES+cb; SOCS=CAI" };

// o nome da terra de cada associação, para reconhecer o canal («AF Viseu», «Associação de Futebol de Viseu», «AFV TV»)
const terra = (a) => a.nome.replace(/^AF /, "");
// os canais de cada associação (os que não estão aqui são procurados no YouTube pelo nome). Uma associação pode ter
// mais do que um; as transmissões repetidas aparecem uma vez só.
export const CANAIS_CONHECIDOS = {
  "af-algarve": ["@afalgarve1922"],
  "af-angra": ["UC1YJ_VcfRrzS4hfIBpDP-9A"],
  "af-aveiro": ["@afaveiro_oficial"],
  "af-beja": ["@associacaofutebolbeja"],
  "af-braga": ["@afbragaTV"],
  "af-braganca": ["@af_braganca"],
  "af-castelo-branco": ["@associacaofutebolcastelobr4578"],
  "af-coimbra": ["@af.coimbra"],
  "af-evora": ["@AFevoraTV"],
  "af-guarda": ["@AFGuarda1940"],
  "af-horta": ["https://www.youtube.com/c/Associa%C3%A7%C3%A3odeFuteboldaHorta"],
  "af-leiria": ["@afleiriaoficial"],
  "af-lisboa": ["UCXSPgjw-KXn86J_upO98LWg"], // «AFL TV»
  "af-madeira": ["@AFMadeiraTV"],
  "af-ponta-delgada": ["@afpd_tv"],
  // «af-portalegre»: o «@apftv85» que aqui estava é de um canal brasileiro (Copa, São Caetano, Tatuí…); sem canal conhecido
  "af-porto": ["@associacaodefuteboldoporto"],
  "af-santarem": ["@AFSantarem"],
  "af-setubal": ["@afsetubal2570"],
  "af-viana": ["@AFVC1923"], // «AFVC TV» (o «UCItukc3FMSu7zL-8V2_11Kw» era o mesmo canal)
  "af-vila-real": ["UC733i_NcTy8c9mZJIUN2ewA"],
  "af-viseu": ["@AFViseuTV"],
};
export function canaisBase() {
  return [
    { id: "fpf", nome: "FPF", canal: "@FPF.Oficial", procurar: "FPF Federação Portuguesa de Futebol", reconhece: "federacao portuguesa de futebol|\\bfpf\\b" },
    { id: "canal11", nome: "Canal 11", canal: "@Canal11Oficial", procurar: "Canal 11", reconhece: "^canal ?11" },
    // um registo por canal: o primeiro tem o id da associação, os outros «af-…:2», «af-…:3»
    ...ASSOCIACOES.flatMap((a) => (CANAIS_CONHECIDOS[a.key] || [null]).map((canal, i) => ({
      id: i ? `${a.key}:${i + 1}` : a.key, assoc: a.key, nome: a.nome, procurar: a.longo, canal,
      reconhece: `(associacao de futebol|\\baf\\b|futebol).*${norm(terra(a))}|${norm(terra(a))}.*(futebol|\\baf\\b)`,
    }))),
  ];
}

// endereço da página de um canal a partir do id (UC…), do @nome ou de um endereço completo
export function urlCanal(c) {
  const s = String(c || "").trim();
  if (/^https?:\/\//.test(s)) return s.replace(/\/+$/, "");
  if (/^UC[\w-]{22}$/.test(s)) return `https://www.youtube.com/channel/${s}`;
  if (/^@/.test(s)) return `https://www.youtube.com/${s}`;
  return null;
}

// a página «/live» de um canal: em direto, a transmissão marcada, ou nada
export function lerLive(html) {
  const t = String(html || "");
  const id = t.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})"/)?.[1]
    || t.match(/"videoDetails":\{"videoId":"([\w-]{11})"/)?.[1] || null;
  if (!id) return null;
  const aoVivo = /"isLiveNow":true/.test(t) || /"videoDetails":\{[^}]*"isLive":true/.test(t);
  const marcada = !aoVivo && /"isUpcoming":true/.test(t);
  if (!aoVivo && !marcada) return null; // a página mostra um vídeo antigo, não uma transmissão
  const dec = (s) => { try { return JSON.parse(`"${s}"`); } catch { return s; } };
  const titulo = t.match(/<meta name="title" content="([^"]*)"/)?.[1] || dec(t.match(/"videoDetails":\{[^}]*?"title":"((?:[^"\\]|\\.)*)"/)?.[1] || "");
  const canal = dec(t.match(/"ownerChannelName":"((?:[^"\\]|\\.)*)"/)?.[1] || t.match(/"author":"((?:[^"\\]|\\.)*)"/)?.[1] || "");
  const inicio = +(t.match(/"scheduledStartTime":"(\d{9,11})"/)?.[1] || 0) * 1000 || Date.parse(t.match(/"startTimestamp":"([^"]+)"/)?.[1] || "") || null;
  const espetadores = +(t.match(/"concurrentViewers":"(\d+)"/)?.[1] || 0) || null;
  return {
    videoId: id, titulo: entidades(titulo), canal, aoVivo, marcada, inicio, espetadores,
    url: `https://www.youtube.com/watch?v=${id}`, imagem: `https://i.ytimg.com/vi/${id}/${aoVivo ? "hqdefault_live" : "hqdefault"}.jpg`,
  };
}
const entidades = (s) => String(s || "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

// o JSON que o YouTube põe na página (ytInitialData)
function dadosIniciais(html) {
  const t = String(html || "");
  const i = t.search(/(?:var ytInitialData|window\["ytInitialData"\])\s*=\s*\{/);
  if (i < 0) return null;
  const ini = t.indexOf("{", i);
  const fim = t.indexOf(";</script>", ini);
  if (fim < 0) return null;
  try { return JSON.parse(t.slice(ini, fim)); } catch { return null; }
}
const textoDe = (x) => (x == null ? "" : typeof x === "string" ? x : x.simpleText || x.content || (x.runs || []).map((r) => r.text).join(""));

// o separador «Diretos» (/streams) de um canal: as transmissões a decorrer e as agendadas (as que já acabaram, não).
// Devolve null se a página não trouxer a lista (para se usar a «/live»).
export function lerStreams(html) {
  const dados = dadosIniciais(html);
  if (!dados) return null;
  const canal = textoDe(dados.metadata?.channelMetadataRenderer?.title) || textoDe(dados.header?.pageHeaderRenderer?.pageTitle) || "";
  const out = new Map();
  let vistos = 0;
  const juntar = (d) => { if (d.videoId && !out.has(d.videoId)) out.set(d.videoId, d); };
  const ver = (o) => {
    if (!o || typeof o !== "object") return;
    if (Array.isArray(o)) { for (const x of o) ver(x); return; }
    // formato clássico
    const r = o.videoRenderer || o.gridVideoRenderer;
    if (r?.videoId) {
      vistos++;
      const estilos = JSON.stringify([r.thumbnailOverlays || [], r.badges || []]);
      const aoVivo = /"style":"LIVE"|BADGE_STYLE_TYPE_LIVE_NOW/.test(estilos);
      const inicio = +(r.upcomingEventData?.startTime || 0) * 1000 || null;
      const marcada = !aoVivo && (!!r.upcomingEventData || /"style":"UPCOMING"/.test(estilos));
      if (aoVivo || marcada) {
        const vistas = textoDe(r.viewCountText);
        juntar({ videoId: r.videoId, titulo: textoDe(r.title), aoVivo, marcada, inicio, espetadores: aoVivo ? +(vistas.replace(/\D/g, "")) || null : null });
      }
      return;
    }
    // formato novo («lockup»)
    const l = o.lockupViewModel;
    if (l?.contentId && /VIDEO/i.test(l.contentType || "VIDEO")) {
      vistos++;
      const tudo = JSON.stringify(l);
      const aoVivo = /BADGE_STYLE_LIVE|"text":"(LIVE|AO VIVO|EM DIRETO|DIRETO)"/i.test(tudo);
      const inicio = +(tudo.match(/"startTime":"(\d{9,11})"/)?.[1] || 0) * 1000 || null;
      const marcada = !aoVivo && (!!inicio || /UPCOMING|SCHEDULED|"text":"(Brevemente|Em breve|Coming soon|Upcoming|Scheduled|Agendad[oa]|Estreia|Premieres?|Pr[oó]ximamente)|Notify me|Notificar-me|Receber notifica/i.test(tudo));
      if (aoVivo || marcada) {
        juntar({ videoId: l.contentId, titulo: textoDe(l.metadata?.lockupMetadataViewModel?.title), aoVivo, marcada, inicio, espetadores: aoVivo ? +(tudo.match(/"text":"([\d.,\s]+) (?:watching|a ver|espetadores)/i)?.[1] || "").replace(/\D/g, "") || null : null });
      }
      return;
    }
    for (const k in o) ver(o[k]);
  };
  ver(dados.contents || dados);
  const lista = [...out.values()].map((d) => ({
    ...d, titulo: entidades(d.titulo), canal, url: `https://www.youtube.com/watch?v=${d.videoId}`,
    imagem: `https://i.ytimg.com/vi/${d.videoId}/${d.aoVivo ? "hqdefault_live" : "hqdefault"}.jpg`,
  }));
  return { canal, lista, vistos };
}

// a hora de início de uma transmissão agendada, na página do vídeo
export function horaMarcada(html) {
  const t = String(html || "");
  return +(t.match(/"scheduledStartTime":"(\d{9,11})"/)?.[1] || 0) * 1000 || Date.parse(t.match(/"startTimestamp":"([^"]+)"/)?.[1] || "") || null;
}

// pesquisa de canais no YouTube: [{ id, titulo }] pela ordem dos resultados
export function lerPesquisaCanais(html) {
  const out = [];
  for (const m of String(html || "").matchAll(/"channelRenderer":\{"channelId":"(UC[\w-]{22})","title":\{"simpleText":"((?:[^"\\]|\\.)*)"/g)) {
    let titulo = m[2];
    try { titulo = JSON.parse(`"${m[2]}"`); } catch { /* fica */ }
    if (!out.some((x) => x.id === m[1])) out.push({ id: m[1], titulo });
  }
  return out;
}

export function createYoutube({ log = () => {} } = {}) {
  const ativo = process.env.YOUTUBE_DIRETOS !== "0";
  const GAP = Math.max(3, Number(process.env.YOUTUBE_SEGUNDOS) || 5) * 1000;
  // canais: os de base, com o que estiver no youtube.json por cima ({ "canais": [{ "id": "af-viseu", "canal": "@…" }] })
  let extra = [];
  try { extra = JSON.parse(fs.readFileSync(CONFIG, "utf8")).canais || []; } catch { /* sem youtube.json */ }
  const canais = canaisBase().map((c) => ({ ...c, ...(extra.find((e) => e.id === c.id) || {}) }));
  for (const e of extra) if (!canais.some((c) => c.id === e.id) && e.canal) canais.push({ nome: e.id, ...e });
  let guardado = {};
  try { guardado = JSON.parse(fs.readFileSync(FICHEIRO, "utf8")); } catch { /* primeira vez */ }
  const gravar = () => { try { fs.mkdirSync(new URL("../../data", import.meta.url), { recursive: true }); fs.writeFileSync(FICHEIRO, JSON.stringify(guardado)); } catch { /* */ } };
  const estado = Object.fromEntries(canais.map((c) => [c.id, { ultimo: null, erro: null, diretos: [], via: null }]));
  const geral = { pedidos: 0, erros: 0, pausaAte: 0, ultimoErro: null, emCurso: null, voltas: 0, ultimaVolta: null, via: "direto", falhasDiretas: 0, diretoDeNovo: 0, pelasPontes: 0, errosPontes: null };
  const NOMES_VIA = { ponte: "Cloudflare/Netlify", ponte2: "2.ª ponte", ponte3: "3.ª ponte", google: "Google Apps Script", jina: "Jina Reader" };
  const horas = new Map(); // videoId → hora de início de um agendado

  // Cada pedido tem um limite rígido (a ligação, a resposta e o corpo): um pedido pendurado não pode parar o ciclo.
  // O YouTube não responde a alguns servidores de alojamento (no Northflank, os pedidos ficam pendurados): ao fim de
  // duas falhas seguidas sem resposta, os pedidos passam pelas pontes gratuitas, por esta ordem: o Cloudflare Worker
  // (PONTE_URL), o Google Apps Script (PONTE_GOOGLE_URL) e o Jina Reader (r.jina.ai, sem chave). Uma ponte que ainda
  // não tenha o YouTube na lista fica de lado 6 horas. De hora a hora volta-se a experimentar o caminho direto.
  // YOUTUBE_VIA=direto ou =pontes fixa um dos caminhos.
  const VIA = process.env.YOUTUBE_VIA === "jina" ? "pontes" : process.env.YOUTUBE_VIA || "auto";
  const PONTES = ["ponte", "ponte2", "ponte3", "google", "jina"];
  // o ritmo pelas pontes: o Cloudflare aguenta o mesmo do direto; o Google e o Jina têm limites mais curtos
  const GAP_PONTE = { ponte: GAP, ponte2: GAP, ponte3: GAP, google: Math.max(GAP, 15000), jina: Math.max(GAP, (Number(process.env.YOUTUBE_JINA_SEGUNDOS) || 8) * 1000) };
  const deLado = new Map(); // ponte → até quando fica de lado
  const RELAY_FRESCO = 8 * 60e3;
  const comPrazo = (promessa, limite, msg) => {
    let t;
    return Promise.race([promessa, new Promise((_, rej) => { t = setTimeout(() => rej(new Error(msg)), limite); })]).finally(() => clearTimeout(t));
  };
  async function pedirDireto(url, limite) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), limite);
    try {
      return await comPrazo((async () => {
        const r = await fetch(url, { headers: CABECALHOS, redirect: "follow", signal: ctl.signal });
        if (r.status === 429) { geral.pausaAte = Date.now() + 30 * 60e3; throw Object.assign(new Error("o YouTube pediu uma pausa (429)"), { status: 429 }); }
        if (!r.ok) throw Object.assign(new Error(`o YouTube respondeu ${r.status}`), { status: r.status });
        const html = await r.text();
        if (/consent\.youtube\.com|before you continue to youtube|antes de continuar para o youtube/i.test(r.url + html.slice(0, 3000))) throw new Error("o YouTube mostrou a página de consentimento de cookies");
        return html;
      })(), limite, `o YouTube não respondeu em ${limite / 1000} s`);
    } finally { clearTimeout(t); }
  }
  // pelas pontes, pela ordem; a primeira que trouxer a página fica a ser a via
  async function pedirPontes(url) {
    const erros = [];
    const configuradas = new Set(estadoEncaminhamento().pontes.map((p) => p.id));
    for (const id of PONTES) {
      // (o Jina no limite do minuto não fica de fora: espera-se pela vez, mais abaixo)
      if ((deLado.get(id) || 0) > Date.now() || !configuradas.has(id) || (id !== "jina" && !viaDisponivel(id, url))) continue;
      const prazo = id === "google" || id === "jina" ? 45000 : 25000;
      try {
        let r;
        // o Jina tem um limite por minuto (partilhado com as outras leituras): espera-se pela vez
        for (let i = 0; ; i++) {
          try { r = await comPrazo(buscarPor(id, url, { headers: CABECALHOS, signal: AbortSignal.timeout(prazo - 5000) }), prazo, `sem resposta em ${prazo / 1000} s`); break; } catch (e) {
            if (!e.semVia || i >= 3) throw e;
            await sleep(15000);
          }
        }
        if (r.status === 429) throw Object.assign(new Error("o YouTube pediu uma pausa (429)"), { status: 429 });
        if (!r.ok) throw Object.assign(new Error(`o YouTube respondeu ${r.status}`), { status: r.status });
        const html = await comPrazo(r.text(), prazo, `a página não chegou em ${prazo / 1000} s`);
        if (geral.via !== id) log(`[YouTube] a ler pela ponte ${NOMES_VIA[id] || id}`);
        geral.via = id;
        geral.pelasPontes++;
        return html;
      } catch (e) {
        erros.push(`${NOMES_VIA[id] || id}: ${e.message}`);
        // a ponte não tem o YouTube na lista (ou a chave está errada): fica de lado umas horas
        deLado.set(id, Date.now() + (e.longo ? 6 * 3600e3 : 10 * 60e3));
      }
    }
    geral.errosPontes = erros;
    throw new Error(erros.length ? `nenhuma ponte trouxe a página (${erros.join("; ")})` : "não há pontes disponíveis para o YouTube");
  }
  async function pedir(url, limite = 25000) {
    geral.pedidos++;
    geral.emCurso = { url, via: geral.via, desde: new Date().toISOString() };
    try {
      if (VIA === "pontes" || (VIA === "auto" && geral.via !== "direto" && Date.now() < geral.diretoDeNovo)) return await pedirPontes(url);
      try {
        const html = await pedirDireto(url, limite);
        geral.falhasDiretas = 0;
        if (geral.via !== "direto") { geral.via = "direto"; log("[YouTube] o caminho direto voltou a funcionar"); }
        return html;
      } catch (e) {
        if (e.status || VIA === "direto") throw e; // o YouTube respondeu (404, 429…): não é falta de ligação
        if (++geral.falhasDiretas < 2) throw e;
        if (geral.via === "direto") log(`[YouTube] o YouTube não responde a este servidor (${e.message}); passo a ler pelas pontes`);
        geral.via = "pontes";
        geral.diretoDeNovo = Date.now() + 3600e3;
        return await pedirPontes(url);
      }
    } finally {
      geral.emCurso = null;
    }
  }

  // o canal de um organizador: o do youtube.json, o já encontrado, ou procura-se no YouTube pelo nome
  async function canalDe(c) {
    if (c.canal) return urlCanal(c.canal);
    const g = guardado[c.id];
    if (g?.canalId) return urlCanal(g.canalId);
    if (g?.procuradoEm && Date.now() - g.procuradoEm < 7 * 86400e3) return null; // não encontrado: volta a procurar daqui a uma semana
    const html = await pedir(`https://www.youtube.com/results?search_query=${encodeURIComponent(c.procurar)}&sp=EgIQAg%253D%253D`);
    const re = new RegExp(c.reconhece, "i");
    const achado = lerPesquisaCanais(html).find((x) => re.test(norm(x.titulo)));
    guardado[c.id] = soltar({ canalId: achado?.id || null, titulo: achado?.titulo || null, procuradoEm: Date.now() });
    gravar();
    if (achado) log(`[YouTube] ${c.nome}: canal «${achado.titulo}» (${achado.id})`);
    else log(`[YouTube] ${c.nome}: não encontrei o canal (põe-no no youtube.json)`);
    return achado ? urlCanal(achado.id) : null;
  }

  async function correr() {
    log(`[YouTube] diretos de ${canais.length} canais (associações, Canal 11 e FPF), um a cada ${GAP / 1000} s`);
    for (let i = 0; ; i = (i + 1) % canais.length) {
      if (Date.now() < geral.pausaAte) { await sleep(Math.min(60e3, geral.pausaAte - Date.now())); continue; }
      // o GitHub está a enviar os diretos (o workflow youtube-diretos): o servidor não precisa de pedir nada
      if (geral.relay && Date.now() - geral.relay.ts < RELAY_FRESCO) { geral.batida = Date.now(); await sleep(30e3); continue; }
      const c = canais[i];
      const e = estado[c.id];
      try {
        const base = await canalDe(c);
        if (base) {
          // o separador «Diretos»: todas as transmissões agendadas e as que estão a decorrer
          let lista = null;
          const st = lerStreams(await pedir(`${base}/streams`));
          if (st && st.vistos > 0) { lista = st.lista; e.via = "streams"; } else if (st && !st.vistos) { lista = []; e.via = "streams (vazio)"; }
          // o separador não se deixou ler (o YouTube mudou o formato?): a página «/live», que só mostra uma
          if (!st) {
            const d = lerLive(await pedir(`${base}/live`));
            lista = d ? [d] : [];
            e.via = "live";
          }
          // a lista nova do YouTube não traz a hora dos agendados: lê-se na página do vídeo (uma vez por vídeo)
          for (const d of lista) {
            if (!d.marcada || d.inicio) continue;
            // (uma leitura que falhou volta a ser tentada na volta seguinte; uma página sem hora, só daqui a 1 h)
            const h = horas.get(d.videoId);
            if (!h || (!h.inicio && Date.now() - h.ts > 3600e3)) {
              try { horas.set(d.videoId, { inicio: horaMarcada(await pedir(`https://www.youtube.com/watch?v=${d.videoId}`)), ts: Date.now() }); } catch { /* fica para a próxima volta */ }
              if (horas.size > 500) horas.delete(horas.keys().next().value);
            }
            d.inicio = horas.get(d.videoId)?.inicio || null;
          }
          const nomeCanal = st?.canal || guardado[c.id]?.titulo || c.nome;
          for (const d of lista) {
            if (!d.canal) d.canal = nomeCanal;
            if (d.aoVivo && !e.diretos.some((x) => x.videoId === d.videoId && x.aoVivo)) log(`[YouTube] em direto em ${c.nome}: ${d.titulo}`);
          }
          e.diretos = soltar(lista.map((d) => ({ ...d, org: c.assoc || c.id, nomeOrg: c.nome })));
          if (st?.canal && !guardado[c.id]?.titulo) { guardado[c.id] = { ...guardado[c.id], titulo: st.canal }; gravar(); }
          e.canalUrl = base;
        }
        e.ultimo = Date.now();
        e.erro = base ? null : "canal por encontrar";
      } catch (err) {
        geral.erros++;
        e.erro = err.message;
        geral.ultimoErro = { canal: c.id, erro: err.message, ts: Date.now() };
      }
      if (i === canais.length - 1) { geral.voltas++; geral.ultimaVolta = new Date().toISOString(); }
      geral.batida = Date.now();
      await sleep(GAP_PONTE[geral.via] || GAP);
    }
  }

  return {
    start() {
      if (!ativo) return;
      // se o ciclo parar (um erro inesperado), recomeça; o vigia confirma de minuto a minuto que ele anda
      const arrancar = () => correr().catch((e) => { log(`[YouTube] o ciclo parou (${e.message}); recomeça daqui a 1 min`); setTimeout(arrancar, 60e3); });
      arrancar();
      setInterval(() => {
        if (geral.batida && Date.now() - geral.batida > 5 * 60e3 && Date.now() > geral.pausaAte) log(`[YouTube] o ciclo está parado há ${Math.round((Date.now() - geral.batida) / 60e3)} min${geral.emCurso ? ` (à espera de ${geral.emCurso.url})` : ""}`);
      }, 60e3).unref?.();
    },
    // os diretos lidos por outro sítio (o workflow do GitHub, que chega ao YouTube): { canalId: [transmissões] }
    receber(porCanal = {}, origem = "relay") {
      let n = 0;
      const txt = (v, max) => String(v ?? "").slice(0, max);
      for (const c of canais) {
        const lista = porCanal[c.id];
        if (!Array.isArray(lista)) continue;
        const e = estado[c.id];
        e.diretos = lista.filter((d) => /^[\w-]{11}$/.test(d?.videoId || "") && (d.aoVivo || d.marcada)).slice(0, 30).map((d) => ({
          videoId: d.videoId, titulo: txt(d.titulo, 200), canal: txt(d.canal || c.nome, 100), aoVivo: !!d.aoVivo, marcada: !d.aoVivo && !!d.marcada,
          inicio: Number.isFinite(+d.inicio) && +d.inicio > 0 ? +d.inicio : null, espetadores: Number.isFinite(+d.espetadores) && +d.espetadores > 0 ? +d.espetadores : null,
          url: `https://www.youtube.com/watch?v=${d.videoId}`, imagem: `https://i.ytimg.com/vi/${d.videoId}/${d.aoVivo ? "hqdefault_live" : "hqdefault"}.jpg`,
          org: c.assoc || c.id, nomeOrg: c.nome,
        }));
        e.ultimo = Date.now();
        e.erro = null;
        e.via = origem;
        if (porCanal[`${c.id}#nome`] && !guardado[c.id]?.titulo) guardado[c.id] = { ...guardado[c.id], titulo: txt(porCanal[`${c.id}#nome`], 100) };
        n++;
      }
      geral.relay = { ts: Date.now(), origem, canais: n };
      return n;
    },
    diretos() {
      const lista = [...new Map(Object.values(estado).flatMap((e) => e.diretos || []).map((d) => [d.videoId, d])).values()];
      // uma transmissão marcada há mais de 3 horas já não é «a seguir»
      const agora = Date.now();
      return {
        aoVivo: lista.filter((d) => d.aoVivo).sort((a, b) => (b.espetadores || 0) - (a.espetadores || 0)),
        aSeguir: lista.filter((d) => d.marcada && (!d.inicio || d.inicio > agora - 3 * 3600e3)).sort((a, b) => (a.inicio || 9e15) - (b.inicio || 9e15)),
      };
    },
    estado: () => ({
      ativo, ...geral, batida: geral.batida ? new Date(geral.batida).toISOString() : null,
      relay: geral.relay ? { ...geral.relay, quando: new Date(geral.relay.ts).toISOString(), ativo: Date.now() - geral.relay.ts < RELAY_FRESCO } : null,
      canais: canais.map((c) => ({ id: c.id, nome: c.nome, canal: c.canal || guardado[c.id]?.canalId || null, nomeDoCanal: guardado[c.id]?.titulo || null, url: estado[c.id]?.canalUrl || null, ultimaLeitura: estado[c.id]?.ultimo ? new Date(estado[c.id].ultimo).toISOString() : null, erro: estado[c.id]?.erro || null, via: estado[c.id]?.via || null, emDireto: (estado[c.id]?.diretos || []).filter((d) => d.aoVivo).length, agendados: (estado[c.id]?.diretos || []).filter((d) => d.marcada).length })),
    }),
  };
}
