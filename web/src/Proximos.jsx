// A faixa do topo: os jogos que ainda vão começar hoje e os de amanhã, com a hora, os emblemas, a competição e o canal
// (/api/jogos/proximos). Quando um jogo começa sai daqui e passa para os «Jogos a decorrer». Algumas secções têm a sua:
// - Distritais: os jogos das distritais, da associação e da competição que lá se escolheram;
// - Porto, Benfica e Sporting: os jogos do clube nos próximos sete dias, em todas as modalidades;
// - Modalidades: todas as modalidades, hoje e amanhã.
import { memo, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLingua } from "./linguas.js";
import { TODAS } from "./Distritais.jsx";

const hhmm = (t) => new Date(t).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Lisbon" });
export const CLUBES = { porto: "FC Porto", benfica: "Benfica", sporting: "Sporting" };
// as secções com uma faixa própria
export const vistaDe = (seccao) => (CLUBES[seccao] || seccao === "distritais" || seccao === "modalidades" ? seccao : null);
const diaLisboa = (t) => new Date(t).toLocaleDateString("sv-SE", { timeZone: "Europe/Lisbon" });

// os endereços a tentar para um emblema: os da ESPN em tamanho pequeno (1 KB em vez de 26) e, no tema escuro, primeiro a
// versão para fundo escuro; os que passam pelo servidor vêm com o endereço relativo
export function enderecosDoEmblema(lista, escuro, API = "") {
  return (lista || []).flatMap((u) => {
    if (u.startsWith("/")) return [API + u];
    const p = u.match(/^https?:\/\/a\.espncdn\.com(\/i\/teamlogos\/.+?\.png)/)?.[1];
    if (!p) return [u];
    const pequeno = (x) => `https://a.espncdn.com/combiner/i?img=${x}&h=48&w=48`;
    return escuro && p.includes("/500/") ? [pequeno(p.replace("/500/", "/500-dark/")), pequeno(p)] : [pequeno(p)];
  });
}
// o emblema; se nenhum endereço abrir, fica o nome da equipa («mudo»: não fica nada, porque o nome já está ao lado)
export function Emblema({ nome = "", lista, escuro, API, mudo = false, size = 22 }) {
  const [n, setN] = useState(0);
  const src = enderecosDoEmblema(lista, escuro, API)[n];
  if (!src) return mudo ? null : <span className="pnome" translate="no">{nome}</span>;
  return <img src={src} alt={nome} width={size} height={size} loading="lazy" referrerPolicy="no-referrer" onError={() => setN(n + 1)} />;
}
// a competição de um jogo. Nas modalidades leva atrás o nome do desporto («Basquetebol · Liga Betclic Masculina»); as ligas
// do site (a NBA, a NHL…) só quando se pede sempre
export function rotuloDaProva(j, { sempre, lang, f, modName }) {
  const comp = [j.comp, j.fem ? f("feminino") : null].filter(Boolean).join(" · "), pt = modName(j.mod, "pt");
  if (!pt || j.mod === "futebol" || j.mod === "outra") return comp;
  const nome = modName(j.mod, lang);
  if (!comp) return nome;
  return comp.startsWith(pt) ? nome + comp.slice(pt.length) : sempre || !j.liga ? `${nome} · ${comp}` : comp;
}

