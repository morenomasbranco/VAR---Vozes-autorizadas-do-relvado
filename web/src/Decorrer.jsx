// Os jogos das modalidades que já começaram e de que o site não tem o resultado em direto (/api/jogos/agora), com a hora a
// que começaram e o canal: nas secções Modalidades, Porto, Benfica e Sporting. No hóquei em patins vem também o resultado.
import { useEffect, useState } from "react";
import { useLingua } from "./linguas.js";
import { Emblema, rotuloDaProva } from "./Proximos.jsx";

export const ehModalidade = (mod) => !!mod && mod !== "futebol";
// é uma equipa do clube desta secção? (as equipas B também; o Benfica de Castelo Branco não)
const EQUIPA = { porto: /^((f\.?c\.?|futebol clube do) )?porto( b)?$/i, benfica: /^((s\.?l\.?|sport lisboa e) )?benfica( b)?$/i, sporting: /^sporting( cp| clube de portugal)?( b)?$/i };
export const doClube = (clube, nome) => EQUIPA[clube].test(String(nome || "").trim());
const FUTEBOL = /^(fem|jun|juv|inic|sub|s\d|rev)/i;

// a lista, relida de minuto a minuto enquanto «ligado». Se o servidor não a der, fica null e usa-se a grelha da televisão
export function useComecados(API, ligado) {
  const [lista, setLista] = useState(null);
  useEffect(() => {
    if (!ligado) return undefined;
    let parar = false;
    const ler = () => fetch(`${API}/api/jogos/agora`).then((r) => r.json()).then((d) => { if (!parar && Array.isArray(d?.jogos)) setLista(d.jogos); }).catch(() => {});
    ler();
    const t = setInterval(ler, 60e3);
    return () => { parar = true; clearInterval(t); };
  }, [API, ligado]);
  return lista;
}
// um jogo da grelha da televisão com a forma dos outros
export const daGrelha = (z) => ({ id: `tv:${z.casa}|${z.fora}|${z.inicio}`, h: z.casa, a: z.fora, lh: [], la: [], comp: z.qualificador || null, mod: !z.qualificador || FUTEBOL.test(z.qualificador) ? "futebol" : "outra", inicio: z.inicio, tv: z });

export function CartaoComecou({ j, API, theme, Tv, modName }) {
  const { f, lang, locale } = useLingua();
  const equipa = (nome, lista, golos) => (
    <span className="lrow">
      <span className="lteam" translate="no"><Emblema key={`${lista}${theme}`} lista={lista} escuro={theme === "dark"} API={API} mudo size={18} /><span>{nome}</span></span>
      {golos != null && <b translate="no">{golos}</b>}
    </span>
  );
  const prova = rotuloDaProva(j, { sempre: true, lang, f, modName });
  return (
    <div className="lcard next">
      <span className="lcomp" title={prova}>{prova}</span>
      {equipa(j.h, j.lh, j.hs)}
      {equipa(j.a, j.la, j.as)}
      <span className="lfoot">
        <span className="ldesde">{f("Desde as {hora}", { hora: new Date(j.inicio).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Lisbon" }) })}</span>
        {j.tv && (j.tv.url ? <a href={j.tv.url} target="_blank" rel="noreferrer"><Tv tv={j.tv} /></a> : <Tv tv={j.tv} />)}
      </span>
    </div>
  );
}

export const DEC_CSS = `
.apito .livebar.jv .lcard .lteam img{object-fit:contain;flex:none}
.apito .livebar.jv .lcard.next .lteam{min-width:0;line-height:1.35}
.apito .livebar.jv .lcard.next .lteam>span,.apito .livebar.jv .lcard.next .lcomp{display:block;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.apito .livebar.jv .ldesde{font-size:11px;color:var(--muted);white-space:nowrap}
.apito .livebar.jv .lcard.next .lfoot{justify-content:space-between}
.apito .livebar.jv .lcard.next .lfoot a{color:inherit;text-decoration:none}
`;
