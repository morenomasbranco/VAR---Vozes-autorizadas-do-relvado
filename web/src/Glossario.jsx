// As ferramentas de escrita, cada uma com o seu separador na barra do site (o App diz qual em «modo»):
// - Preparar jogo: escolhe-se um jogo (dos que estão em direto, por jogar ou acabados, que o App passa em «jogos») ou
//   escrevem-se as equipas, e aparecem as palavras que fazem sentido para ele e as curiosidades. Enquanto o jogo não
//   acaba há títulos pré-preparados para cada desfecho (vitória de uma, empate, vitória da outra); quando acaba, as
//   sugestões de títulos para o resultado que houve. Cada palavra pode ir para «a minha lista».
// - Antónimos/Sinónimos: a pesquisa procura primeiro no próprio glossário (web/src/glossario) e, quando é preciso, na
//   internet (/api/glossario/palavra: sinonimos.com.br e antonimos.com.br, e o Wikcionário).
// - Glossário: expressões e vocabulário por modalidade, alcunhas e cidades dos clubes, sinónimos das competições e dos
//   países, citações e ideias, e as palavras acrescentadas por cada um.
// Os dados só se carregam ao abrir uma destas secções.
import { createContext, memo, useContext, useEffect, useMemo, useRef, useState } from "react";
import { MODS } from "./glossario/termos.js";
import { norm, lista, unicos, indice, procurarLocal } from "./glossario/pesquisa.js";
import { lerMeus, gravarMeus, juntar, acrescentar, apagar, fundir, contar, limpar } from "./glossario/meus.js";
import { fichaDoJogo, modDoGlossario, nomesParaEscolher } from "./glossario/jogo.js";
import { titulosDoJogo } from "./glossario/titulos.js";
import { cenariosDoJogo, titulosDaEpoca } from "./glossario/cenarios.js";
import { epocasDoJogo } from "./glossario/epocas.js";

const bandeira = (code) => `https://cdn.jsdelivr.net/gh/lipis/flag-icons@7.2.3/flags/4x3/${code}.svg`;

function Pesquisa({ API, grupos }) {
  const [palavra, setPalavra] = useState("");
  const [tipo, setTipo] = useState("sinonimos");
  const [pedida, setPedida] = useState(null); // { palavra, tipo }
  const [net, setNet] = useState(null); // { estado: "a procurar" | "ok" | "erro", dados }
  const campo = useRef(null);
  const local = useMemo(() => (pedida ? procurarLocal(grupos, pedida.palavra, pedida.tipo) : []), [grupos, pedida]);

  const naInternet = (p, t) => {
    setNet({ estado: "a procurar" });
    fetch(`${API}/api/glossario/palavra?p=${encodeURIComponent(p)}&tipo=${t}`)
      .then((r) => r.json().then((d) => (r.ok ? d : Promise.reject(new Error(d.erro || r.status)))))
      .then((d) => setNet({ estado: "ok", dados: d }))
      .catch(() => setNet({ estado: "erro" }));
  };
  const procurar = (p = palavra, t = tipo) => {
    const limpa = String(p).trim();
    if (!limpa) return;
    setPalavra(limpa);
    setPedida({ palavra: limpa, tipo: t });
    setNet(null);
    // sem nada no glossário, vai logo à internet
    if (!procurarLocal(grupos, limpa, t).length) naInternet(limpa, t);
  };
  const mudarTipo = (t) => { setTipo(t); if (pedida) procurar(pedida.palavra, t); };
  const Palavra = ({ p }) => <button className="gpal" onClick={() => { procurar(p.replace(/\s*\([^)]*\)/g, ""), tipo); campo.current?.focus(); }}>{p}</button>;
  const nome = tipo === "sinonimos" ? "sinónimos" : "antónimos";

  return (
    <section className="gbusca" aria-label="Sinónimos e antónimos">
      <form className="gform" onSubmit={(e) => { e.preventDefault(); procurar(); }}>
        <input ref={campo} value={palavra} onChange={(e) => setPalavra(e.target.value)} placeholder="Escreve uma palavra (ex.: vitória, estádio, Dragões)" aria-label="Palavra" maxLength={40} />
        <div className="seg" role="group" aria-label="Tipo">
          <button type="button" aria-pressed={tipo === "sinonimos"} onClick={() => mudarTipo("sinonimos")}>Sinónimos</button>
          <button type="button" aria-pressed={tipo === "antonimos"} onClick={() => mudarTipo("antonimos")}>Antónimos</button>
        </div>
        <button type="submit" className="gir">Procurar</button>
      </form>
      {pedida && (
        <div className="gres" aria-live="polite">
          {local.map((r, i) => (
            <div key={i} className="gbloco">
              <p className="gorig muted">{r.origem ? `No glossário · ${r.origem}` : "No glossário"}{r.def && <span> — {r.def}</span>}</p>
              <div className="gpals">{r.palavras.map((p) => <Palavra key={p} p={p} />)}</div>
            </div>
          ))}
          {net?.estado === "a procurar" && <p className="muted">A procurar {nome} de «{pedida.palavra}» na internet…</p>}
          {net?.estado === "erro" && <p className="muted">Não foi possível procurar na internet agora.{!local.length && ` O glossário não tem ${nome} de «${pedida.palavra}».`}</p>}
          {net?.estado === "ok" && (net.dados.sentidos.length ? net.dados.sentidos.map((s, i) => (
            <div key={i} className="gbloco">
              <p className="gorig muted">Na internet · {net.dados.fonte === "pt.wiktionary.org" ? "Wikcionário" : `${net.dados.fonte} (português do Brasil)`}{s.sentido && <span> — {s.sentido}</span>}</p>
              <div className="gpals">{s.palavras.map((p) => <Palavra key={p} p={p} />)}</div>
            </div>
          )) : <p className="muted">Não há {nome} de «{pedida.palavra}» {local.length ? "na internet." : "nem no glossário nem na internet."}</p>)}
          {!net && local.length > 0 && (
            <button className="textbtn gmais" onClick={() => naInternet(pedida.palavra, pedida.tipo)}>Procurar mais {nome} na internet</button>
          )}
        </div>
      )}
    </section>
  );
}

const ABAS = [
  { id: "expressoes", nome: "Expressões" },
  { id: "clubes", nome: "Clubes" },
  { id: "competicoes", nome: "Competições" },
  { id: "paises", nome: "Países" },
  { id: "notas", nome: "Notas e citações" },
];
const ler = (k, d) => { try { return localStorage.getItem(k) || d; } catch { return d; } };
const gravar = (k, v) => { try { localStorage.setItem(k, v); } catch { /* */ } };
const lerJson = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const MOD_NOME = Object.fromEntries(MODS.map((m) => [m.id, m.nome]));
// as palavras acrescentadas pela pessoa (para as mostrar de outra maneira)
const MinhasCtx = createContext(new Set());

// uma palavra que se junta à «minha lista» (ou sai dela) com um toque
function Palavra({ p, lista: minha, alternar, titulo }) {
  const tem = minha.includes(p);
  const minha_ = useContext(MinhasCtx).has(p);
  return <button type="button" className={`chip gchip${tem ? " on" : ""}${minha_ ? " meu" : ""}`} aria-pressed={tem} title={titulo || `${minha_ ? "Acrescentada por ti · " : ""}${tem ? "Tirar da minha lista" : "Juntar à minha lista"}`} onClick={() => alternar(p)}>{p}</button>;
}

// as modalidades do «escolher à mão» (as do glossário e as das ligas norte-americanas)
const MODS_MAO = [
  { id: "futebol", nome: "Futebol" }, { id: "futsal", nome: "Futsal" }, { id: "hoquei", nome: "Hóquei em patins" },
  { id: "basquete", nome: "Basquetebol" }, { id: "andebol", nome: "Andebol" }, { id: "voleibol", nome: "Voleibol" },
  { id: "hoquei_gelo", nome: "Hóquei no gelo" }, { id: "futebol_americano", nome: "Futebol americano" },
];
const NOME_MOD = Object.fromEntries(MODS_MAO.map((m) => [m.id, m.nome]));
const mesmoJogo = (a, b) => !!a && !!b && a.h === b.h && a.a === b.a && modDoGlossario(a.mod) === modDoGlossario(b.mod);
// conta e ordena: os que têm mais jogos primeiro (o futebol à frente das outras modalidades)
const contar_ = (lst, k) => [...lst.reduce((m, j) => m.set(k(j), (m.get(k(j)) || 0) + 1), new Map())];