function Proximos({ API, vista, escolha, ligasOn, theme, lang, minuto, Flag, Tv, modName }) {
  const { f, locale } = useLingua();
  const distritais = vista === "distritais", clube = CLUBES[vista];
  const [dados, setDados] = useState({}); // endereço → o que o servidor respondeu
  const [pontas, setPontas] = useState([true, true]); // está no princípio, está no fim
  const faixa = useRef(null);
  const q = distritais ? `?distritais=1${escolha.org === TODAS ? "" : `&org=${encodeURIComponent(escolha.org)}`}${escolha.comp === TODAS ? "" : `&comp=${encodeURIComponent(escolha.comp)}`}` : clube ? `?clube=${vista}` : vista === "modalidades" ? "?modalidades=1" : "";
  useEffect(() => {
    let parar = false;
    const ler = () => fetch(`${API}/api/jogos/proximos${q}`).then((r) => r.json())
      .then((d) => { if (!parar && Array.isArray(d?.jogos)) setDados((x) => ({ ...x, [q]: d })); })
      .catch(() => { if (!parar) setDados((x) => (x[q] ? x : { ...x, [q]: { jogos: [], erro: true } })); });
    ler();
    const t = setInterval(ler, 60e3);
    const voltou = () => document.visibilityState === "visible" && ler();
    document.addEventListener("visibilitychange", voltou);
    return () => { parar = true; clearInterval(t); document.removeEventListener("visibilitychange", voltou); };
  }, [API, q]);

  const d = dados[q];
  const agora = minuto * 60000, hoje = diaLisboa(agora);
  // o minuto da página pode ir atrasado em relação ao servidor: um jogo só fica enquanto não chegou a hora dele
  const jogos = (d?.jogos || []).filter((j) => (j.semHora || j.inicio > agora) && j.dia >= hoje && (vista || !ligasOn || !j.liga || ligasOn.has(j.liga)));
  const dias = [...new Set(jogos.map((j) => j.dia))], amanha = diaLisboa(Date.parse(`${hoje}T12:00Z`) + 86400e3);
  // «Hoje», «Amanhã» e depois o dia da semana com a data («terça, 29»)
  const nomeDoDia = (dia) => (dia === hoje ? f("Hoje") : dia === amanha ? f("Amanhã")
    : new Date(`${dia}T12:00Z`).toLocaleDateString(locale, { weekday: "short", day: "numeric", timeZone: "Europe/Lisbon" }).replace(/^./, (c) => c.toUpperCase()));
  const titulo = clube ? f("Próximos jogos do {clube}", { clube }) : f(distritais ? "Próximos jogos das distritais" : vista ? "Próximos jogos das modalidades" : "Próximos jogos");
  const vazia = clube ? f("Sem jogos do {clube} marcados para os próximos sete dias.", { clube })
    : f(distritais ? "Sem jogos das distritais marcados para hoje e amanhã." : "Sem jogos das modalidades marcados para hoje e amanhã.");

  const medir = () => {
    const el = faixa.current;
    if (!el) return;
    const p = [el.scrollLeft < 4, el.scrollLeft > el.scrollWidth - el.clientWidth - 4];
    setPontas((x) => (x[0] === p[0] && x[1] === p[1] ? x : p));
  };
  useEffect(() => { medir(); window.addEventListener("resize", medir); return () => window.removeEventListener("resize", medir); }, [jogos.length, q]);
  useEffect(() => { faixa.current?.scrollTo({ left: 0 }); }, [q]);
  const andar = (lado) => faixa.current?.scrollBy({ left: lado * faixa.current.clientWidth * 0.75, behavior: "smooth" });

  if (d && !jogos.length && (!vista || d.erro)) return null;
  return (
    <section className={`prox${clube || vista === "modalidades" ? " larga" : ""}`} aria-label={titulo}>
      <button className="proxseta" onClick={() => andar(-1)} disabled={pontas[0]} aria-label={f("Jogos anteriores")}><ChevronLeft size={18} /></button>
      <div className="proxfaixa" ref={faixa} onScroll={medir}>
        {d && !jogos.length && <p className="proxvazia">{vazia}</p>}
        {dias.map((dia) => (
          <div className="proxdia" key={dia}>
            <h2>{nomeDoDia(dia)}</h2>
            <ul>
              {jogos.filter((j) => j.dia === dia).map((j) => {
                const hora = j.semHora ? f("Sem hora") : hhmm(j.inicio), prova = distritais ? j.comp : rotuloDaProva(j, { sempre: !!vista, lang, f, modName });
                return (
                  <li key={j.id} className="pjogo" title={[`${j.h} – ${j.a}`, hora, prova, j.tv?.canal].filter(Boolean).join(" · ")}>
                    <span className="pl1">
                      <b translate="no">{hora}</b>
                      <span className="pequipas">
                        <Emblema key={`${j.lh}${theme}`} nome={j.h} lista={j.lh} escuro={theme === "dark"} API={API} />
                        <i aria-hidden="true">-</i>
                        <Emblema key={`${j.la}${theme}`} nome={j.a} lista={j.la} escuro={theme === "dark"} API={API} />
                      </span>
                    </span>
                    <span className="pl2">
                      <span className="pcomp">{j.pais && !distritais && <Flag code={j.pais} lang={lang} />}<span>{prova}</span></span>
                      {j.tv && (j.tv.url ? <a href={j.tv.url} target="_blank" rel="noreferrer"><Tv tv={j.tv} size={14} /></a> : <Tv tv={j.tv} size={14} />)}
                    </span>
                  </li>
                );
              })}
              {d.mais?.[dia] > 0 && <li className="pjogo pmais">{f("Mais {n} jogos: escolhe a associação", { n: d.mais[dia] })}</li>}
            </ul>
          </div>
        ))}
      </div>
      <button className="proxseta" onClick={() => andar(1)} disabled={pontas[1]} aria-label={f("Jogos seguintes")}><ChevronRight size={18} /></button>
    </section>
  );
}
export default memo(Proximos);

