// Secção «Distritais»: uma coluna por associação de futebol, à maneira da «Ronda pela atualidade», com as notícias e
// os comunicados da própria associação, a imprensa que fala dela e os posts mais recentes do Instagram dos clubes. Os dados vêm de /api/distritais; o que é novo chega pelos eventos «distrital» (posts) e «oficial»
// (notícias, que o App passa como evento da janela «distrital-noticia»). As imagens passam pelo servidor.
// Por cima de tudo, a escolha da associação e da competição, os jogos das distritais que estão em direto
// (/api/pt/aovivo) e as transmissões nos canais de YouTube das associações, do Canal 11 e da FPF
// (/api/distritais/diretos). A Liga 3 e os Campeonatos de Portugal e dos Açores não aparecem aqui: os jogos deles estão
// nos «Jogos a decorrer» da Ronda pela atualidade, onde também aparecem os das distritais (com a mesma escolha).
// os logótipos que passam pelo servidor vêm com o endereço relativo (/api/distritais/logo…); os que faltam escondem-se
const logoSrc = (u) => (u && u.startsWith("/") ? (import.meta.env.VITE_API_URL || "") + u : u);
const escondeImg = (e) => { e.currentTarget.style.display = "none"; };
import { useEffect, useMemo, useRef, useState } from "react";
import { useLingua } from "./linguas.js";

// abaixo da II Liga: as provas das associações (de qualquer modalidade) e, da FPF, a Liga 3, o Campeonato de
// Portugal e o dos Açores. As provas regionais que chegaram como da FPF (pelo Sofascore) contam pelo nível ou pelo nome
const NACIONAIS_BAIXO = /liga 3|campeonato de portugal|campeonato (de futebol )?dos a[cç]ores/i;
const REGIONAL = /\bAF\b|associa[cç][aã]o de futebol|distrital|divis[aã]o de (elite|honra)|pr[oó][ -]?nacional|\bsabseg\b/i;
export const daBase = (j) => String(j.org || "").startsWith("af-") || j.nivel === "distrital"
  || (j.org === "fpf" && (((j.mod || "futebol") === "futebol" && NACIONAIS_BAIXO.test(j.compNome || "")) || REGIONAL.test(j.compNome || "")));
// só as distritais: sem a Liga 3 e os Campeonatos de Portugal e dos Açores, que são da FPF
export const ehDistrital = (j) => daBase(j) && !(j.org === "fpf" && NACIONAIS_BAIXO.test(j.compNome || ""));
// em direto só quando alguém disse que está a decorrer e dentro da hora do jogo (até meia hora depois do fim provável);
// os que deviam ter começado e de que ninguém disse nada («sem informação») não contam como em direto
const DURACAO_MIN = { futebol: 115, futsal: 95 };
const passouDaHora = (j, agora = Date.now()) => !!j.inicio && !j.semHora && agora > j.inicio + ((DURACAO_MIN[j.mod] || 115) + 30) * 60000;
export const AO_VIVO = (j) => ["direto", "intervalo"].includes(j.estado) && !passouDaHora(j);
const hhmm = (t) => new Date(t).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Lisbon" });
const diaDe = (t) => new Date(t).toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon" });

// a associação e a competição escolhidas (guardadas neste browser): valem para esta secção e para os jogos das distritais
// nos «Jogos a decorrer» da Ronda
export const TODAS = "todas";
export function lerEscolha() {
  try { const e = JSON.parse(localStorage.getItem("dist-escolha") || "null"); if (e?.org) return { org: e.org, comp: e.comp || TODAS }; } catch { /* */ }
  return { org: TODAS, comp: TODAS };
}
export const guardarEscolha = (e) => { try { localStorage.setItem("dist-escolha", JSON.stringify(e)); } catch { /* */ } };
export const naEscolha = (j, e) => (e.org === TODAS || j.org === e.org) && (e.comp === TODAS || j.comp === e.comp);

// as provas da FPF que não são das distritais, nos títulos das transmissões
const grupoDoTexto = (t) => (/liga 3/i.test(t) ? "liga3" : /campeonato de portugal/i.test(t) ? "cp" : /campeonato (de futebol )?dos a[cç]ores/i.test(t) ? "acores" : null);
const NOMES_GRUPO = { fpf: "FPF", canal11: "Canal 11" };
const videoDistrital = (v) => String(v.org || "").startsWith("af-") || !grupoDoTexto(v.titulo || "");
const POR_VEZ = 60;