// os estados de um jogo na lista (os terminados não aparecem; um jogo escolhido antes continua a ser seguido quando acaba)
const ESTADOS = [
  { id: "vivo", nome: "Em direto", e: (j) => j.vivo },
  { id: "porjogar", nome: "Por jogar", e: (j) => !j.vivo && !j.ft },
];
const quandoE = (j) => (j.inicio ? new Date(j.inicio).toLocaleString("pt-PT", { timeZone: "Europe/Lisbon", weekday: "short", day: "numeric", month: "numeric", ...(j.semHora ? {} : { hour: "2-digit", minute: "2-digit" }) }).replace(".", "") : "");
const POR_VEZ = 90; // jogos mostrados de cada vez

// escolher um jogo (em direto ou por jogar; arrumados por modalidade, país e competição) ou escrever as
// equipas e a prova
function PrepararJogo({ jogos: todos, jogo, setJogo, dados, query }) {
  const jogos = useMemo(() => todos.filter((j) => j.vivo || !j.ft), [todos]);
  const [aMao, setAMao] = useState(false);
  const [forma, setForma] = useState({ h: "", a: "", comp: "", mod: "futebol", res: "", dia: "" });
  const [pedido, setPedido] = useState(null); // o estado escolhido (sem escolha, o primeiro que tiver jogos)
  const [filtro, setFiltro] = useState("");
  const [quantos, setQuantos] = useState(POR_VEZ);
  const [desp, setDesp] = useState(() => ler("glos-desp", "todos"));
  const [paisF, setPaisF] = useState("todos");
  useEffect(() => { gravar("glos-desp", desp); }, [desp]);
  const nomes = useMemo(() => nomesParaEscolher(dados), [dados]);
  const modNome = (j) => j.modNome || NOME_MOD[j.mod] || "Futebol";
  const palavras = norm(`${query} ${filtro}`).split(/\s+/).filter(Boolean);
  const procurados = useMemo(() => (palavras.length ? jogos.filter((j) => { const t = norm(`${j.h} ${j.a} ${j.comp || ""}`); return palavras.every((p) => t.includes(p)); }) : jogos), [jogos, palavras.join(" ")]); // eslint-disable-line react-hooks/exhaustive-deps
  const contagem = Object.fromEntries(ESTADOS.map((e) => [e.id, procurados.filter(e.e).length]));
  const estado = pedido && contagem[pedido] ? pedido : ESTADOS.find((e) => contagem[e.id])?.id || pedido || "vivo";
  const base = useMemo(() => procurados.filter(ESTADOS.find((e) => e.id === estado).e), [procurados, estado]);
  const desportos = useMemo(() => contar_(base, modNome)
    .sort((a, b) => (b[0] === "Futebol") - (a[0] === "Futebol") || b[1] - a[1] || a[0].localeCompare(b[0], "pt")), [base]);
  // um filtro guardado que não tem jogos neste estado não esconde a lista
  const despA = desportos.some(([d]) => d === desp) ? desp : "todos";
  const daMod = useMemo(() => base.filter((j) => despA === "todos" || modNome(j) === despA), [base, despA]);
  const paises = useMemo(() => contar_(daMod.filter((j) => j.paisNome), (j) => `${j.pais}|${j.paisNome}`)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "pt")), [daMod]);
  const paisA = paises.some(([p]) => p === paisF) ? paisF : "todos";
  const todosV = useMemo(() => daMod.filter((j) => paisA === "todos" || `${j.pais}|${j.paisNome}` === paisA), [daMod, paisA]);
  const visiveis = useMemo(() => todosV.slice(0, quantos), [todosV, quantos]);
  useEffect(() => { setQuantos(POR_VEZ); }, [estado, despA, paisA, filtro, query]);
  // modalidade → competição (com o país): os grupos pela ordem dos desportos e, dentro de cada um, pelo país (as
  // distritais no fim)
  const grupos = useMemo(() => {
    const out = [];
    for (const [d] of desportos) {
      const destes = visiveis.filter((j) => modNome(j) === d);
      if (!destes.length) continue;
      const comps = new Map();
      for (const j of destes) {
        const k = `${j.paisNome || ""}|${j.comp || ""}`;
        if (!comps.has(k)) comps.set(k, { comp: j.comp || "Outros jogos", pais: j.pais, paisNome: j.paisNome, distrital: !!j.distrital, jogos: [] });
        comps.get(k).jogos.push(j);
      }
      out.push({ d, comps: [...comps.values()].sort((a, b) => a.distrital - b.distrital || (a.paisNome || "~").localeCompare(b.paisNome || "~", "pt") || a.comp.localeCompare(b.comp, "pt")) });
    }
    return out;
  }, [desportos, visiveis]);
  const escolher = (j) => setJogo(mesmoJogo(j, jogo) ? null : { h: j.h, a: j.a, comp: j.comp, mod: j.mod, modNome: j.modNome, paisNome: j.paisNome, hs: j.hs, as: j.as, vivo: j.vivo, ft: j.ft, inicio: j.inicio || null, semHora: !!j.semHora, em: Date.now() });
  const preparar = (e) => {
    e.preventDefault();
    if (!forma.h || !forma.a) return;
    const r = String(forma.res).match(/^\s*(\d{1,3})\s*[-–x:]\s*(\d{1,3})\s*$/i);
    const inicio = forma.dia ? Date.parse(`${forma.dia}T15:00:00Z`) || null : null;
    setJogo({ h: forma.h.trim(), a: forma.a.trim(), comp: forma.comp.trim(), mod: forma.mod, modNome: NOME_MOD[forma.mod], hs: r ? Number(r[1]) : null, as: r ? Number(r[2]) : null, vivo: false, ft: !!r, inicio, semHora: true, em: Date.now() });
  };
  return (
    <section className="gjogo" aria-label="Escolher o jogo">
      <p className="muted gjogo-cab">Escolhe um jogo em direto ou por jogar. Antes do fim tens títulos já prontos para cada desfecho; quando acaba, sugestões para o resultado que houve.</p>
      {jogos.length > 0 && (
        <>
          <div className="seg gfiltro" role="group" aria-label="Estado do jogo">
            {ESTADOS.map((e) => <button key={e.id} aria-pressed={estado === e.id} disabled={!contagem[e.id]} onClick={() => setPedido(e.id)}>{e.id === "vivo" && contagem.vivo > 0 && <i className="gpulso" />}{e.nome} <span className="gn">{contagem[e.id]}</span></button>)}
          </div>
          {jogos.length > 12 && <p className="gprocura"><input value={filtro} onChange={(e) => setFiltro(e.target.value)} placeholder="Procurar equipa ou competição" aria-label="Procurar equipa ou competição" /></p>}
          {desportos.length > 1 && (
            <div className="seg gfiltro" role="group" aria-label="Modalidade">
              <button aria-pressed={despA === "todos"} onClick={() => setDesp("todos")}>Todas <span className="gn">{base.length}</span></button>
              {desportos.map(([d, n]) => <button key={d} aria-pressed={despA === d} onClick={() => setDesp(d)}>{d} <span className="gn">{n}</span></button>)}
            </div>
          )}
          {paises.length > 1 && (
            <div className="seg gfiltro" role="group" aria-label="País">
              <button aria-pressed={paisA === "todos"} onClick={() => setPaisF("todos")}>Todos os países</button>
              {paises.map(([k, n]) => {
                const [code, nome] = k.split("|");
                return <button key={k} aria-pressed={paisA === k} onClick={() => setPaisF(k)}>{code && <img className="flag" src={bandeira(code)} alt="" width="16" height="12" loading="lazy" />} {nome} <span className="gn">{n}</span></button>;
              })}
            </div>
          )}
          <div className="gdesps">
            {grupos.map((g) => (
              <div key={g.d} className="gdesp">
                <p className="gdesp-t">{g.d}</p>
                {g.comps.map((c) => (
                  <div key={`${c.paisNome}|${c.comp}`} className="gcompj">
                    <p className="gcompj-t">
                      {c.pais && <img className="flag" src={bandeira(c.pais)} alt="" width="16" height="12" loading="lazy" />}
                      <b>{c.comp}</b>{c.paisNome && <span className="muted"> · {c.paisNome}</span>}
                    </p>
                    <div className="gjogos">
                      {c.jogos.map((j) => (
                        <button key={j.id} className={`gjg${j.vivo ? " vivo" : ""}`} aria-pressed={mesmoJogo(j, jogo)} onClick={() => escolher(j)}>
                          {j.vivo && <i className="gpulso" aria-label="em direto" />}
                          <b>{j.h}</b> <span translate="no">{j.hs != null ? `${j.hs}–${j.as}` : "x"}</span> <b>{j.a}</b>
                          {!j.vivo && j.inicio && <span className="gquando">{quandoE(j)}</span>}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
          {!base.length && <p className="muted gsem">Nenhum jogo com essa pesquisa: escolhe à mão.</p>}
          {todosV.length > quantos && <p className="gsem"><button className="textbtn" onClick={() => setQuantos((n) => n + POR_VEZ)}>Ver mais jogos ({todosV.length - quantos})</button></p>}
        </>
      )}
      {!jogos.length && <p className="muted gsem">Não há jogos em direto nem por jogar: escolhe à mão.</p>}
      <div className="gjogo-acoes">
        <button className="textbtn" onClick={() => setAMao((v) => !v)} aria-expanded={aMao}>{aMao ? "Fechar" : "Escolher à mão"}</button>
        {jogo && <button className="textbtn" onClick={() => setJogo(null)}>Limpar o jogo</button>}
      </div>
      {aMao && (
        <form className="gform gmao" onSubmit={preparar}>
          <datalist id="glos-equipas">{nomes.equipas.map((n) => <option key={n} value={n} />)}</datalist>
          <datalist id="glos-provas">{nomes.provas.map((n) => <option key={n} value={n} />)}</datalist>
          <input list="glos-equipas" value={forma.h} onChange={(e) => setForma({ ...forma, h: e.target.value })} placeholder="Equipa da casa (ex.: Milan)" aria-label="Equipa da casa" required />
          <input list="glos-equipas" value={forma.a} onChange={(e) => setForma({ ...forma, a: e.target.value })} placeholder="Equipa de fora (ex.: Juventus)" aria-label="Equipa de fora" required />
          <input list="glos-provas" value={forma.comp} onChange={(e) => setForma({ ...forma, comp: e.target.value })} placeholder="Competição (ex.: Serie A)" aria-label="Competição" />
          <label className="gdia">Dia do jogo <input type="date" value={forma.dia} onChange={(e) => setForma({ ...forma, dia: e.target.value })} /></label>
          <input className="gres-in" value={forma.res} onChange={(e) => setForma({ ...forma, res: e.target.value })} placeholder="Resultado, se já acabou" aria-label="Resultado final (se já acabou)" inputMode="numeric" maxLength={9} />
          <select value={forma.mod} onChange={(e) => setForma({ ...forma, mod: e.target.value })} aria-label="Modalidade">
            {MODS_MAO.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
          </select>
          <button type="submit" className="gir">Preparar</button>
        </form>
      )}
    </section>
  );
}

// uma lista de títulos: cada um com o que o inspirou (quando se sabe) e o botão de copiar
function ListaTitulos({ titulos }) {
  const [copiado, setCopiado] = useState(null);
  const copiar = (t) => navigator.clipboard?.writeText(t).then(() => { setCopiado(t); setTimeout(() => setCopiado(null), 1500); }).catch(() => {});
  return (
    <ul className="gtitulos">
      {titulos.map((x) => (
        <li key={x.t}>
          <span className="gtit">{x.t}{x.nome && " "}{x.nome && <span className={`gtag${x.tag === "ia" ? " ia" : ""}`} title={x.porque || undefined}>{x.tag === "ia" ? `IA · ${x.nome}` : x.nome}</span>}</span>
          <button className="textbtn" onClick={() => copiar(x.t)}>{copiado === x.t ? "Copiado" : "Copiar"}</button>
        </li>
      ))}
    </ul>
  );
}

// depois do jogo: as sugestões de títulos para o resultado que houve (primeiro as da época do ano e da atualidade)
function Titulos({ API, ficha, jogo }) {
  const [volta, setVolta] = useState(0);
  const [temas, setTemas] = useState([]); // de que se está a falar no país e no mundo
  useEffect(() => {
    let vivo = true;
    fetch(`${API}/api/glossario/atualidade`).then((r) => r.json()).then((l) => { if (vivo && Array.isArray(l)) setTemas(l); }).catch(() => {});
    return () => { vivo = false; };
  }, [API]);
  const titulos = useMemo(() => [...titulosDaEpoca(ficha, jogo, { volta, temas }), ...titulosDoJogo(ficha, jogo, volta).map((t) => ({ t }))], [ficha, jogo, volta, temas]);
  if (!titulos.length) return null;
  return (
    <div className="gfcard gflarga gtits">
      <p className="gmod gtitcab">Sugestões de títulos ({jogo.hs}–{jogo.as}) <button className="textbtn" onClick={() => setVolta((x) => x + 1)}>Outras ideias</button></p>
      <ListaTitulos titulos={titulos} />
    </div>
  );
}

// antes do fim do jogo: os títulos pré-preparados para cada desfecho. Os do site aparecem logo e melhoram quando chegam
// a forma, a classificação e as notícias (/api/glossario/cenarios); os da IA juntam-se depois, se houver quota. A IA só
// se pede com o jogo escolhido há mais de um segundo, para não gastar a quota de quem está só a passar pelos jogos
function Cenarios({ API, ficha, jogo }) {
  const [volta, setVolta] = useState(0);
  const [info, setInfo] = useState(null);
  const [ia, setIa] = useState(null); // { estado: "a escrever" | "ok" | "erro", cenarios, erro }
  const [voltaIA, setVoltaIA] = useState(0);
  const base = new URLSearchParams({ h: jogo.h || "", a: jogo.a || "", comp: jogo.comp || "", mod: jogo.mod || "", pais: jogo.paisNome || "", ...(jogo.inicio ? { inicio: String(jogo.inicio) } : {}) }).toString();
  const pedir = (mais = "") => fetch(`${API}/api/glossario/cenarios?${base}${mais}`).then((r) => r.json().then((d) => (r.ok ? d : Promise.reject(new Error(d.erro || r.status)))));
  useEffect(() => {
    let vivo = true;
    setInfo(null);
    setVolta(0);
    setVoltaIA(0);
    pedir().then((d) => { if (vivo) setInfo(d); }).catch(() => {});
    return () => { vivo = false; };
  }, [base]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let vivo = true;
    setIa({ estado: "a escrever" });
    const t = setTimeout(() => pedir(`&ia=1&volta=${voltaIA}`)
      .then((d) => { if (vivo) setIa(d.ia ? { estado: "ok", cenarios: d.ia.cenarios } : { estado: "erro", erro: d.iaErro }); })
      .catch(() => { if (vivo) setIa({ estado: "erro", erro: "A IA não respondeu agora: ficam os títulos do VAR, que não dependem dela." }); }), voltaIA ? 0 : 1200);
    return () => { vivo = false; clearTimeout(t); };
  }, [base, voltaIA]); // eslint-disable-line react-hooks/exhaustive-deps

  const contexto = useMemo(() => ({ ...(info?.contexto || {}), noticias: info?.noticias || {} }), [info]);
  const cenarios = useMemo(() => cenariosDoJogo(ficha, jogo, contexto, { volta }), [ficha, jogo, contexto, volta]);
  const epocas = useMemo(() => epocasDoJogo(jogo.inicio || Date.now(), ficha.paises.map((p) => p.n)).map((e) => e.nome), [jogo.inicio, ficha]);
  if (!cenarios.length) return null;
  const { tabela, forma } = contexto;
  const estado = (lado, nome) => {
    const f = forma?.[lado] || [], t = tabela?.[lado];
    return (f.length > 0 || t) && <span key={lado}><b>{nome}</b>{t && ` ${t.pos}.º${t.pts != null ? ` (${t.pts} pts)` : ""}`}{f.length > 0 && <> <span className="gforma" title="Últimos jogos, do mais recente para o mais antigo">{f.map((x, i) => <i key={i} className={`f${x}`}>{x}</i>)}</span></>}</span>;
  };
  // os temas da atualidade que dizem respeito ao país do jogo (ou ao mundo)
  const temas = (info?.noticias?.atualidade || []).filter((t) => !t.pais || ficha.paises.some((p) => p.n === t.pais));
  const noticias = [...(info?.noticias?.casa || []), ...(info?.noticias?.fora || []), ...temas.map((t) => ({ t: t.titular, url: t.url }))].filter((n, i, l) => l.findIndex((m) => m.t === n.t) === i);
  return (
    <div className="gfcard gflarga gtits gcens">
      <p className="gmod gtitcab">Títulos pré-preparados
        <span>
          <button className="textbtn" onClick={() => setVolta((x) => x + 1)}>Outras ideias</button>
          {ia?.estado === "ok" && voltaIA < 6 && <button className="textbtn" onClick={() => setVoltaIA((x) => x + 1)}>Novas ideias da IA</button>}
        </span>
      </p>
      <p className="gbases">
        {epocas.length > 0 && <span>🗓 <b>{epocas.join(" · ")}</b></span>}
        {temas.length > 0 && <span title="De que se está a falar nas notícias">📰 <b>{temas.map((t) => t.nome).join(" · ")}</b></span>}
        {estado("casa", cenarios[0].lados[0].nome)}
        {estado("fora", cenarios[0].lados[1].nome)}
      </p>
      <div className="gcols">
        {cenarios.map((c) => (
          <section key={c.id} className={`gcol gcol-${c.id}`} aria-label={c.nome}>
            <h3>{c.nome}</h3>
            {c.lados.map((l) => {
              const daIA = ia?.cenarios?.[c.id]?.[l.id] || [];
              const vistos = new Set(l.titulos.map((t) => t.t));
              const titulos = [...l.titulos, ...daIA.filter((t) => !vistos.has(t.t))];
              return titulos.length > 0 && (
                <div key={l.id} className="glado">
                  <p className="glado-t">{l.nome}{l.id !== "geral" && c.id !== "empate" && <span className="muted"> · {l.papel}</span>}</p>
                  <ListaTitulos titulos={titulos} />
                </div>
              );
            })}
          </section>
        ))}
      </div>
      {ia?.estado === "a escrever" && <p className="muted gcurest" role="status">A IA está a escrever mais títulos com as notícias do momento…</p>}
      {ia?.estado === "erro" && <p className="muted gcurest">{ia.erro}</p>}
      {ia?.estado === "ok" && <p className="muted gcurest">Os títulos marcados com «IA» foram escritos por um modelo de linguagem: confirma antes de publicar.</p>}
      {noticias.length > 0 && (
        <details className="gnots">
          <summary>Notícias tidas em conta ({noticias.length})</summary>
          <ul>{noticias.map((n) => <li key={n.t}>{n.url ? <a href={n.url} target="_blank" rel="noreferrer">{n.t}</a> : n.t}</li>)}</ul>
        </details>
      )}
    </div>
  );
}

// as curiosidades do jogo escolhido (/api/glossario/curiosidades): logo as que vêm de dados (historial, forma,
// classificação, estádio e árbitro, pela ESPN ou pelo que o site tem de Portugal) e as do próprio glossário (ideias e
// notas que falam das equipas); as pesquisadas na web pela IA só quando se pede (gastam a quota gratuita do dia)
function Curiosidades({ API, jogo, ficha, ideias }) {
  const [dados, setDados] = useState(null); // { estado: "a procurar" | "ok" | "erro", lista }
  const [web, setWeb] = useState(null); // { estado: "a procurar" | "ok" | "erro", lista, motor, erro }
  const chave = `${jogo.h}|${jogo.a}|${jogo.comp || ""}`;
  const pedir = (naWeb) => {
    const q = new URLSearchParams({ h: jogo.h || "", a: jogo.a || "", comp: jogo.comp || "", mod: jogo.mod || "", ...(naWeb ? { web: "1" } : {}) });
    return fetch(`${API}/api/glossario/curiosidades?${q}`).then((r) => r.json().then((d) => (r.ok ? d : Promise.reject(new Error(d.erro || r.status)))));
  };
  useEffect(() => {
    let vivo = true;
    setDados({ estado: "a procurar" });
    setWeb(null);
    pedir(false)
      .then((d) => { if (vivo) setDados({ estado: "ok", lista: d.dados || [] }); })
      .catch(() => { if (vivo) setDados({ estado: "erro" }); });
    return () => { vivo = false; };
  }, [chave]); // eslint-disable-line react-hooks/exhaustive-deps
  const procurarNaWeb = () => {
    setWeb({ estado: "a procurar" });
    pedir(true)
      .then((d) => setWeb(d.webErro ? { estado: "erro", erro: d.webErro } : { estado: "ok", lista: d.web || [], motor: d.motor }))
      .catch(() => setWeb({ estado: "erro", erro: "A pesquisa na web não respondeu agora. Tenta daqui a pouco." }));
  };
  const nomes = [ficha.casa?.clube?.nome, ficha.fora?.clube?.nome, ficha.casa?.selecao?.n, ficha.fora?.selecao?.n, jogo.h, jogo.a]
    .filter((x) => x && x.length > 2).map(norm);
  const locais = ideias.filter((c) => nomes.some((n) => norm(`${c.tema} ${c.t}`).includes(n))).slice(0, 6);
  const deDados = dados?.estado === "ok" ? dados.lista : [];
  const daWeb = web?.estado === "ok" ? web.lista : [];
  return (
    <div className="gfcard gflarga gcurios">
      <p className="gmod">Curiosidades do jogo</p>
      <ul className="gcurlista">
        {deDados.map((c) => <li key={c.texto}>{c.texto} <span className="gfonte">· {c.fonte === "VAR" ? "dados do VAR" : c.fonte}</span></li>)}
        {locais.map((c) => <li key={c.t}><span className="gmod">{c.tema}</span> {c.t}</li>)}
        {daWeb.map((c) => <li key={c.texto}>{c.texto}{c.fonte && <> <a className="gfonte" href={c.fonte} target="_blank" rel="noreferrer">fonte</a></>}</li>)}
      </ul>
      {dados?.estado === "a procurar" && <p className="muted gcurest">A juntar os dados do jogo…</p>}
      {dados?.estado === "erro" && <p className="muted gcurest">Não foi possível juntar os dados do jogo agora.</p>}
      {dados?.estado === "ok" && !deDados.length && !locais.length && !daWeb.length && <p className="muted gcurest">Ainda não há dados deste jogo (historial, forma, classificação). Experimenta a pesquisa na web.</p>}
      {web?.estado === "a procurar" && <p className="muted gcurest">A procurar curiosidades na web… (pode levar um minuto)</p>}
      {web?.estado === "ok" && (daWeb.length > 0
        ? <p className="muted gcurest">As últimas foram pesquisadas na web por {web.motor}: confirma antes de publicar.</p>
        : <p className="muted gcurest">A pesquisa na web não encontrou curiosidades confirmadas para este jogo.</p>)}
      {web?.estado === "erro" && <p className="muted gcurest">{web.erro}</p>}
      {!web && <button className="textbtn gcurweb" onClick={procurarNaWeb}>Procurar mais curiosidades na web (IA)</button>}
    </div>
  );
}

// a ficha do jogo escolhido: as palavras de cada equipa, da prova, dos países e as expressões que dão jeito
function FichaDoJogo({ API, ficha, jogo, minha, alternar, termos, ideias }) {
  const TERMO = useMemo(() => new Map(termos.map((x) => [x.t, x])), [termos]);
  const P = (p) => <Palavra key={p} p={p} lista={minha} alternar={alternar} />;
  const lado = (l, papel) => {
    if (!l) return null;
    const c = l.clube, s = l.selecao;
    return (
      <div className="gfcard">
        <p className="gmod">{papel}</p>
        {c ? (
          <>
            <h3>{c.pais && <img className="flag" src={bandeira(c.pais.b)} alt="" width="16" height="12" />} {P(c.nome)}</h3>
            <p className="muted gcid">{P(c.cidade.replace(/\s*\(.*$/, ""))}{c.estadio && <> · 🏟 {P(c.estadio)}</>}</p>
            <div className="galc">{c.alcunhas.map(P)}</div>
            {c.nota && <p className="gnota">{c.nota}</p>}
          </>
        ) : s ? (
          <>
            <h3><img className="flag" src={bandeira(s.b)} alt="" width="16" height="12" /> {P(s.n)}</h3>
            <div className="galc">{lista(s.s).filter((x) => x !== "—").map(P)}</div>
            <p className="muted gcid">{lista(s.g).map(P)}</p>
          </>
        ) : (
          <><h3>{l.nome}</h3><p className="muted">Ainda não está no glossário.</p></>
        )}
      </div>
    );
  };
  return (
    <section className="gficha" aria-label="Palavras para este jogo">
      <div className="gfcards">
        {jogo.ft ? <Titulos API={API} ficha={ficha} jogo={jogo} /> : <Cenarios API={API} ficha={ficha} jogo={jogo} />}
        <Curiosidades API={API} jogo={jogo} ficha={ficha} ideias={ideias} />
        {lado(ficha.casa, "Casa · visitado")}
        {lado(ficha.fora, "Fora · visitante")}
        {ficha.prova && (
          <div className="gfcard">
            <p className="gmod">Competição</p>
            <h3><img className="flag" src={bandeira(ficha.prova.bandeira)} alt="" width="16" height="12" /> {P(ficha.prova.nome)}</h3>
            <div className="galc">{ficha.prova.sinonimos.map(P)}</div>
          </div>
        )}
        {ficha.paises.map((p) => (
          <div key={p.n} className="gfcard">
            <p className="gmod">País</p>
            <h3><img className="flag" src={bandeira(p.b)} alt="" width="16" height="12" /> {P(p.n)}</h3>
            <div className="galc">{lista(p.p).map(P)}</div>
            <p className="muted gcid">{lista(p.g).map(P)}{p.c && p.c !== "—" && <> · capital: {P(p.c)}</>}</p>
          </div>
        ))}
        <div className="gfcard gflarga">
          <p className="gmod">Expressões que dão jeito ({jogo.modNome || NOME_MOD[ficha.mod] || MOD_NOME[ficha.mod] || "Futebol"})</p>
          <ul className="gftermos">
            {ficha.termos.map((t) => TERMO.get(t)).filter(Boolean).map((x) => (
              <li key={x.t}>{P(x.t)} {x.s?.length > 0 && <span className="muted">{unicos(x.s).slice(0, 6).join(", ")}</span>}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

// «Acrescentar ao glossário»: a pessoa junta palavras suas a uma categoria (ficam guardadas neste browser)
const CATS_MEUS = [
  { id: "termo", nome: "Expressão (ou sinónimos e antónimos)", aba: "expressoes" },
  { id: "clube", nome: "Clube (alcunhas)", aba: "clubes" },
  { id: "prova", nome: "Competição (sinónimos)", aba: "competicoes" },
  { id: "pais", nome: "País (sinónimos e alcunhas da seleção)", aba: "paises" },
  { id: "citacao", nome: "Citação", aba: "notas" },
  { id: "ideia", nome: "Ideia ou curiosidade", aba: "notas" },
];
function Acrescentar({ aba, dados, meus, setMeus }) {
  const [aberto, setAberto] = useState(false);
  const [cat, setCat] = useState(() => CATS_MEUS.find((c) => c.aba === aba)?.id || "termo");
  const [f, setF] = useState({});
  const [feito, setFeito] = useState("");
  useEffect(() => { setCat((c) => (CATS_MEUS.find((x) => x.id === c)?.aba === aba ? c : CATS_MEUS.find((x) => x.aba === aba)?.id || c)); }, [aba]);
  const campo = (k, omissao = "") => ({ value: f[k] || omissao, onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  const nomes = useMemo(() => ({
    termo: [...new Set(dados.TERMOS.map((x) => x.t))],
    clube: dados.PAISES.flatMap((p) => p.clubes.map((c) => c[0])),
    prova: dados.GRUPOS_COMP.flatMap((g) => g.provas.map((c) => c[0])),
    pais: dados.PAISES_GLOS.map((p) => p.n),
  }), [dados]);
  const existe = nomes[cat]?.includes(String(f.nome || "").trim());
  const guardar = (e) => {
    e.preventDefault();
    const novo = acrescentar(meus, cat, { m: "futebol", pais: "pt", grupo: "pt", ...f });
    if (JSON.stringify(novo) === JSON.stringify(limpar(meus))) { setFeito("Falta preencher o essencial."); return; }
    setMeus(novo);
    setF({});
    setFeito("Guardado. Já aparece no glossário (assinalado a tracejado).");
    setTimeout(() => setFeito(""), 4000);
  };
  const lista_ = `glos-nomes-${cat}`;
  return (
    <section className="gacres">
      <button className="textbtn gacres-abrir" onClick={() => setAberto((v) => !v)} aria-expanded={aberto}>{aberto ? "Fechar" : "+ Acrescentar ao glossário"}</button>
      {aberto && (
        <form className="gform gacres-form" onSubmit={guardar}>
          <select value={cat} onChange={(e) => { setCat(e.target.value); setF({}); }} aria-label="Categoria">
            {CATS_MEUS.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
          {nomes[cat] && <datalist id={lista_}>{nomes[cat].map((n) => <option key={n} value={n} />)}</datalist>}
          {cat === "termo" && (
            <>
              <input list={lista_} {...campo("nome")} placeholder="Expressão (nova ou uma que já existe)" aria-label="Expressão" required />
              {!existe && <select {...campo("m", "futebol")} aria-label="Modalidade">{MODS.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}</select>}
              {!existe && <input {...campo("d")} placeholder="O que quer dizer" aria-label="Definição" />}
              <input {...campo("s")} placeholder="Sinónimos (separados por vírgulas)" aria-label="Sinónimos" />
              <input {...campo("a")} placeholder="Antónimos (separados por vírgulas)" aria-label="Antónimos" />
              {!existe && <input {...campo("e")} placeholder="Exemplo (opcional)" aria-label="Exemplo" />}
            </>
          )}
          {cat === "clube" && (
            <>
              <input list={lista_} {...campo("nome")} placeholder="Clube (novo ou um que já existe)" aria-label="Clube" required />
              <input {...campo("alc")} placeholder="Alcunhas e sinónimos (separados por vírgulas)" aria-label="Alcunhas" />
              {!existe && <select {...campo("pais", "pt")} aria-label="País">{dados.PAISES.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select>}
              {!existe && <input {...campo("cidade")} placeholder="Cidade" aria-label="Cidade" />}
              {!existe && <input {...campo("estadio")} placeholder="Estádio (opcional)" aria-label="Estádio" />}
            </>
          )}
          {cat === "prova" && (
            <>
              <input list={lista_} {...campo("nome")} placeholder="Competição (nova ou uma que já existe)" aria-label="Competição" required />
              <input {...campo("sin")} placeholder="Sinónimos (separados por vírgulas)" aria-label="Sinónimos" />
              {!existe && <select {...campo("grupo", "pt")} aria-label="Grupo">{dados.GRUPOS_COMP.map((g) => <option key={g.id} value={g.id}>{g.nome}</option>)}</select>}
            </>
          )}
          {cat === "pais" && (
            <>
              <input list={lista_} {...campo("nome")} placeholder="País (novo ou um que já existe)" aria-label="País" required />
              <input {...campo("p")} placeholder="Sinónimos do país (separados por vírgulas)" aria-label="Sinónimos do país" />
              <input {...campo("s")} placeholder="Alcunhas da seleção (separadas por vírgulas)" aria-label="Alcunhas da seleção" />
              {!existe && <input {...campo("g")} placeholder="Gentílico (ex.: italianos)" aria-label="Gentílico" />}
              {!existe && <input {...campo("c")} placeholder="Capital" aria-label="Capital" />}
            </>
          )}
          {cat === "citacao" && (
            <>
              <input {...campo("t")} placeholder="A citação" aria-label="Citação" required />
              <input {...campo("a")} placeholder="Autor" aria-label="Autor" />
              <input {...campo("o")} placeholder="Onde (programa, jornal, ano)" aria-label="Onde" />
            </>
          )}
          {cat === "ideia" && (
            <>
              <input {...campo("tema")} placeholder="Tema (ex.: Futebol, Rádio)" aria-label="Tema" />
              <input {...campo("t")} placeholder="A ideia ou curiosidade" aria-label="Ideia" required />
            </>
          )}
          <button type="submit" className="gir">Guardar</button>
          {feito && <p className="muted gfeito" role="status">{feito}</p>}
        </form>
      )}
    </section>
  );
}

// «As minhas palavras»: tudo o que a pessoa acrescentou, para apagar, exportar ou importar
function MinhasPalavras({ meus, setMeus }) {
  const [aberto, setAberto] = useState(false);
  const [msg, setMsg] = useState("");
  const ficheiro = useRef(null);
  const n = contar(meus);
  const exportar = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(meus, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url; a.download = "glossario-minhas-palavras.json"; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const importar = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    f.text().then((t) => { setMeus(fundir(meus, JSON.parse(t))); setMsg("Importado."); })
      .catch(() => setMsg("Esse ficheiro não é um glossário exportado daqui."))
      .finally(() => { e.target.value = ""; setTimeout(() => setMsg(""), 4000); });
  };
  const X = ({ onClick }) => <button className="gx" onClick={onClick} title="Apagar" aria-label="Apagar">×</button>;
  const chips = (cat, nome, campo, arr, rotulo) => arr.length > 0 && (
    <span className="gmeu-campo">{rotulo && <span className="muted">{rotulo}: </span>}{arr.map((w) => <span key={w} className="chip gchip meu">{w} <X onClick={() => setMeus(apagar(meus, cat, nome, campo, w))} /></span>)}</span>
  );
  const entrada = (cat, nome, e, campos) => (
    <li key={`${cat}|${nome}`}>
      <b>{nome}</b>{e.novo && <span className="muted"> (novo)</span>} <X onClick={() => setMeus(apagar(meus, cat, nome))} />
      {campos.map(([c, r]) => chips(cat, nome, c, e[c] || [], r))}
    </li>
  );
  return (
    <section className="gmeus">
      <div className="gjogo-acoes">
        <button className="textbtn" onClick={() => setAberto((v) => !v)} aria-expanded={aberto}>As minhas palavras ({n})</button>
        <button className="textbtn" onClick={exportar} disabled={!n}>Exportar</button>
        <button className="textbtn" onClick={() => ficheiro.current?.click()}>Importar</button>
        <input ref={ficheiro} type="file" accept="application/json,.json" hidden onChange={importar} />
      </div>
      {msg && <p className="muted gfeito" role="status">{msg}</p>}
      {aberto && (n === 0 ? <p className="muted gfeito">Ainda não acrescentaste nada. As palavras ficam guardadas neste browser; para as levar para outro aparelho, exporta e importa o ficheiro.</p> : (
        <ul className="gmeus-lista">
          {Object.entries(meus.termos).map(([k, e]) => entrada("termo", k, e, [["s", "sinónimos"], ["a", "antónimos"]]))}
          {Object.entries(meus.clubes).map(([k, e]) => entrada("clube", k, e, [["alc", "alcunhas"]]))}
          {Object.entries(meus.provas).map(([k, e]) => entrada("prova", k, e, [["sin", "sinónimos"]]))}
          {Object.entries(meus.paises).map(([k, e]) => entrada("pais", k, e, [["p", "país"], ["s", "seleção"]]))}
          {meus.citacoes.map((c, i) => <li key={`c${i}`}>«{c.t}»{c.a && <span className="muted"> — {c.a}</span>} <X onClick={() => setMeus(apagar(meus, "citacao", String(i)))} /></li>)}
          {meus.ideias.map((c, i) => <li key={`i${i}`}><span className="gmod">{c.tema}</span> {c.t} <X onClick={() => setMeus(apagar(meus, "ideia", String(i)))} /></li>)}
        </ul>
      ))}
    </section>
  );
}

// um jogo que ficou guardado como «em direto» e já não pode estar (o browser esteve fechado) não volta a abrir
const lerJogo = () => { const j = lerJson("glos-jogo", null); return j?.vivo && Date.now() - (j.em || 0) > 5 * 3600e3 ? null : j; };

// «modo»: preparar, sinonimos ou glossario; «jogos»: os que estão a decorrer, os por jogar e os que acabaram há pouco;
// «abrirGlossario()»: muda para a secção Glossário
function Glossario({ API = "", query = "", modo = "glossario", jogos = [], abrirGlossario = () => {} }) {
  const [aba, setAba] = useState(() => ler("glos-aba", "expressoes"));
  const [mod, setMod] = useState(() => ler("glos-mod", "todas"));
  const [pais, setPais] = useState(() => ler("glos-pais", "pt"));
  const [jogo, setJogo] = useState(lerJogo);
  const [minha, setMinha] = useState(() => lerJson("glos-lista", []));
  const [copiado, setCopiado] = useState(false);
  // as palavras acrescentadas pela pessoa juntam-se ao glossário (e ficam guardadas no browser)
  const [meus, setMeus] = useState(lerMeus);
  useEffect(() => { gravarMeus(meus); }, [meus]);
  const dados = useMemo(() => juntar(meus), [meus]);
  const { TERMOS, PAISES, GRUPOS_COMP, PAISES_GLOS, CITACOES, IDEIAS } = dados;
  const grupos = useMemo(() => indice(dados), [dados]);
  const q = norm(query);
  const tem = (...partes) => !q || norm(partes.join(" ")).includes(q);
  useEffect(() => { gravar("glos-aba", aba); }, [aba]);
  useEffect(() => { gravar("glos-mod", mod); }, [mod]);
  useEffect(() => { gravar("glos-pais", pais); }, [pais]);
  useEffect(() => { gravar("glos-jogo", JSON.stringify(jogo)); }, [jogo]);
  useEffect(() => { gravar("glos-lista", JSON.stringify(minha)); }, [minha]);
  const alternar = (p) => setMinha((m) => (m.includes(p) ? m.filter((x) => x !== p) : [...m, p]));
  const copiar = () => {
    navigator.clipboard?.writeText(minha.join(", ")).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 1500); }).catch(() => {});
  };

  // o jogo escolhido (com o resultado do momento, se ainda está nos resultados) e o que se destaca em cada parte do glossário
  const jogoAtual = useMemo(() => {
    const j = jogo && jogos.find((x) => mesmoJogo(x, jogo));
    return j ? { ...jogo, hs: j.hs, as: j.as, vivo: j.vivo, ft: j.ft, modNome: j.modNome, paisNome: j.paisNome, inicio: j.inicio || jogo.inicio || null } : jogo;
  }, [jogo, jogos]);
  const ficha = useMemo(() => (jogoAtual ? fichaDoJogo(jogoAtual, dados) : null), [jogoAtual, dados]);
  const dest = useMemo(() => ({
    clubes: new Set([ficha?.casa?.clube?.nome, ficha?.fora?.clube?.nome].filter(Boolean)),
    prova: ficha?.prova?.nome || null,
    paises: new Set((ficha?.paises || []).map((p) => p.n)),
    termos: new Set(ficha?.termos || []),
  }), [ficha]);
  const primeiro = (a, b) => (b ? 1 : 0) - (a ? 1 : 0);

  const termos = TERMOS.filter((x) => (mod === "todas" || x.m === mod) && tem(x.t, x.d, ...(x.s || []), ...(x.a || []), x.e || ""))
    .sort((a, b) => primeiro(dest.termos.has(a.t), dest.termos.has(b.t)) || a.t.localeCompare(b.t, "pt"));
  // com uma pesquisa, os clubes procuram-se em todos os países
  const paises = PAISES.filter((p) => q || p.id === pais)
    .map((p) => ({ ...p, clubes: p.clubes.filter((c) => tem(...c)) })).filter((p) => p.clubes.length);
  const clubesDoJogo = PAISES.flatMap((p) => p.clubes.filter((c) => dest.clubes.has(c[0])).map((c) => ({ c, p })));
  const comps = GRUPOS_COMP.map((g) => ({ ...g, provas: g.provas.filter((c) => tem(g.nome, ...c)) })).filter((g) => g.provas.length)
    .sort((a, b) => primeiro(a.provas.some((c) => c[0] === dest.prova), b.provas.some((c) => c[0] === dest.prova)));
  const listaPaises = PAISES_GLOS.filter((p) => tem(p.n, p.g, p.p, p.s, p.c)).sort((a, b) => primeiro(dest.paises.has(a.n), dest.paises.has(b.n)));
  const citas = CITACOES.filter((c) => tem(c.t, c.a || "", c.o || "", c.n || ""));
  const ideias = IDEIAS.filter((c) => tem(c.tema, c.t));
  const vazio = <p className="empty">Nada no glossário com «{query}».</p>;
  const P = (p) => <Palavra key={p} p={p} lista={minha} alternar={alternar} />;
  const cartaoClube = ([nome, cidade, alc, estadio, nota], destacado) => (
    <li key={nome} className={`gclube${destacado ? " gdest" : ""}`}>
      <h3>{nome}</h3>
      <p className="muted gcid">{cidade}{estadio && <> · <span title="Estádio (o reduto)">🏟 {estadio}</span></>}</p>
      <div className="galc">{lista(alc).map(P)}</div>
      {nota && <p className="gnota">{nota}</p>}
    </li>
  );

  return (
    <MinhasCtx.Provider value={dados.minhas}>
    <div className="glos">
      <style>{GLOS_CSS}</style>
      {modo === "sinonimos" && <Pesquisa API={API} grupos={grupos} />}
      {modo === "preparar" && <PrepararJogo jogos={jogos} jogo={jogo} setJogo={setJogo} dados={dados} query={query} />}
      {modo === "preparar" && ficha && <FichaDoJogo API={API} ficha={ficha} jogo={jogoAtual} minha={minha} alternar={alternar} termos={TERMOS} ideias={IDEIAS} />}
      {modo === "preparar" && minha.length > 0 && (
        <p className="muted gminha-resumo">{minha.length === 1 ? "Uma palavra" : `${minha.length} palavras`} na minha lista · <button className="textbtn" onClick={abrirGlossario}>Ver no Glossário</button></p>
      )}
      {modo === "glossario" && minha.length > 0 && (
        <section className="gminha" aria-label="A minha lista">
          <p className="gmod">A minha lista ({minha.length})</p>
          <div className="galc">{minha.map((p) => <button key={p} className="chip gchip on" onClick={() => alternar(p)} title="Tirar da minha lista">{p} ×</button>)}</div>
          <div className="gjogo-acoes">
            <button className="textbtn" onClick={copiar}>{copiado ? "Copiado" : "Copiar"}</button>
            <button className="textbtn" onClick={() => setMinha([])}>Limpar a lista</button>
          </div>
        </section>
      )}
      {modo === "glossario" && <>
      <div className="seg gabas" role="group" aria-label="Partes do glossário">
        {ABAS.map((a) => <button key={a.id} aria-pressed={aba === a.id} onClick={() => setAba(a.id)}>{a.nome}</button>)}
      </div>
      <div className="gmeus-barra">
        <Acrescentar aba={aba} dados={dados} meus={meus} setMeus={setMeus} />
        <MinhasPalavras meus={meus} setMeus={setMeus} />
      </div>

      {aba === "expressoes" && (
        <>
          <div className="seg lvls mods gmods" role="group" aria-label="Modalidade">
            <button aria-pressed={mod === "todas"} onClick={() => setMod("todas")}>Todas</button>
            {MODS.map((m) => <button key={m.id} aria-pressed={mod === m.id} onClick={() => setMod(m.id)}>{m.nome}</button>)}
          </div>
          {termos.length === 0 ? vazio : (
            <dl className="gtermos">
              {termos.map((x) => (
                <div key={`${x.m}|${x.t}`} className={`gtermo${dest.termos.has(x.t) ? " gdest" : ""}`}>
                  <dt>{P(x.t)}{mod === "todas" && <span className="gmod">{MOD_NOME[x.m]}</span>}</dt>
                  <dd>
                    <p>{x.d}</p>
                    {x.s?.length > 0 && <p className="gsin"><b>Sinónimos:</b> {unicos(x.s).map(P)}</p>}
                    {x.a?.length > 0 && <p className="gant"><b>Antónimos:</b> {unicos(x.a).map(P)}</p>}
                    {x.e && <p className="gex">{x.e}</p>}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </>
      )}

      {aba === "clubes" && (
        <>
          {clubesDoJogo.length > 0 && !q && (
            <section className="gpais">
              <h2 className="gh2">Deste jogo</h2>
              <ul className="gclubes">{clubesDoJogo.map(({ c }) => cartaoClube(c, true))}</ul>
            </section>
          )}
          {!q && (
            <div className="seg lvls mods gmods" role="group" aria-label="País">
              {PAISES.map((p) => (
                <button key={p.id} aria-pressed={pais === p.id} onClick={() => setPais(p.id)}>
                  <img className="flag" src={bandeira(p.bandeira)} alt="" width="16" height="12" loading="lazy" /> {p.nome}
                </button>
              ))}
            </div>
          )}
          {paises.length === 0 ? vazio : paises.map((p) => (
            <section key={p.id} className="gpais">
              {q && <h2 className="gh2"><img className="flag" src={bandeira(p.bandeira)} alt="" width="18" height="13" loading="lazy" /> {p.nome}</h2>}
              <ul className="gclubes">{p.clubes.map((c) => cartaoClube(c, dest.clubes.has(c[0])))}</ul>
            </section>
          ))}
        </>
      )}

      {aba === "competicoes" && (comps.length === 0 ? vazio : (
        <div className="gcomps">
          {comps.map((g) => (
            <section key={g.id} className="gcomp">
              <h2 className="gh2"><img className="flag" src={bandeira(g.bandeira)} alt="" width="18" height="13" loading="lazy" /> {g.nome}</h2>
              <ul>
                {[...g.provas].sort((a, b) => primeiro(a[0] === dest.prova, b[0] === dest.prova)).map(([nome, sin, nota]) => (
                  <li key={nome} className={nome === dest.prova ? "gdest" : undefined}>
                    <b>{nome}</b>
                    <div className="galc">{lista(sin).map(P)}</div>
                    {nota && <p className="gnota">{nota}</p>}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ))}

      {aba === "paises" && (listaPaises.length === 0 ? vazio : (
        <ul className="gclubes">
          {listaPaises.map((p) => (
            <li key={p.n} className={`gclube${dest.paises.has(p.n) ? " gdest" : ""}`}>
              <h3><img className="flag" src={bandeira(p.b)} alt="" width="18" height="13" loading="lazy" /> {p.n}</h3>
              <p className="muted gcid">{p.g}{p.c && p.c !== "—" && <> · capital: {p.c}</>}</p>
              <p className="gmod gsub">O país</p>
              <div className="galc">{lista(p.p).map(P)}</div>
              {p.s && p.s !== "—" && <><p className="gmod gsub">A seleção</p><div className="galc">{lista(p.s).map(P)}</div></>}
            </li>
          ))}
        </ul>
      ))}

      {aba === "notas" && (citas.length + ideias.length === 0 ? vazio : (
        <div className="gnotas">
          {citas.length > 0 && (
            <section>
              <h2 className="gh2">Citações</h2>
              {citas.map((c) => (
                <figure key={c.t} className={`gcita${c.meu ? " meu" : ""}`}>
                  <blockquote>«{c.t}»</blockquote>
                  {(c.a || c.o) && <figcaption>{c.a && <b>{c.a}</b>}{c.a && c.o && ", "}{c.o}</figcaption>}
                  {c.n && <p className="gnota">{c.n}</p>}
                </figure>
              ))}
            </section>
          )}
          {ideias.length > 0 && (
            <section>
              <h2 className="gh2">Ideias e curiosidades</h2>
              <ul className="gideias">
                {ideias.map((c) => <li key={c.t} className={c.meu ? "meu" : undefined}><span className="gmod">{c.tema}</span> {c.t}</li>)}
              </ul>
            </section>
          )}
        </div>
      ))}
      </>}
    </div>
    </MinhasCtx.Provider>
  );
}

export default memo(Glossario);

const GLOS_CSS = `
.apito .glos{max-width:1200px;margin:0 auto;padding-bottom:40px}
.apito .gcurios{border-color:var(--hist)}
.apito .gcurlista{list-style:none;margin:6px 0 0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:4px 18px;font-size:14px}
.apito .gcurlista li{padding:5px 0;border-bottom:1px solid var(--line);line-height:1.4}
.apito .gcurlista .gmod{margin-right:4px}
.apito .gfonte{font-size:12px;color:var(--muted)}
.apito .gcurest{font-size:12.5px;margin:6px 0 0}
.apito .gcurweb{margin-top:6px;font-size:13px;font-weight:600;color:var(--hist)}
.apito .gminha-resumo{text-align:center;font-size:13px;margin:-6px 0 14px}
.apito .gbusca,.apito .gjogo,.apito .gminha{border:1px solid var(--line);border-left:4px solid var(--hist);border-radius:10px;background:var(--raise);padding:12px 14px;margin:0 0 16px}
.apito .gjogo{border-left-color:var(--hist)}
.apito .gminha{border-left-color:var(--ink)}
.apito .gjogo-cab{text-align:center;margin:0 0 10px;font-size:13px}
.apito .glos .gfiltro button:disabled{opacity:.45;cursor:default}
.apito .gprocura{margin:0 auto 8px;max-width:360px}
.apito .gprocura input{width:100%;font:inherit;font-size:14px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:999px;padding:6px 14px}
.apito .gquando{font-size:11.5px;color:var(--muted);margin-left:2px;white-space:nowrap}
.apito .gdia{display:inline-flex;align-items:center;gap:6px;font-size:13px;color:var(--muted)}
.apito .gmao .gdia input{flex:none;width:auto;font-size:14px;padding:5px 10px}
.apito .gjogos{display:flex;flex-wrap:wrap;gap:6px;justify-content:center}
.apito .gjg{font-size:13px;padding:4px 10px;border:1px solid var(--line);border-radius:999px;background:var(--bg);display:inline-flex;align-items:center;gap:4px}
.apito .gjg[aria-pressed="true"]{border-color:var(--hist);box-shadow:0 0 0 1px var(--hist)}
.apito .gpulso{display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--live);margin-right:2px}
.apito .gsem{text-align:center;font-size:13px;margin:0}
.apito .glos .gfiltro{display:flex;width:fit-content;max-width:100%;margin:0 auto 8px;justify-content:center;flex-wrap:wrap;border:0;background:none;gap:4px}
.apito .glos .gfiltro button{border:1px solid var(--line);background:var(--bg);display:inline-flex;align-items:center;gap:5px}
.apito .glos .gfiltro button[aria-pressed="true"]{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.apito .gn{font-size:10px;font-weight:700;background:var(--hist);color:#fff;border-radius:999px;padding:0 5px;line-height:15px;min-width:15px;text-align:center}
.apito .gdesps{display:flex;flex-direction:column;gap:10px;margin-top:6px}
.apito .gdesp{border-top:1px solid var(--line);padding-top:8px}
.apito .gdesp-t{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--hist);text-align:center;margin:0 0 6px}
.apito .gcompj{margin:0 0 8px}
.apito .gcompj-t{font-size:13px;text-align:center;margin:0 0 5px;display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap}
.apito .gtits{border-color:var(--hist)}
.apito .gtitulos{list-style:none;margin:6px 0 0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:4px 18px}
.apito .gtitulos li{display:flex;align-items:baseline;justify-content:space-between;gap:10px;padding:5px 0;border-bottom:1px solid var(--line)}
.apito .gtit{font-family:var(--display);font-weight:600;font-size:15px;line-height:1.25}
.apito .gtitulos .textbtn{flex:none;font-size:12.5px}
.apito .gtag{display:inline-block;margin-right:4px;font-family:var(--body,inherit);font-size:10.5px;font-weight:600;letter-spacing:.01em;color:var(--muted);border:1px solid var(--line);border-radius:999px;padding:0 6px;line-height:15px;vertical-align:middle;white-space:nowrap}
.apito .gtag.ia{color:var(--hist);border-color:var(--hist)}
.apito .gbases{display:flex;flex-wrap:wrap;gap:4px 18px;font-size:13px;margin:4px 0 10px}
.apito .gforma{display:inline-flex;gap:2px;vertical-align:middle}
.apito .gforma i{font-style:normal;font-size:10px;font-weight:700;width:16px;line-height:16px;text-align:center;border-radius:4px;color:#fff;background:#6b7280}
.apito .gforma .fV{background:#15803d}
.apito .gforma .fD{background:#b91c1c}
.apito .gcols{display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:14px 22px}
.apito .gcol{min-width:0}
.apito .gcol h3{font-family:var(--display);font-size:16px;font-weight:700;margin:0;padding:0 0 5px;border-bottom:3px solid var(--hist)}
.apito .gcol-empate h3{border-bottom-color:var(--line)}
.apito .glado{margin-top:9px}
.apito .glado-t{font-size:12.5px;font-weight:700;margin:0}
.apito .glado-t .muted{font-weight:500}
.apito .gcol .gtitulos{grid-template-columns:minmax(0,1fr);margin-top:2px}
.apito .gnots{margin-top:8px;font-size:13px}
.apito .gnots summary{cursor:pointer;color:var(--muted)}
.apito .gnots ul{margin:6px 0 0;padding-left:18px}
.apito .gtitcab{display:flex;align-items:baseline;justify-content:space-between;gap:10px}
.apito .gtitcab>span{display:inline-flex;gap:12px;flex-wrap:wrap}
.apito .gtitcab .textbtn{font-size:12.5px;text-transform:none;letter-spacing:0}
.apito .gmao .gres-in{flex:0 1 150px}
.apito .gjogo-acoes{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:6px}
.apito .gmao{margin-top:8px;justify-content:center}
.apito .gmao input{flex:1 1 180px}
.apito .gmao select{font:inherit;font-size:14px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:999px;padding:6px 10px}
.apito .gficha{margin:0 0 16px}
.apito .gfcards{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:10px}
.apito .gfcard{border:1px solid var(--hist);border-radius:8px;padding:10px 12px;background:var(--raise)}
.apito .gfcard h3{margin:2px 0;font-size:15px;display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.apito .gflarga{grid-column:1/-1}
.apito .gftermos{list-style:none;margin:4px 0 0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:4px 16px;font-size:13px}
.apito .gchip{cursor:pointer;font-weight:500;color:var(--ink);background:var(--bg)}
.apito .gchip:hover{border-color:var(--ink)}
.apito .gchip.on{background:var(--hist);border-color:var(--hist);color:#fff}
.apito .gtermo dt .gchip{font-size:15px;font-weight:700;border:0;background:none;padding:0;line-height:1.3}
.apito .gtermo dt .gchip.on{color:var(--hist);background:none}
.apito .gsin .gchip,.apito .gant .gchip{margin:0 2px 1px 0;line-height:16px;font-size:12px}
.apito .gdest{border-color:var(--hist) !important;box-shadow:0 0 0 1px var(--hist);background:color-mix(in srgb,var(--hist) 7%,var(--raise))}
.apito .gcomp li.gdest{padding:8px 10px;border-radius:8px}
.apito .gsub{margin:8px 0 0}
.apito .gform{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.apito .gform input{flex:1 1 220px;min-width:0;font:inherit;font-size:15px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:999px;padding:7px 14px}
.apito .gform input:focus{outline:2px solid var(--hist);outline-offset:1px}
.apito .gir{font-weight:600;font-size:14px;padding:6px 14px;border-radius:999px;background:var(--ink);color:var(--bg)}
.apito .gres{margin-top:10px}
.apito .gbloco{margin:8px 0 0}
.apito .gorig{font-size:12px;margin:0 0 4px}
.apito .gpals{display:flex;flex-wrap:wrap;gap:6px}
.apito .gpal{font-size:14px;padding:2px 10px;border:1px solid var(--line);border-radius:999px;background:var(--bg)}
.apito .gpal:hover{border-color:var(--ink)}
.apito .gmais{margin-top:8px;font-size:13px}
.apito .glos .gabas,.apito .glos .gmods{display:flex;width:fit-content;max-width:100%;margin:0 auto 18px;justify-content:center;flex-wrap:wrap}
.apito .glos .gmods{border:0;background:none;gap:4px}
.apito .glos .gmods button{border:1px solid var(--line);background:var(--raise)}
.apito .glos .gmods button[aria-pressed="true"]{background:var(--ink);color:var(--bg);border-color:var(--ink)}
/* as expressões em lista, coladas umas às outras: a expressão à esquerda e a explicação à direita, uma por linha */
.apito .gtermos{display:block;margin:0 auto;max-width:980px;border-top:1px solid var(--line)}
.apito .gtermo{display:grid;grid-template-columns:minmax(130px,210px) minmax(0,1fr);gap:0 14px;padding:3px 4px;border-bottom:1px solid var(--line)}
.apito .gtermo.gdest{border-radius:6px}
.apito .gtermo dt{font-weight:700;font-size:15px;line-height:1.3;display:flex;align-items:baseline;gap:6px;flex-wrap:wrap}
.apito .gtermo dd{margin:0;font-size:13.5px;line-height:1.35}
.apito .gtermo dd p{margin:0}
.apito .gmod{font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.04em;color:var(--muted);margin:0}
.apito .gsin b,.apito .gant b{font-weight:600}
.apito .gant{color:var(--muted)}
.apito .gex{font-style:italic;color:var(--muted)}
.apito .gh2{font-family:var(--display);font-size:17px;font-weight:700;margin:16px 0 8px;display:flex;align-items:center;gap:8px}
.apito .gclubes{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:10px}
.apito .gclube{border:1px solid var(--line);border-radius:8px;padding:10px 12px;background:var(--raise)}
.apito .gclube h3{margin:0;font-size:15px;display:flex;align-items:center;gap:6px}
.apito .gcid{font-size:12.5px;margin:2px 0 6px}
.apito .gcid .gchip{font-size:12px;line-height:18px}
.apito .galc{display:flex;flex-wrap:wrap;gap:4px;margin-top:4px}
.apito .gnota{font-size:12.5px;color:var(--muted);margin:6px 0 0}
.apito .gcomps{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:4px 24px}
.apito .gcomp ul{list-style:none;margin:0;padding:0}
.apito .gcomp li{padding:8px 0;border-bottom:1px solid var(--line);font-size:14px}
.apito .gnotas{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:8px 32px}
.apito .gcita{margin:0 0 14px;padding:0 0 0 12px;border-left:3px solid var(--hist)}
.apito .gcita blockquote{margin:0;font-size:15px}
.apito .gcita figcaption{font-size:13px;color:var(--muted);margin-top:2px}
.apito .gideias{list-style:none;margin:0;padding:0}
.apito .gideias li{padding:8px 0;border-bottom:1px solid var(--line);font-size:14.5px}
.apito .gmeus-barra{display:flex;flex-direction:column;align-items:center;gap:4px;margin:-6px 0 16px}
.apito .gacres,.apito .gmeus{width:100%;text-align:center}
.apito .gacres-abrir{font-weight:600;color:var(--hist)}
.apito .gacres-form{justify-content:center;margin:8px auto 0;max-width:900px;padding:12px;border:1px dashed var(--hist);border-radius:10px;background:var(--raise)}
.apito .gacres-form input{flex:1 1 220px}
.apito .gacres-form select{font:inherit;font-size:14px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:999px;padding:6px 10px;max-width:100%}
.apito .gfeito{flex-basis:100%;font-size:13px;margin:4px 0 0;text-align:center}
.apito .gmeus-lista{list-style:none;margin:8px auto 0;padding:0;max-width:900px;text-align:left;font-size:14px}
.apito .gmeus-lista li{padding:6px 0;border-bottom:1px solid var(--line)}
.apito .gmeu-campo{display:inline-flex;flex-wrap:wrap;gap:4px;align-items:center;margin-left:8px}
.apito .gx{font-size:14px;line-height:1;color:var(--muted);padding:0 4px;border-radius:4px}
.apito .gx:hover{color:var(--live)}
.apito .gchip.meu{border-style:dashed;border-color:var(--hist)}
.apito .gcita.meu{border-left-style:dashed;border-left-color:var(--hist)}
.apito .gideias li.meu{border-bottom-style:dashed}
@media (max-width:640px){
  .apito .gclubes,.apito .gcomps,.apito .gnotas,.apito .gfcards,.apito .gftermos,.apito .gtitulos,.apito .gcurlista,.apito .gtermo{grid-template-columns:minmax(0,1fr)}
}
`;
