// Passar as preferências do link antigo para o novo. O browser guarda-as separadas por endereço, e nenhum site consegue ler
// as de outro: quem abre «/passar» no link antigo é levado para o novo com elas na parte do endereço depois do «#»,
// que o browser nunca envia a servidor nenhum. O link novo pede confirmação, guarda-as e limpa o endereço.
import { fundir, contar } from "./glossario/meus.js";

export const NOVO = "https://verifiedactionreports.vercel.app";
const SAO_DO_SITE = /^(var|glos|dist)-[a-z-]{1,30}$/;
const MARCA = "#passar=";

const ler = (t) => { try { return JSON.parse(t); } catch { return null; } };
const favoritos = (t) => { const v = ler(t); return Array.isArray(v) ? v.filter((x) => x && typeof x === "object" && x.id) : []; };

export function recolher(guardado) {
  const out = {};
  for (let i = 0; i < guardado.length; i++) { const k = guardado.key(i); if (SAO_DO_SITE.test(k)) out[k] = guardado.getItem(k); }
  return out;
}
// comprimidos: os favoritos são as notícias inteiras, e sem isto umas centenas podiam não caber num endereço
async function passarPor(fluxo, bytes, maximo = Infinity) {
  const leitor = new Blob([bytes]).stream().pipeThrough(fluxo).getReader();
  const partes = [];
  let n = 0;
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    if ((n += value.length) > maximo) throw new Error("dados a mais");
    partes.push(value);
  }
  return new Uint8Array(await new Blob(partes).arrayBuffer());
}
export async function codificar(dados) {
  const bytes = await passarPor(new CompressionStream("gzip"), new TextEncoder().encode(JSON.stringify(dados)));
  let s = "";
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export async function descodificar(t) {
  let d;
  try {
    const bytes = Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
    d = JSON.parse(new TextDecoder().decode(await passarPor(new DecompressionStream("gzip"), bytes, 20e6)));
  } catch { return null; }
  if (!d || typeof d !== "object" || Array.isArray(d)) return null;
  return Object.fromEntries(Object.entries(d).filter(([k, v]) => SAO_DO_SITE.test(k) && typeof v === "string"));
}

// os favoritos e as palavras do glossário juntam-se aos que já houver; nas outras escolhas fica a do link antigo
export function guardar(guardado, dados) {
  for (const [k, v] of Object.entries(dados)) {
    if (k === "var-favoritos") guardado.setItem(k, JSON.stringify([...new Map([...favoritos(v), ...favoritos(guardado.getItem(k))].map((x) => [x.id, x])).values()]));
    else if (k === "glos-meus") guardado.setItem(k, JSON.stringify(fundir(ler(guardado.getItem(k)), ler(v))));
    else guardado.setItem(k, v);
  }
}
export function resumo(dados) {
  const conta = (n, um, varios) => (n ? `${n} ${n === 1 ? um : varios}` : null);
  return [conta(favoritos(dados["var-favoritos"]).length, "favorito", "favoritos"), conta(contar(ler(dados["glos-meus"])), "palavra ou nota do glossário", "palavras e notas do glossário"),
    Object.keys(dados).some((k) => !["var-favoritos", "glos-meus"].includes(k)) ? "as tuas escolhas (ligas, língua, separadores)" : null].filter(Boolean);
}

// corre antes de a página se desenhar. Devolve true quando a pessoa já vai a caminho do link novo
export async function passagem(janela = window) {
  const { location, history } = janela;
  try {
    if (location.pathname === "/passar" && location.origin !== NOVO) {
      location.replace(`${NOVO}/${MARCA}${await codificar(recolher(janela.localStorage))}`);
      return true;
    }
    if (location.origin !== NOVO) return false;
    if (location.pathname === "/passar") history.replaceState(null, "", "/");
    if (!location.hash.startsWith(MARCA)) return false;
    const dados = await descodificar(location.hash.slice(MARCA.length));
    history.replaceState(null, "", "/");
    const o = dados ? resumo(dados) : [];
    if (!o.length) janela.alert("O link antigo não tem nada guardado neste browser. Abre-o no browser onde costumavas usar o site.");
    else if (janela.confirm(`Trazer do link antigo?\n\n• ${o.join("\n• ")}`)) guardar(janela.localStorage, dados);
  } catch (e) { console.warn("não consegui passar as preferências:", e); } // a página abre na mesma
  return false;
}