// a escolha da associação e da competição, os jogos em direto e as transmissões do YouTube
function FaixasDaBase({ API, agora, orgs = [], escolha, setEscolha }) {
  const { f } = useLingua();
  const [jogos, setJogos] = useState(null); // os jogos de hoje das distritais (só se mostram os que estão em direto)
  const [yt, setYt] = useState(null);
  const [provas, setProvas] = useState({}); // associação → as competições dela
  useEffect(() => {
    const ler = () => {
      fetch(`${API}/api/pt/aovivo`).then((r) => r.json()).then((l) => setJogos(Array.isArray(l) ? l.filter(ehDistrital) : [])).catch(() => {});
      fetch(`${API}/api/distritais/diretos`).then((r) => r.json()).then(setYt).catch(() => {});
    };
    ler();
    const t = setInterval(ler, 30e3);
    // o resultado que muda chega logo pelo stream do site
    const mudou = (e) => { const j = e.detail; if (j?.id && ehDistrital(j)) setJogos((l) => (l ? [...l.filter((x) => x.id !== j.id), j] : l)); };
    window.addEventListener("pt-jogo", mudou);
    return () => { clearInterval(t); window.removeEventListener("pt-jogo", mudou); };
  }, [API]);
  const { org, comp } = escolha;
  useEffect(() => {
    if (org === TODAS || provas[org]) return;
    fetch(`${API}/api/pt/provas?org=${encodeURIComponent(org)}`).then((r) => r.json()).then((l) => { if (Array.isArray(l)) setProvas((x) => ({ ...x, [org]: l })); }).catch(() => {});
  }, [API, org]); // eslint-disable-line react-hooks/exhaustive-deps

  const vivos = (jogos || []).filter(AO_VIVO);
  const pos = (k) => { const i = orgs.findIndex((o) => o.key === k); return i < 0 ? 999 : i; };
  const nomeDe = (k) => orgs.find((o) => o.key === k)?.nome || NOMES_GRUPO[k] || (jogos || []).find((j) => j.org === k)?.orgNome || k;
  // as associações por ordem alfabética (a escolhida aparece sempre, mesmo antes de a lista chegar)
  const aEscolher = [...orgs, ...(org === TODAS || orgs.some((o) => o.key === org) ? [] : [{ key: org, nome: nomeDe(org) }])].sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
  const nVivos = (quais) => vivos.filter(quais).length;
  const rotulo = (nome, n) => (n ? `${nome} · ${f("{n} em direto", { n })}` : nome);
  // as competições: as que o site conhece e as que têm jogos hoje, com as que estão em direto primeiro
  const comps = org === TODAS ? [] : [...new Map([...(provas[org] || []), ...(jogos || []).filter((j) => j.org === org).map((j) => ({ id: j.comp, nome: j.compNome }))].map((c) => [c.id, c])).values()]
    .map((c) => ({ ...c, n: nVivos((j) => j.comp === c.id) })).sort((a, b) => !!b.n - !!a.n);
  const ver = vivos.filter((j) => naEscolha(j, escolha)).sort((a, b) => pos(a.org) - pos(b.org) || String(a.compNome).localeCompare(String(b.compNome), "pt") || (a.inicio || 0) - (b.inicio || 0));
  const porComecar = (jogos || []).filter((j) => naEscolha(j, escolha) && j.estado === "agendado" && !j.semHora && j.inicio > agora).sort((a, b) => a.inicio - b.inicio);
  const videos = yt ? [...(yt.aoVivo || []), ...(yt.aSeguir || [])].filter(videoDistrital).filter((x) => org === TODAS || x.org === org) : [];
  const posV = (x) => (x.org === "fpf" ? 1000 : x.org === "canal11" ? 1001 : pos(x.org));
  // os vídeos arrumados por associação (com o nome dela antes de cada grupo, quando se veem todas)
  const videosVer = [];
  for (const x of [...videos].sort((a, b) => (b.aoVivo ? 1 : 0) - (a.aoVivo ? 1 : 0) || posV(a) - posV(b) || (a.inicio || 9e15) - (b.inicio || 9e15))) {
    if (org === TODAS && videosVer.at(-1)?.x?.org !== x.org) videosVer.push({ sep: x.org });
    videosVer.push({ x });
  }
  if (!jogos && !yt) return null;
  return (
    <>
      <div className="descolha" role="group" aria-label={f("Resultados que queres ver")}>
        <label>{f("Associação")}
          <select value={org} onChange={(e) => setEscolha({ org: e.target.value, comp: TODAS })}>
            <option value={TODAS}>{rotulo(f("Todas as associações"), vivos.length)}</option>
            {aEscolher.map((o) => <option key={o.key} value={o.key} translate="no">{rotulo(o.nome, nVivos((j) => j.org === o.key))}</option>)}
          </select>
        </label>
        <label>{f("Competição")}
          <select value={comps.some((c) => c.id === comp) ? comp : TODAS} disabled={org === TODAS} onChange={(e) => setEscolha({ org, comp: e.target.value })}>
            <option value={TODAS}>{f(org === TODAS ? "Escolhe primeiro a associação" : "Todas as competições")}</option>
            {comps.map((c) => <option key={c.id} value={c.id}>{rotulo(c.nome, c.n)}</option>)}
          </select>
        </label>
        {org !== TODAS && <button className="textbtn" onClick={() => setEscolha({ org: TODAS, comp: TODAS })}>{f("Limpar")}</button>}
      </div>
      {jogos && <JogosDaBase jogos={ver} porComecar={porComecar} titulo={org === TODAS ? null : nomeDe(org)} />}
      {yt && <DiretosYoutube itens={videosVer} d={yt} agora={agora} nomeDe={nomeDe} titulo={org === TODAS ? f("Canais das associações, do Canal 11 e da FPF") : nomeDe(org)} />}
    </>
  );
}