export const PROX_CSS = `
.apito .prox{display:flex;align-items:center;min-height:66px;padding:0 6px;background:color-mix(in srgb,var(--bg) 70%,#000 30%);border-bottom:1px solid var(--line)}
.apito[data-theme="light"] .prox{background:var(--raise)}
.apito .proxfaixa{flex:1;min-width:0;display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;overscroll-behavior-x:contain;padding:7px 0}
.apito .proxfaixa::-webkit-scrollbar{display:none}
.apito .proxseta{flex:none;width:28px;height:50px;display:inline-flex;align-items:center;justify-content:center;border-radius:6px;color:var(--ink)}
.apito .proxseta:hover:not(:disabled){background:var(--raise)}
.apito .proxseta:disabled{opacity:.25;cursor:default}
.apito .proxdia{display:flex;align-items:center;gap:8px;flex:none}
.apito .proxdia+.proxdia{border-left:1px solid var(--line);margin-left:6px;padding-left:10px}
.apito .proxdia h2{margin:0;font-size:13px;font-weight:700;white-space:nowrap}
.apito .proxdia ul{list-style:none;margin:0;padding:0;display:flex;gap:6px}
.apito .pjogo{flex:none;display:flex;flex-direction:column;justify-content:center;gap:5px;min-width:138px;min-height:50px;padding:5px 9px;border:1px solid var(--line);border-radius:8px;background:var(--raise)}
.apito .pl1{display:flex;align-items:center;gap:9px;font-size:13px}
.apito .pl1 b{font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}
.apito .pequipas{display:flex;align-items:center;gap:6px;margin-left:auto}
.apito .pequipas i{color:var(--muted);font-style:normal}
.apito .pequipas img{object-fit:contain;flex:none}
.apito .pnome{font-size:12px;font-weight:600;max-width:120px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.apito .pl2{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11px;color:var(--muted)}
.apito .pcomp{display:inline-flex;align-items:center;gap:4px;min-width:0}
.apito .pcomp>span{max-width:190px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.apito .prox.larga .pcomp>span{max-width:260px}
.apito .pcomp .flag{width:14px;height:10px;flex:none}
.apito .pl2 a{color:inherit;text-decoration:none}
.apito .pl2 .tv{font-size:11px;padding:0 5px 0 3px;color:var(--ink);white-space:nowrap}
.apito .pmais{font-size:12px;color:var(--muted)}
.apito .proxvazia{margin:0;padding:8px 6px;font-size:13px;color:var(--muted)}
@media(pointer:coarse){.apito .proxseta{display:none} .apito .proxfaixa{padding-left:6px}}
`;
