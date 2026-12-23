// Mede a memória do servidor com as fontes reais: arranca-o, de 30 em 30 s faz a limpeza do Node e escreve o que sobra
// (o que cresce depois da limpeza é o que fica preso), e no fim diz que textos cortados prendem páginas inteiras.
// Uso: MINUTOS=6 node --expose-gc scripts/medir-memoria.js [pasta do servidor]
import fs from "node:fs";
import v8 from "node:v8";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL, fileURLToPath } from "node:url";

const MB = 1048576;
const linha = (...x) => process.stdout.write(`${x.join(" ")}\n`);

if (process.argv[2] === "--analisar") analisar(process.argv[3]);
else if (process.argv[2] === "--comparar") comparar(process.argv[3], process.argv[4]);
else await medir();

async function medir() {
  console.log = () => {}; // o registo do servidor não interessa aqui
  const minutos = Number(process.env.MINUTOS) || 6;
  await import(pathToFileURL(path.resolve(process.argv[2] || ".", "server/index.js")));
  const guardadas = await import(pathToFileURL(path.resolve(process.argv[2] || ".", "server/store.js"))).then((m) => m.count, () => () => "?");
  const t0 = Date.now();
  const cada = minutos > 15 ? 120e3 : 30e3;
  const foto = (n) => v8.writeHeapSnapshot(path.join(process.env.RUNNER_TEMP || "/tmp", `var-${n}.heapsnapshot`));
  const outro = (...args) => { const x = spawnSync(process.execPath, ["--max-old-space-size=6000", fileURLToPath(import.meta.url), ...args], { encoding: "utf8" }); linha(x.stdout || "", x.stderr || ""); };
  let inicial = null; // aos 10 minutos, com o arranque já feito, para se ver o que cresce daí em diante
  while (Date.now() - t0 < minutos * 60e3) {
    await new Promise((r) => setTimeout(r, cada));
    globalThis.gc(); globalThis.gc();
    const m = process.memoryUsage();
    linha(`#MEM ${((Date.now() - t0) / 60e3).toFixed(1)} min · preso no heap ${Math.round(m.heapUsed / MB)} MB · processo ${Math.round(m.rss / MB)} MB · ${guardadas()} notícias`);
    if (minutos > 15 && !inicial && Date.now() - t0 > 10 * 60e3) inicial = foto("a");
  }
  const final = foto("b");
  outro("--analisar", final);
  if (inicial) outro("--comparar", inicial, final);
  process.exit(0);
}