// separador com o nome da associação, no meio da faixa dos vídeos
const Separador = ({ nome, video }) => <li className={`dsep ${video ? "v" : ""}`}><span>{nome}</span></li>;

// os jogos em direto, ao centro, com o nome da associação por cima dos jogos dela
function JogosDaBase({ jogos, porComecar, titulo }) {
  const { f } = useLingua();
  const [quantos, setQuantos] = useState(POR_VEZ);
  const grupos = new Map();
  for (const j of jogos.slice(0, quantos)) { const k = j.orgNome || j.org; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(j); }
  return (
    <section className="livebar jv dbase" aria-label={f("Jogos das distritais em direto")}>
      <div className="livehead">
        <span className={`pulse ${jogos.length ? "" : "off"}`}><i />{f("Em direto")}{jogos.length ? ` · ${f(jogos.length === 1 ? "{n} jogo" : "{n} jogos", { n: jogos.length })}` : ""}</span>
        {titulo && <span className="muted small">{titulo}</span>}
      </div>
      {jogos.length === 0 && (
        <p className="cempty jvhint">
          {f(titulo ? "Nenhum jogo em direto nesta escolha." : "Neste momento não há jogos das distritais em direto.")}
          {porComecar.length > 0 && ` ${f(porComecar.length === 1 ? "Hoje ainda começa um, às {hora}." : "Hoje ainda começam {n}, o primeiro às {hora}.", { n: porComecar.length, hora: hhmm(porComecar[0].inicio) })}`}
        </p>
      )}
      {[...grupos].map(([nome, l]) => (
        <div key={nome} className="dgrupo">
          {!titulo && <h3 className="dgrupo-t" translate="no">{nome}</h3>}
          <ul className="dgrelha">{l.map((j) => <li key={j.id}><CartaoJogo j={j} /></li>)}</ul>
        </div>
      ))}
      {jogos.length > quantos && <p className="jvhint"><button className="textbtn" onClick={() => setQuantos((n) => n + POR_VEZ)}>{f("Ver mais jogos")} ({jogos.length - quantos})</button></p>}
    </section>
  );
}

function CartaoJogo({ j }) {
  const { f } = useLingua();
  const equipa = (nome, logo, golos) => (
    <span className="lrow"><span className="lteam" translate="no">{logo && <img className="dlogo" src={logoSrc(logo)} alt="" loading="lazy" onError={escondeImg} />}{nome}</span>{j.hs != null && j.as != null && <b translate="no">{golos}</b>}</span>
  );
  const ultimo = j.golos?.at?.(-1)?.marcador;
  return (
    <div className="lcard">
      <span className="lcomp" title={[j.compNome, j.serieNome].filter(Boolean).join(" · ")}>{j.compNome}{j.serieNome ? ` · ${j.serieNome}` : ""}</span>
      {equipa(j.casa, j.logoCasa, j.hs)}
      {equipa(j.fora, j.logoFora, j.as)}
      <span className="lfoot">
        <span className={`lmin ${j.estado === "intervalo" ? "pausa" : ""}`} translate="no">{j.estado === "intervalo" ? f("Intervalo") : j.min?.texto || f("Em direto")}</span>
        {ultimo && <span className="lult" title={ultimo}>⚽ {ultimo}</span>}
      </span>
    </div>
  );
}

// ecrã inteiro do leitor (com o prefixo antigo do Safari)
function ecraInteiro(el) {
  if (!el) return;
  const pedir = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
  if (pedir) { try { const r = pedir.call(el); if (r?.catch) r.catch(() => {}); } catch { /* o browser recusou */ } }
}

