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
else await medir();

async function medir() {
  console.log = () => {}; // o registo do servidor não interessa aqui
  const minutos = Number(process.env.MINUTOS) || 6;
  await import(pathToFileURL(path.resolve(process.argv[2] || ".", "server/index.js")));
  const t0 = Date.now();
  while (Date.now() - t0 < minutos * 60e3) {
    await new Promise((r) => setTimeout(r, 30e3));
    globalThis.gc(); globalThis.gc();
    const m = process.memoryUsage();
    linha(`#MEM ${((Date.now() - t0) / 60e3).toFixed(1)} min · preso no heap ${Math.round(m.heapUsed / MB)} MB · processo ${Math.round(m.rss / MB)} MB`);
  }
  const f = v8.writeHeapSnapshot(path.join(process.env.RUNNER_TEMP || "/tmp", "var.heapsnapshot"));
  const r = spawnSync(process.execPath, ["--max-old-space-size=6000", fileURLToPath(import.meta.url), "--analisar", f], { encoding: "utf8" });
  linha(r.stdout || "", r.stderr || "");
  fs.rmSync(f, { force: true });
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