function analisar(f) {
  if (fs.statSync(f).size > 500 * MB) return linha("fotografia da memória grande demais para analisar");
  const s = JSON.parse(fs.readFileSync(f, "utf8"));
  const { node_fields: NF, node_types: NT, edge_fields: EF, edge_types: ET } = s.snapshot.meta;
  const [nt, nn, ns, nc] = ["type", "name", "self_size", "edge_count"].map((x) => NF.indexOf(x));
  const [et, en, eto] = ["type", "name_or_index", "to_node"].map((x) => EF.indexOf(x));
  const N = s.nodes, E = s.edges, T = s.strings, nl = NF.length, el = EF.length;
  const tipo = (i) => NT[nt][N[i + nt]];
  const porTipo = {};
  const pai = new Map(); // texto cortado → texto inteiro
  let e = 0;
  for (let i = 0; i < N.length; i += nl) {
    porTipo[tipo(i)] = (porTipo[tipo(i)] || 0) + N[i + ns];
    for (let k = 0; k < N[i + nc]; k++, e += el) if (tipo(i) === "sliced string" && ET[et][E[e + et]] === "internal" && T[E[e + en]] === "parent") pai.set(i, E[e + eto]);
  }
  linha("#TIPOS", Object.entries(porTipo).sort((a, b) => b[1] - a[1]).slice(0, 9).map(([t, b]) => `${t} ${(b / MB).toFixed(1)}`).join(" · "), "MB");
  const grandes = new Set([...pai.values()].filter((p) => N[p + ns] > 4000));
  const soma = [...grandes].reduce((a, p) => a + N[p + ns], 0);
  linha(`#PRESOS ${grandes.size} páginas inteiras presas por textos cortados: ${(soma / MB).toFixed(1)} MB`);
  // quem segura os textos cortados: o nome do campo e o de quem o tem
  const donos = new Map();
  const junta = (mapa, k, p) => { const x = mapa.get(k) || new Set(); x.add(p); mapa.set(k, x); };
  e = 0;
  for (let i = 0; i < N.length; i += nl) for (let k = 0; k < N[i + nc]; k++, e += el) {
    const p = pai.get(E[e + eto]);
    if (p === undefined || !grandes.has(p) || tipo(i) === "sliced string") continue;
    const te = ET[et][E[e + et]];
    junta(donos, `${te === "property" || te === "context" ? T[E[e + en]] : `(${te})`} em ${T[N[i + nn]].slice(0, 40) || tipo(i)}`, p);
  }
  const mostra = (mapa, n) => [...mapa].map(([k, v]) => [k, v.size, [...v].reduce((a, p) => a + N[p + ns], 0) / MB]).sort((a, b) => b[2] - a[2]).slice(0, n);
  for (const [k, q, mb] of mostra(donos, 30)) linha(`#DONO ${mb.toFixed(1)} MB · ${q} páginas · ${k}`);
  // os textos grandes guardados de propósito (ou por engano), e quem os tem
  const inteiros = new Map();
  e = 0;
  for (let i = 0; i < N.length; i += nl) for (let k = 0; k < N[i + nc]; k++, e += el) {
    const p = E[e + eto];
    if (tipo(p) !== "string" || grandes.has(p) || N[p + ns] < 20000 || /string/.test(tipo(i))) continue;
    const te = ET[et][E[e + et]];
    junta(inteiros, `${te === "property" || te === "context" ? T[E[e + en]] : `(${te})`} em ${T[N[i + nn]].slice(0, 40) || tipo(i)}`, p);
  }
  for (const [k, q, mb] of mostra(inteiros, 12)) linha(`#TEXTO ${mb.toFixed(1)} MB · ${q} textos grandes · ${k}`);
  const paginas = new Map();
  for (const p of grandes) { const t = T[N[p + nn]]; junta(paginas, (t.match(/<title>(?:<!\[CDATA\[)?([^<\]]{3,60})/i)?.[1] || t.replace(/\s+/g, " ").slice(0, 60)).trim(), p); }
  for (const [k, q, mb] of mostra(paginas, 30)) linha(`#PAGINA ${mb.toFixed(1)} MB · ${q} × ${k}`);
}

// o que cresceu entre duas fotografias: os objetos pelos campos que têm, os textos por quem os guarda
function contar(f) {
  if (fs.statSync(f).size > 500 * MB) return null;
  const s = JSON.parse(fs.readFileSync(f, "utf8"));
  const { node_fields: NF, node_types: NT, edge_fields: EF, edge_types: ET } = s.snapshot.meta;
  const [nt, nn, ns, nc] = ["type", "name", "self_size", "edge_count"].map((x) => NF.indexOf(x));
  const [et, en, eto] = ["type", "name_or_index", "to_node"].map((x) => EF.indexOf(x));
  const N = s.nodes, E = s.edges, T = s.strings, nl = NF.length, el = EF.length;
  const soma = new Map();
  const mais = (k, b) => { const x = soma.get(k) || [0, 0]; x[0]++; x[1] += b; soma.set(k, x); };
  const visto = new Uint8Array(N.length / nl);
  const nomes = new Array(N.length / nl);
  let e = 0;
  for (let i = 0; i < N.length; i += nl) {
    const t = NT[nt][N[i + nt]], campos = [];
    let nome = T[N[i + nn]].slice(0, 50) || t;
    for (let k = 0; k < N[i + nc]; k++, e += el) if (ET[et][E[e + et]] === "property" && campos.length < 7 && T[E[e + en]] !== "__proto__") campos.push(T[E[e + en]]);
    if (t === "object" && nome === "Object") nome = `{${campos.join(",")}}`;
    nomes[i / nl] = nome;
    if (!/string/.test(t)) mais(`${t} ${/^(code|closure|hidden|object shape|native|number)$/.test(t) ? "" : nome}`, N[i + ns]);
  }
  e = 0;
  for (let i = 0; i < N.length; i += nl) for (let k = 0; k < N[i + nc]; k++, e += el) {
    const p = E[e + eto], te = ET[et][E[e + et]];
    if (te === "weak" || visto[p / nl] || !/string/.test(NT[nt][N[p + nt]])) continue;
    visto[p / nl] = 1;
    mais(`texto ${te === "property" || te === "context" ? T[E[e + en]] : `(${te})`} em ${nomes[i / nl]}`, N[p + ns]);
  }
  return soma;
}
function comparar(a, b) {
  const x = contar(a), y = contar(b);
  if (!x || !y) return linha("fotografias da memória grandes demais para comparar");
  const dif = [...y].map(([k, [n, t]]) => [k, n - (x.get(k)?.[0] || 0), (t - (x.get(k)?.[1] || 0)) / MB]).sort((p, q) => q[2] - p[2]);
  linha(`#CRESCEU no total ${dif.reduce((s, d) => s + d[2], 0).toFixed(1)} MB`);
  for (const [k, n, mb] of dif.slice(0, 40)) linha(`#CRESCEU ${mb.toFixed(2)} MB · ${n > 0 ? "+" : ""}${n} · ${k.slice(0, 130)}`);
}