// faixa 2: transmissões no YouTube (em direto primeiro, depois as agendadas). O vídeo escolhido toca num leitor fixo
// por cima da faixa: a faixa reordena-se de 30 em 30 s, e um vídeo dentro de um cartão que muda de lugar seria
// recarregado (e sairia do ecrã inteiro).
function DiretosYoutube({ itens, d, agora, titulo, nomeDe }) {
  const { f, locale } = useLingua();
  const [aTocar, setATocar] = useState(null); // a transmissão que está a tocar (o objeto, para continuar mesmo que saia da lista)
  const ref = useRef(null);
  const palco = useRef(null);
  // agendado: a hora, e o dia quando não é hoje
  const quandoComeca = (t) => (diaDe(t) === diaDe(agora) ? f("Hoje, {hora}", { hora: hhmm(t) }) : new Date(t).toLocaleString(locale, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Lisbon" }));
  const rola = (dir) => ref.current?.scrollBy({ left: dir * Math.max(240, ref.current.clientWidth * 0.8), behavior: "smooth" });
  const vids = itens.filter((y) => y.x);
  const nVivo = vids.filter((y) => y.x.aoVivo).length, nAgendado = vids.length - nVivo;
  const tocar = (v) => { setATocar(v); setTimeout(() => palco.current?.scrollIntoView?.({ behavior: "smooth", block: "nearest" }), 50); };
  return (
    <section className="vbar vdest dyt" aria-label={f("Jogos em direto no YouTube")}>
      <div className="livehead">
        <h2 className="vdesth">{f("Em direto e agendados no YouTube")}</h2>
        <span className="muted small">{nVivo ? `${f("{n} em direto", { n: nVivo })} · ` : ""}{nAgendado ? `${f("{n} agendados", { n: nAgendado })} · ` : ""}{titulo}</span>
        <div className="varrows">
          <button className="icon-btn" onClick={() => rola(-1)} aria-label="←">‹</button>
          <button className="icon-btn" onClick={() => rola(1)} aria-label="→">›</button>
        </div>
      </div>
      {aTocar && (
        <div className="dpalco" ref={palco}>
          <div className="dpalco-video">
            <iframe key={aTocar.videoId} src={`https://www.youtube-nocookie.com/embed/${aTocar.videoId}?autoplay=1&playsinline=1&fs=1`} title={aTocar.titulo}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen; web-share" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
          </div>
          <div className="dpalco-barra">
            <span className="dpalco-titulo">{aTocar.aoVivo ? <b className="dao-txt">{f("AO VIVO")}</b> : null} {aTocar.titulo} <span className="muted">· {aTocar.nomeOrg}</span></span>
            <button className="textbtn" onClick={() => ecraInteiro(palco.current?.querySelector(".dpalco-video"))}>⛶ {f("Ecrã inteiro")}</button>
            <a className="textbtn" href={aTocar.url} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}>YouTube ↗</a>
            <button className="textbtn" onClick={() => setATocar(null)}>{f("Fechar")}</button>
          </div>
        </div>
      )}
      {vids.length === 0 && <p className="cempty jvhint">{f((d.aoVivo?.length || d.aSeguir?.length) ? "Neste momento não há jogos em direto nem agendados no YouTube desta associação." : "Neste momento não há jogos em direto nem agendados nos canais de YouTube das associações, do Canal 11 e da FPF.")}</p>}
      <ul className="vlist vrow" ref={ref}>
        {itens.map(({ sep, x: v }) => (sep ? <Separador key={`s:${sep}`} nome={nomeDe(sep)} video /> : (
          <li key={v.videoId} className={`vcard mini ${v.aoVivo ? "cat-red" : ""} ${aTocar?.videoId === v.videoId ? "dtoca" : ""}`}>
            <div className="vthumb">
              <button className="vplay" onClick={() => tocar(v)} aria-label={f("Ver")}>
                <img src={v.imagem} alt="" loading="lazy" />
                <span className="vbtn">{aTocar?.videoId === v.videoId ? "♪" : "▶"}</span>
                <span className={`vcat ${v.aoVivo ? "dao" : ""}`}>{v.aoVivo ? f("AO VIVO") : v.inicio ? quandoComeca(v.inicio) : f("Agendado")}</span>
              </button>
            </div>
            <h3 className="vtitle" translate="no">{v.titulo}</h3>
            <div className="vmeta">
              <span className="muted">{v.nomeOrg}{v.canal && v.canal !== v.nomeOrg ? ` · ${v.canal}` : ""}</span>
              {v.aoVivo && v.espetadores ? <span className="muted"> · {f("{n} a ver", { n: v.espetadores })}</span> : null}
            </div>
            <div className="vacts">
              {aTocar?.videoId === v.videoId ? <button className="textbtn" onClick={() => setATocar(null)}>{f("Fechar")}</button> : <button className="textbtn vwatch" onClick={() => tocar(v)}>{f("Ver")}</button>}
              <a className="textbtn" href={v.url} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}>YouTube ↗</a>
            </div>
          </li>
        )))}
      </ul>
    </section>
  );
}

// o mesmo post no Instagram e no Facebook do clube (a mesma regra do servidor, em server/pt/distritais.js)
const palavrasDe = (t) => new Set(String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/https?:\/\/\S+|#\S+|@\S+/g, " ").match(/[a-z0-9]{2,}/g) || []);
function mesmoPost(a, b) {
  if (a.rede === b.rede || a.clube !== b.clube || Math.abs(a.ts - b.ts) > 6 * 3600e3) return false;
  const pa = palavrasDe(a.legenda), pb = palavrasDe(b.legenda);
  if (pa.size < 3 || pb.size < 3) return false;
  let comuns = 0;
  for (const w of pa) if (pb.has(w)) comuns++;
  return comuns / Math.min(pa.size, pb.size) >= 0.8;
}
const semAcentos = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
function quando(ts, agora, { f, locale }) {
  const d = agora - ts;
  if (d < 60e3) return f("agora");
  if (d < 3600e3) return f("há {n} min", { n: Math.floor(d / 60e3) });
  if (d < 24 * 3600e3) return f("há {n} h", { n: Math.floor(d / 3600e3) });
  if (d < 48 * 3600e3) return f("ontem");
  return new Date(ts).toLocaleDateString(locale, { day: "numeric", month: "short", timeZone: "Europe/Lisbon" });
}

const TIPO = { noticia: "Notícia", comunicado: "Comunicado", imprensa: "Imprensa" };
// notícia ou comunicado da associação, ou notícia da imprensa sobre ela
function Noticia({ x, agora }) {
  const lingua = useLingua(), { f, tr, locale } = lingua;
  return (
    <li className={`citem dnot ${agora - (x.vistoEm || 0) < 4000 ? "fresh" : ""}`}>
      <div className="cmeta">
        <span className="src">{x.tipo === "imprensa" ? x.meio || f("Imprensa") : x.org}</span>
        <span className={`chip otipo ${x.tipo}`}>{f(TIPO[x.tipo] || "Notícia")}</span>
        {x.pdf && <span className="chip opdf" translate="no">PDF</span>}
        <span className="muted ctime" title={new Date(x.ts).toLocaleString(locale, { timeZone: "Europe/Lisbon" })}>{quando(x.ts, agora, lingua)}</span>
      </div>
      <h3 className="ctitle"><a href={x.url} target="_blank" rel="noreferrer">{tr(x.titulo, x.lang || "pt")}</a></h3>
    </li>
  );
}

function Post({ p, API, agora }) {
  const lingua = useLingua(), { f, tr, locale } = lingua;
  const [semImagem, setSemImagem] = useState(false);
  const texto = p.legenda || p.alt || "";
  return (
    <li className={`citem dpost ${agora - (p.vistoEm || 0) < 4000 ? "fresh" : ""}`}>
      <div className="cmeta">
        <span className="src" translate="no">{p.clube}</span>
        <span className={`drede ${p.rede === "facebook" ? "fb" : "ig"}`} aria-label={p.rede === "facebook" ? "Facebook" : "Instagram"}>{p.rede === "facebook" ? "Facebook" : "Instagram"}</span>
        <span className="muted ctime" title={new Date(p.ts).toLocaleString(locale, { timeZone: "Europe/Lisbon" })}>{quando(p.ts, agora, lingua)}</span>
      </div>
      <a href={p.url} target="_blank" rel="noreferrer" className="dlink" title={f("Ver no {rede}", { rede: p.rede === "facebook" ? "Facebook" : "Instagram" })}>
        {p.img && !semImagem && (
          <span className="dimg">
            <img src={`${API}/api/distritais/img?u=${encodeURIComponent(p.img)}`} alt={p.alt || ""} loading="lazy" onError={() => setSemImagem(true)} />
            {p.video && <span className="dvid" aria-label={f("vídeo")}>▶</span>}
          </span>
        )}
        {texto && <span className="dtxt">{tr(texto.length > 400 ? `${texto.slice(0, 400)}…` : texto, "pt")}</span>}
      </a>
      {p.tambem?.length > 0 && (
        <p className="dtambem muted">{f("também no")} {p.tambem.map((x, i) => <span key={i}>{i ? " + " : ""}<a href={x.url} target="_blank" rel="noreferrer">{x.rede === "facebook" ? "Facebook" : "Instagram"}</a></span>)}</p>
      )}
    </li>
  );
}

// as 22 associações ficam todas à vista, umas por baixo das outras: em cada uma, primeiro só as mais recentes
const PRIMEIRAS = 4;
const VER = [["tudo", "Tudo"], ["associacao", "Associação"], ["imprensa", "Imprensa"], ["clubes", "Clubes"]];

export default function Distritais({ API = "", now, query = "", escolha, setEscolha }) {
  const { lang, f } = useLingua();
  const [d, setD] = useState(null);
  const [erro, setErro] = useState(null);
  const [n, setN] = useState({});
  const [ver, setVer] = useState("tudo");
  const agora = now || Date.now();
  const ler = () => fetch(`${API}/api/distritais`).then((r) => r.json()).then((x) => { setD(x); setErro(null); }).catch(() => setErro("Sem ligação ao servidor"));
  // enquanto ainda há clubes por ler, relê de 20 em 20 s (as colunas vão enchendo); depois, de 2 em 2 min
  const aLer = !d || (d.estado?.lidosTotal || 0) < (d.estado?.perfis || d.estado?.clubes || 0);
  useEffect(() => { ler(); const t = setInterval(ler, aLer ? 20e3 : 2 * 60e3); return () => clearInterval(t); }, [aLer]); // eslint-disable-line react-hooks/exhaustive-deps
  // post novo em tempo real: entra no topo da coluna da associação
  useEffect(() => {
    const on = (e) => {
      const p = e.detail;
      if (!p?.org) return;
      setD((x) => {
        if (!x) return x;
        const lista = (x.posts[p.org] || []).filter((y) => y.id !== p.id);
        // o mesmo post que já veio pela outra rede: fica o que já lá estava, com a ligação deste
        const igual = lista.find((q) => mesmoPost(q, p));
        if (igual) return { ...x, posts: { ...x.posts, [p.org]: lista.map((q) => (q === igual ? { ...q, tambem: [...(q.tambem || []), { rede: p.rede, url: p.url }] } : q)) } };
        return { ...x, posts: { ...x.posts, [p.org]: [{ ...p, vistoEm: Date.now() }, ...lista].slice(0, 80) } };
      });
    };
    // notícia ou comunicado novo da associação (ou da imprensa): entra no topo da coluna
    const onNoticia = (e) => {
      const x = e.detail;
      if (!x?.assoc) return;
      setD((y) => {
        if (!y) return y;
        const antes = y.noticias?.[x.assoc] || [];
        const ja = antes.find((z) => z.id === x.id);
        const nova = ja ? antes.map((z) => (z.id === x.id ? { ...z, ...x, vistoEm: z.vistoEm } : z)) : [{ ...x, vistoEm: x.corrigido ? 0 : Date.now() }, ...antes];
        return { ...y, noticias: { ...(y.noticias || {}), [x.assoc]: nova.sort((a, b) => b.ts - a.ts).slice(0, 80) } };
      });
    };
    window.addEventListener("distrital", on);
    window.addEventListener("distrital-noticia", onNoticia);
    return () => { window.removeEventListener("distrital", on); window.removeEventListener("distrital-noticia", onNoticia); };
  }, []);

  const q = semAcentos(query.trim());
  // cada coluna: notícias da associação, imprensa e posts dos clubes, do mais recente para o mais antigo
  const colunas = useMemo(() => (d?.orgs || []).map((o) => {
    const posts = ver === "tudo" || ver === "clubes" ? (d.posts?.[o.key] || []).filter((p) => !q || semAcentos(`${p.clube} ${p.legenda || ""}`).includes(q)).map((p) => ({ k: `p:${p.id}`, ts: p.ts, p })) : [];
    const noticias = ver === "clubes" ? [] : (d.noticias?.[o.key] || [])
      .filter((x) => (ver === "tudo" || (ver === "imprensa" ? x.tipo === "imprensa" : x.tipo !== "imprensa")) && (!q || semAcentos(`${x.org} ${x.meio || ""} ${x.titulo}`).includes(q)))
      .map((x) => ({ k: `n:${x.id}`, ts: x.ts, x }));
    return { ...o, entradas: [...noticias, ...posts].sort((a, b) => b.ts - a.ts) };
  }), [d, q, ver]);

  // os jogos em direto aparecem logo, sem esperar pelas colunas das associações
  if (!d) return <div className="dist"><FaixasDaBase API={API} agora={agora} orgs={[]} escolha={escolha} setEscolha={setEscolha} /><p className="empty">{f(erro || "A carregar as associações e os clubes…")}</p></div>;
  const e = d.estado || {};
  const vias = e.vias || {};
  const hora = (t) => new Date(t).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Lisbon" });
  const ig = vias.instagram || {};
  const igPausa = agora < (ig.pausaAte || 0);
  const anonFalha = vias.anonimo && vias.anonimo.erros > 0 && !vias.anonimo.ok;
  const relayVivo = vias.retransmissor?.ultimo && agora - vias.retransmissor.ultimo < 10 * 60e3;
  // nada está a chegar: o Instagram recusa, os visualizadores falham e não há retransmissor
  const api = e.instagramApi || null; // Instagram pela API oficial da Meta
  const apiPausa = api && agora < (api.pausaAte || 0);
  const bloqueado = !api && igPausa && anonFalha && !relayVivo && !e.casa;
  const total = Object.values(d.posts || {}).reduce((t, l) => t + l.length, 0);
  const totalNoticias = Object.values(d.noticias || {}).reduce((t, l) => t + l.length, 0);
  const porLer = (e.lidosTotal || 0) < (e.perfis || e.clubes || 0);
  return (
    <div className="dist">
      <FaixasDaBase API={API} agora={agora} orgs={d.orgs} escolha={escolha} setEscolha={setEscolha} />
      <div className="livehead dhead">
        <div className="seg lvls" role="group" aria-label={f("O que mostrar")}>
          {VER.map(([k, t]) => <button key={k} aria-pressed={ver === k} onClick={() => setVer(k)}>{f(t)}</button>)}
        </div>
      </div>
      <p className="muted dnota">
        {f("Notícias e comunicados de cada associação, a imprensa que fala dela e os posts do Instagram dos clubes ({n} notícias e comunicados).", { n: totalNoticias })}
      </p>
      {/* o estado técnico da leitura fica fechado, para quem o quiser ver (só em português: é para quem gere o site) */}
      {lang === "pt" && <details className="destado">
        <summary className="muted">Estado da leitura{apiPausa || igPausa || bloqueado ? " · há avisos" : ""}</summary>
      <p className="muted dnota">
        {porLer ? `A ler as páginas dos clubes: ${e.lidosTotal || 0} de ${e.perfis || e.clubes} já lidas, ${total} posts.` : `${e.perfis || e.clubes} páginas de clubes, relidas ao longo do dia.`}
      </p>
      <ul className="muted dvias">
        {api ? (
          <li>
            Instagram (API oficial da Meta): {e.lidosInstagram ?? 0} de {e.paginasInstagram ?? "?"} clubes lidos
            {api.naoProfissionais ? ` · ${api.naoProfissionais} contas pessoais (a API só lê contas profissionais)` : ""}
            {apiPausa ? ` · em pausa até às ${hora(api.pausaAte)} (${api.ultimoErro?.erro || api.ultimoErro || "limite"})` : api.ok ? " · a ler" : ""}
          </li>
        ) : (
          <li>
            Instagram{ig.comSessao ? " (com sessão)" : " (sem sessão)"}: {e.lidosInstagram ?? 0} de {e.paginasInstagram ?? "?"} lidos
            {igPausa ? ` · o Instagram está a limitar os pedidos deste servidor (${ig.ultimoErro || "recusa"}); volta a tentar às ${hora(ig.pausaAte)}, mais devagar` : ig.ultimoOk ? " · a ler" : ""}
          </li>
        )}
        {e.casa && <li>Retransmissor de casa ligado: o Instagram dos clubes é lido pela ligação de casa, em tempo real</li>}
        {relayVivo && <li>Retransmissor dos stories: {vias.retransmissor.ok} perfis recebidos</li>}
      </ul>
      {bloqueado && (
        <p className="ptwarn dnota">
          Neste momento nenhuma das vias está a trazer posts dos clubes (as notícias das associações e da imprensa continuam a chegar).{" "}
          O Instagram recusa os servidores de alojamento. O servidor experimenta sozinho as pontes gratuitas configuradas (Google, Cloudflare, Netlify); se nenhuma passar, a via que nunca falha é um telemóvel antigo ligado ao carregador com o retransmissor (npm run retransmissor).
          {ig.comSessao ? "" : " Também ajuda juntar ao servidor a variável IG_SESSIONID (a sessão de uma conta de Instagram qualquer, sem seguir ninguém)."}
        </p>
      )}
      </details>}
      <div className="cols dcols">
        {colunas.map((c) => {
          const k = n[c.key] || PRIMEIRAS;
          return (
            <section key={c.key} className="col">
              <h2 className="colh">{c.nome} {c.clubes > 0 && <span className="muted small">{f("{n} clubes", { n: c.clubes })}</span>}</h2>
              {c.entradas.length === 0 ? <p className="cempty">{f(q ? "Nada com esta pesquisa." : "Ainda sem notícias nem posts desta associação.")}</p> : (
                <ul className="clist" aria-live="polite">
                  {c.entradas.slice(0, k).map((y) => (y.p ? <Post key={y.k} p={y.p} API={API} agora={agora} /> : <Noticia key={y.k} x={y.x} agora={agora} />))}
                </ul>
              )}
              {c.entradas.length > k && <button className="textbtn vmais" onClick={() => setN((x) => ({ ...x, [c.key]: k + 12 }))}>{f("Ver mais")} ({c.entradas.length - k})</button>}
            </section>
          );
        })}
      </div>
    </div>
  );
}

export const DIST_CSS = `
.apito .dist .dnota{font-size:12.5px;margin:0 auto 12px;text-align:center;max-width:900px}
.apito .dbase .dlogo{width:18px;height:18px;object-fit:contain;flex:none}
.apito .dbase .lcard{cursor:default}
.apito .descolha{display:flex;flex-wrap:wrap;justify-content:center;align-items:flex-end;gap:8px 14px;margin:0 0 14px}
.apito .descolha label{display:flex;flex-direction:column;gap:3px;font-size:12px;font-weight:600;color:var(--muted);min-width:0}
.apito .descolha select{font:inherit;font-size:14px;font-weight:600;color:var(--ink);background:var(--raise);border:1px solid var(--line);border-radius:10px;padding:7px 10px;width:290px;max-width:calc(100vw - 40px)}
.apito .descolha select:disabled{opacity:.55}
.apito .descolha .textbtn{padding-bottom:8px}
.apito .dgrupo{margin:0 0 14px}
.apito .dgrupo-t{font-family:var(--display);font-size:14px;font-weight:600;text-align:center;margin:0 0 7px}
.apito .dgrelha{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;justify-content:center;gap:10px}
.apito .dgrelha .lcard{width:230px;text-align:left}
.apito .dgrelha .lcomp{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block}
@media (max-width:520px){.apito .dgrelha>li{flex:1 1 100%} .apito .dgrelha .lcard{width:100%}}
.apito .dsep{flex:0 0 auto;display:flex;align-items:center;padding:0 4px 0 10px;border-left:3px solid var(--accent);list-style:none}
.apito .dsep span{font-family:var(--display);font-weight:600;font-size:13px;line-height:1.15;max-width:96px;white-space:normal}
.apito .dsep.v{align-self:stretch}
.apito .dyt .vcat.dao{background:#D7263D}
.apito .dpalco{margin:0 auto 12px;max-width:960px}
.apito .dpalco-video{position:relative;aspect-ratio:16/9;background:#000;border-radius:10px;overflow:hidden}
.apito .dpalco-video iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.apito .dpalco-video:fullscreen{border-radius:0} .apito .dpalco-video:-webkit-full-screen{border-radius:0}
.apito .dpalco-barra{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;margin-top:6px;font-size:13px}
.apito .dpalco-titulo{flex:1 1 240px;min-width:0}
.apito .dao-txt{color:#D7263D;font-size:11px;letter-spacing:.04em}
.apito .dyt .vcard.dtoca{border-color:var(--ink);box-shadow:0 0 0 1px var(--ink)}
.apito .dyt .vtitle{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.apito .dist .dhead{margin:0 0 10px} .apito .dist .dhead .seg{margin:0}
.apito .dnot .ctitle a{color:inherit;text-decoration:none} .apito .dnot .ctitle a:hover{text-decoration:underline}
.apito .otipo.imprensa{background:var(--raise)}
/* as faixas dos jogos e do YouTube: cabeçalho e aviso centrados (as setas ficam à direita) */
.apito .dist .dbase>.livehead,.apito .dist .dyt>.livehead{justify-content:center;flex-wrap:wrap;position:relative;text-align:center;padding:0 72px}
.apito .dist .dyt>.livehead .varrows{position:absolute;right:0;top:50%;transform:translateY(-50%);margin:0}
.apito .dist .jvhint{text-align:center}
/* a faixa do YouTube fica centrada quando não enche a largura (com mais vídeos, desliza como antes) */
.apito .dist .dyt .vrow>:first-child{margin-left:auto}
.apito .dist .dyt .vrow>:last-child{margin-right:auto}
@media (max-width:640px){.apito .dist .dbase>.livehead,.apito .dist .dyt>.livehead{padding:0}}
.apito .dist .destado{margin:0 auto 14px;text-align:center;font-size:12px}
.apito .dist .destado summary{cursor:pointer}
.apito .dist .destado[open]{margin-bottom:6px}
.apito .dist .dvias{font-size:12px;margin:-6px auto 12px;padding:0;list-style:none;text-align:center;max-width:900px}
.apito .dpost .drede{font-size:10.5px;font-weight:700;border-radius:4px;padding:0 5px;line-height:16px;color:#fff;flex:none}
.apito .dpost .drede.ig{background:#C13584} .apito .dpost .drede.fb{background:#1877F2}
.apito .dpost .dtambem{font-size:11.5px;margin:4px 0 0} .apito .dpost .dtambem a{color:inherit}
.apito .dcols{grid-auto-columns:minmax(260px,1fr)}
/* no computador, as 22 associações em filas, sem nada escondido à direita (no telemóvel deslizam-se, uma por ecrã) */
@media(min-width:641px){
  .apito .dcols{grid-auto-flow:row;grid-auto-columns:auto;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:34px 24px;overflow:visible}
  .apito .dcols .col{padding:0;border-left:0}
  .apito .dcols .colh{position:static}
  .apito .dcols .ctitle{overflow-wrap:break-word}
}
.apito .dpost .dlink{display:block;color:inherit;text-decoration:none;margin-top:6px}
.apito .dpost .dlink:hover .dtxt{text-decoration:underline}
.apito .dpost .dimg{position:relative;display:block;aspect-ratio:1/1;max-height:240px;overflow:hidden;border-radius:8px;background:var(--raise);margin-bottom:6px}
.apito .dpost .dimg img{width:100%;height:100%;object-fit:cover;display:block}
.apito .dpost .dvid{position:absolute;right:8px;bottom:8px;font-size:12px;color:#fff;background:rgba(0,0,0,.55);border-radius:999px;padding:2px 8px}
.apito .dpost .dtxt{display:-webkit-box;-webkit-line-clamp:5;-webkit-box-orient:vertical;overflow:hidden;font-size:13.5px;line-height:1.35;white-space:pre-line}
`;
