// Os próximos jogos das modalidades e dos três grandes, para as faixas das secções Porto, Benfica, Sporting e Modalidades e
// para os «Jogos a decorrer». Vêm dos sítios oficiais, lidos de seis em seis horas, um de cada vez:
// - as agendas dos clubes: o calendário público do FC Porto (ICS), a agenda do Benfica e a página do Sporting;
// - as federações: basquetebol (fpb.pt), andebol (ws.fpa.pt) e voleibol (o portal de resultados da FPV);
// - hoqueipatins.pt, para o hóquei em patins, que também dá o resultado enquanto se joga.
// Algumas destas páginas têm 1 a 4 MB. Leem-se aos bocados, jogo a jogo, e só ficam em memória os da próxima semana.
import { norm, sleep, entidades, soltar, formatador } from "../util.js";
import { canalDe, deLisboa } from "./zapping.js";

const H = 3600e3;
export const DIAS = 7;
const RELER = 6 * H;
const JOGO = 4 * H; // os que começaram há menos tempo do que isto ainda ficam (podem estar a decorrer)
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

// ───────── ajudas ─────────
const texto = (s) => entidades(String(s ?? "").replace(/<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
const um = (re, s) => s.match(re)?.[1] ?? null;

// lê o corpo de uma resposta aos bocados e entrega cada parte que começa em «marca» (até à marca seguinte), sem nunca ter a
// página inteira em memória
export async function aosBocados(corpo, marca, cada, max = 150e3) {
  const dec = new TextDecoder("utf-8");
  let resto = "", dentro = false;
  for await (const b of corpo) {
    resto += dec.decode(b, { stream: true });
    for (let i; (i = resto.indexOf(marca, dentro ? marca.length : 0)) >= 0; dentro = true) {
      if (dentro) cada(resto.slice(0, i));
      resto = resto.slice(i);
    }
    if (dentro && resto.length > max) { cada(resto); dentro = false; }
    if (!dentro) resto = resto.slice(-marca.length); // (a marca pode estar partida entre dois bocados)
  }
  if (dentro) cada(resto);
}

// a modalidade, com os nomes do site («hoqueiempatins», «Hóquei em Patins» e «hoquei-em-patins» → hoquei_patins)
const MODS = [[/^basquet/, "basquetebol"], [/^andebol/, "andebol"], [/^volei/, "voleibol"], [/^futsal/, "futsal"], [/^futeboldepraia/, "praia"], [/^futebol/, "futebol"], [/^hoquei(em)?patins|^hoquei$/, "hoquei_patins"], [/^(rugby|raguebi|ragueby)/, "ragby"]];
const NOME = { basquetebol: "Basquetebol", andebol: "Andebol", voleibol: "Voleibol", futsal: "Futsal", praia: "Futebol de praia", futebol: "Futebol", hoquei_patins: "Hóquei em patins", ragby: "Râguebi" };
const modDe = (s) => { const t = norm(s).replace(/[^a-z]+/g, ""); return MODS.find(([re]) => re.test(t))?.[1] || null; };

// da formação só ficam os juniores (sub-17 para cima)
const PEQUENOS = /sub ?-? ?(\d|1[0-6])(?!\d)|juvenis|iniciados|infantis|benjamins|\bbambis\b|escolares|minis?\b/;
// a marca do jogo, como na grelha da televisão («Futsal feminino», «Futebol Sub-19»): serve para não confundir equipas
function marcaDe(mod, nome, pistas) {
  const t = norm(pistas), sub = um(/sub ?-? ?(\d{2})/, t);
  return [NOME[mod] || nome, /femin|\bfem\b|\(f\)/.test(t) ? "feminino" : null, sub ? `Sub-${sub}` : /\bjuniores/.test(t) ? "juniores" : null].filter(Boolean).join(" ");
}

// o nome de uma equipa sem o patrocinador e sem maiúsculas a mais: «PÓVOA AC /BODEGÃO/CCR» → «Póvoa AC», «SL BENFICA  'B'» → «SL Benfica B»
const LIGACAO = new Set(["de", "do", "da", "dos", "das", "e", "os", "as"]);
const CURTAS = new Set(["mar", "são", "sao", "boa", "rio", "sul", "vil", "dom", "pés"]);
// «CD SANTA CLARA» → «CD Santa Clara» (só quando está tudo em maiúsculas; as palavras até três letras são siglas)
function minusculas(n) {
  if (n !== n.toUpperCase() || !/\p{L}{4}/u.test(n)) return n;
  return n.toLowerCase().split(" ").map((w, i) => {
    if (i && LIGACAO.has(w)) return w;
    if (/\./.test(w)) return w.toUpperCase();
    return w.split("-").map((p) => (/^\p{L}{1,3}$/u.test(p) && !CURTAS.has(p) ? p.toUpperCase() : p.replace(/\p{L}/u, (c) => c.toUpperCase()))).join("-");
  }).join(" ");
}
// (sigla: a fonte só escreve em maiúsculas as siglas, como «CENAP», e por isso ficam)
export function nomeEquipa(s, sigla = false) {
  const n = texto(s).replace(/^(.{3,}?)\s*\/.*$/, "$1").replace(/\s*-?\s*['"‘’]A['"‘’]\s*$/i, "").replace(/\s*['"‘’]([B-D])['"‘’]\s*$/i, " $1").trim();
  return sigla ? n : minusculas(n);
}
// «LIGA BPI» → «Liga BPI», «PARTICULARES SELECOES NACIONAIS» → «Particulares Seleções Nacionais»
const provaMinuscula = (s) => minusculas(s).replace(/Selecoes/g, "Seleções");
// «Campeonato Nacional Liga Feminina | 26/27 - Jornada 13 (F)» → «Campeonato Nacional Liga Feminina»
export function provaLimpa(s) {
  const partes = texto(s).replace(/\s*\((M|F)\)\s*$/, "").replace(/\s*\|?\s*(20)?\d\d\/(20)?\d\d\b/g, "").replace(/\s*\|\s*20\d\d\b/, "").split(/\s+[-–·|]\s+|,\s+(?=Jornada)/)
    .map((p) => p.trim()).filter((p) => p && !/^(jornada|fase regular|regular)\b|^\d+\.?ª? jornada$/i.test(p) && !(modDe(p) && norm(NOME[modDe(p)]) === norm(p)));
  return partes.length ? provaMinuscula(partes.slice(0, 2).join(" · ")).replace(/\bSemi[ -]Final\b/i, "Meia-final").replace(/ Jornada \d+$/, "") : null;
}
// as duas equipas de «FC Porto vs CD Fiães»
function par(s) {
  const p = texto(s).split(/\s+(?:vs?\.?|x)\s+/i);
  return p.length === 2 && p[0] && p[1] ? p.map((x) => nomeEquipa(x)) : null;
}
const horaDe = (s) => { const m = String(s || "").match(/(\d{1,2})\s*[h:]\s*(\d{2})/i); return m ? [Number(m[1]), Number(m[2])] : null; };
const canalConhecido = (s) => { const c = s ? canalDe(s) : null; return c?.id ? { ...c, canal: c.nome } : null; };

// de que clube é uma equipa (as equipas B e os escalões contam; o «Benfica de Castelo Branco» e o «Porto Salvo» não)
const CLUBES = {
  porto: /^((f ?c|futebol clube do|futebol clube) )?porto$/, benfica: /^((s ?l|sport lisboa e?) )?benfica$/, sporting: /^sporting( c ?p| clube( de)? portugal| (de )?lisbo(a|n))?$/,
};
const vistos = new Map();
export function clubeDe(nome) {
  let c = vistos.get(nome);
  if (c === undefined) {
    const n = norm(nome).replace(/[.'’‘"´`]/g, " ").replace(/[/(,|].*$|\s[-–].*$/, "").replace(/\s+/g, " ").trim().replace(/( (a|b|c|sad|f|fem\w*|masc\w*|sub ?-?\d\d|s\d\d|u\d\d|jun\w*))+$/, "");
    c = Object.keys(CLUBES).find((k) => CLUBES[k].test(n)) || null;
    if (vistos.size > 6000) vistos.clear();
    vistos.set(soltar(nome), c);
  }
  return c;
}

// ───────── os leitores ─────────
// cada um recebe «pedir» (faz o pedido e devolve a resposta), «dentro» (o jogo é desta semana?) e «agora»; devolve os jogos
const jogo = (id, [h, a], inicio, mod, x) => ({ id: id, h, a, inicio, mod, comp: null, marca: NOME[mod] || null, pais: "pt", lh: null, la: null, ...x });

// FC Porto: a agenda do clube, mês a mês, com a prova e o canal (a mesma lista que a página da agenda pede). O calendário
// para o telemóvel (fcporto.ics) não serve: tem dez anos de jogos e às vezes vem só com uma modalidade
async function porto({ pedir, dentro, agora }) {
  const mes = (d) => formatador("en-CA", { timeZone: "Europe/Lisbon" }).format(new Date(agora + d * 24 * H)).slice(0, 7), out = [];
  let vistos = 0;
  for (const m of new Set([mes(0), mes(DIAS)])) {
    const r = await (await pedir(`https://api.app.fcporto.pt/v2/calendars/${m}/occurrences?locale=pt&bundle=pt.thingpink.web.fcporto&platform=5`)).json();
    for (const x of r?.data || []) {
      vistos++;
      const n = String(x.start_date || "").match(/\d+/g)?.slice(0, 5).map(Number), hora = String(x.has_hour) !== "0";
      const inicio = n?.length === 5 ? deLisboa(n[0], n[1], n[2], ...(hora ? n.slice(3) : [15, 0])) : null;
      if (!inicio || !dentro(inicio)) continue;
      const equipas = par(x.title), [cat, ...resto] = x.tags || [], escalao = resto.join(" "), mod = modDe(cat);
      if (!equipas || !cat || PEQUENOS.test(norm(escalao)) || !equipas.some((e) => clubeDe(e) === "porto")) continue;
      const canal = texto(x.broadcaster?.name), tv = canal ? canalConhecido(canal) || { canal, nome: canal, logo: null, cor: null } : null;
      out.push(jogo(`fcp:${x.id}`, equipas, inicio, mod || "outra", { comp: provaLimpa(x.extra?.competition_name), marca: marcaDe(mod, texto(cat), escalao.replace(/(\d)([a-z])/gi, "$1 $2")), ...(hora ? {} : { semHora: true }), ...(tv ? { tv } : {}) }));
    }
  }
  if (!vistos) throw new Error("a agenda do FC Porto veio vazia"); // (responde sem nada, e sem dizer que falhou)
  return out;
}

// Benfica: a agenda do clube, dia a dia, com o canal
async function benfica({ pedir, dentro }) {
  const out = [];
  await aosBocados((await pedir("https://www.slbenfica.pt/pt-pt/agora/agenda")).body, 'class="agenda-day-item', (d) => {
    const dia = um(/data-full="(\d{4}-\d\d-\d\d)/, d)?.split("-").map(Number);
    if (!dia || !dentro(deLisboa(...dia, 12, 0), 12 * H)) return;
    for (const e of d.split('class="agenda-event-item"').slice(1)) {
      const g = (c) => texto(um(new RegExp(`class="${c}\\s*"[^>]*>([\\s\\S]*?)</`), e));
      const equipas = par(g("match")), hora = horaDe(g("hour")), comp = g("competition"), nomeMod = g("sport"), mod = modDe(nomeMod);
      const inicio = deLisboa(...dia, ...(hora || [15, 0]));
      if (!equipas || !nomeMod || !dentro(inicio) || PEQUENOS.test(norm(comp))) continue;
      const tv = canalConhecido(um(/CanaisTV\/([A-Za-z]+[\w+ ]*?)(?:-\d{4})?["?]/, e));
      out.push(jogo(`slb:${um(/data-id="([^"]+)"/, e) || `${inicio}|${equipas}`}`, equipas, inicio, mod || "outra", { comp: provaLimpa(comp), marca: marcaDe(mod, nomeMod, comp), ...(hora ? {} : { semHora: true }), ...(tv ? { tv } : {}) }));
    }
  });
  return out;
}

// Sporting: os próximos jogos que vêm na página de entrada do site
async function sporting({ pedir, dentro }) {
  const out = [];
  let trouxe = 0; // (numa semana sem jogos a lista fica vazia, mas a página traz os seguintes)
  await aosBocados((await pedir("https://sporting.pt/")).body, '{id:"', (p) => {
    const g = (k) => { const v = um(new RegExp(`[,{]${k}:("(?:[^"\\\\]|\\\\.)*")`), p); try { return v ? JSON.parse(v) : null; } catch { return null; } };
    const [grupo, equipa, adversario] = ["group", "team", "opponent"].map(g), inicio = Date.parse(g("date"));
    if (adversario) trouxe++;
    if (!grupo || !equipa || !adversario || !dentro(inicio) || PEQUENOS.test(norm(equipa))) return;
    const mod = grupo === "futebol" ? "futebol" : modDe(equipa), nos = equipa === "b" ? "Sporting CP B" : "Sporting CP", eles = nomeEquipa(adversario);
    const jogam = g("homeAway") === "fora" ? [eles, nos] : [nos, eles];
    out.push(jogo(`scp:${g("id")}`, jogam, inicio, mod || "outra", { comp: provaLimpa(g("competition")), marca: marcaDe(mod, g("teamLabel") || equipa, equipa) }));
  });
  if (!trouxe) throw new Error("a página do Sporting já não traz os jogos");
  return out;
}

// Basquetebol: o calendário da federação, uma competição de cada vez (sem escolher nenhuma, o site deles não responde a tempo)
const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export function lerFpb(html, dentro) {
  const out = [];
  for (const d of html.split('class="day-wrapper').slice(1)) {
    const [, dia, mes, ano] = texto(um(/class="date"[^>]*>([\s\S]*?)<\/h3>/, d)).match(/(\d{1,2}) (\p{L}{3})\p{L}* (\d{4})/u) || [];
    const m = MES.indexOf(norm(mes || ""));
    if (m < 0) continue;
    for (const g of d.split("/ficha-de-jogo?").slice(1)) {
      const equipas = [...g.matchAll(/class="fullName">([\s\S]*?)<\/span>/g)].map((x) => nomeEquipa(x[1])), hora = horaDe(texto(um(/class="hour[^"]*">([\s\S]*?)<\/h3>/, g)));
      const comp = texto(um(/class="competition">([\s\S]*?)<\/div>/, g)).replace(/^Campeonato da /, "");
      const inicio = hora && deLisboa(Number(ano), m + 1, Number(dia), ...hora);
      if (equipas.length < 2 || !inicio || !dentro(inicio)) continue; // (sem hora: já se jogou, e está lá o resultado)
      const [lh, la] = [...g.matchAll(/<img\s+alt="Logo [^"]*"\s+src="(https:[^"]+)"/g)].map((x) => x[1]);
      const tv = canalConhecido(um(/logos\/tv\/hp\/([\w-]+?)(?:app)?\.png/, g));
      out.push(jogo(`fpb:${um(/internalID=(\d+)/, g)}`, equipas, inicio, "basquetebol", { comp: comp || null, marca: marcaDe("basquetebol", null, comp), lh: lh || null, la: la || null, ...(tv ? { tv } : {}) }));
    }
  }
  return out;
}
async function basquetebol({ pedir, dentro, agora, esperar }) {
  const pagina = await (await pedir("https://www.fpb.pt/calendario/")).text();
  const jogos = new Map(lerFpb(pagina, dentro).map((j) => [j.id, j]));
  const provas = new Map([...pagina.matchAll(/<a href="\/?competicao\/(\d+)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => [m[1], texto(m[2])]).filter(([, n]) => n && !/2ª Divis|^Festa|\bMini/i.test(n)));
  const dia = (d) => new Date(agora + d * 24 * H).toISOString().slice(0, 10);
  let falhas = 0;
  for (const id of [...provas.keys()].slice(0, 12)) {
    await esperar(1500);
    try {
      const j = await (await pedir(`https://www.fpb.pt/wp-admin/admin-ajax.php?action=get_more_days&period[time_option]=loadmore&period[from_date]=${dia(0)}&period[to_date]=${dia(DIAS + 1)}&competicao=${id}`)).json();
      for (const x of lerFpb([].concat(j?.result || []).join("\n"), dentro)) jogos.set(x.id, x);
    } catch { falhas++; }
  }
  if (falhas && falhas === provas.size) throw new Error("a federação de basquetebol não respondeu a nenhuma competição");
  return [...jogos.values()];
}

// Andebol: a agenda da federação (JSON)
const ACENTOS = [[/\bTaca\b/g, "Taça"], [/\bDivisao\b/g, "Divisão"], [/\b(\d)a\b/g, "$1.ª"], [/\bTaça Portugal\b/g, "Taça de Portugal"]];
const acentuar = (s) => ACENTOS.reduce((t, [re, x]) => t.replace(re, x), s);
async function andebol({ pedir, dentro }) {
  const out = [];
  for (const x of await (await pedir("https://ws.fpa.pt/index.php/getAgendaJogosFAP/")).json()) {
    const dia = String(x.JOG_DATA || "").split("-").map(Number), hora = horaDe(x.JOG_HORA);
    if (dia.length !== 3 || !x.EQUIPA_CASA || !x.EQUIPA_FORA) continue;
    const inicio = deLisboa(...dia, ...(hora || [15, 0])), prova = texto(x.PROVA).replace(/^PO\w+\s*-?\s*/, "");
    if (!dentro(inicio) || PEQUENOS.test(norm(prova))) continue;
    out.push(jogo(`fpa:${x.ID_PROVA_JOGO}|${x.JOG_NUM_JOGO}`, [nomeEquipa(x.EQUIPA_CASA), nomeEquipa(x.EQUIPA_FORA)], inicio, "andebol", {
      comp: provaMinuscula(acentuar(prova)), marca: marcaDe("andebol", null, `${prova} ${x.PRO_SEXO === "F" ? "feminino" : ""}`), ...(hora ? {} : { semHora: true }),
    }));
  }
  return out;
}

// Voleibol: o portal de resultados da federação tem uma página com a época inteira de cada competição (uns 2,5 MB cada)
const FPV = "https://fpv-web.dataproject.com";
async function voleibol({ pedir, dentro, esperar }) {
  const inicio0 = await (await pedir(`${FPV}/MainHome.aspx`)).text();
  const menu = inicio0.slice(inicio0.indexOf("dropdown2")), epoca = menu.slice(0, menu.indexOf("</ul>"));
  const provas = [...epoca.matchAll(/CompetitionHome\.aspx\?ID=(\d+)"[^>]*>([^<]+)</g)].map((m) => [m[1], texto(m[2])]).filter(([, n]) => !/sub ?-?\d\d|juni|juven|cadet/i.test(n));
  if (!provas.length) throw new Error("o portal do voleibol já não traz as competições");
  const out = [];
  let falhas = 0;
  for (const [id, nome] of provas.slice(0, 8)) {
    await esperar(2000);
    try {
      await aosBocados((await pedir(`${FPV}/CompetitionMatches.aspx?ID=${id}`)).body, 'HF_WonSetHome" value', (b) => {
        const m = b.match(/HF_MatchDatetime" value="(\d\d)\/(\d\d)\/(\d{4}) - (\d\d):(\d\d)"/)?.slice(1).map(Number);
        if (!m) return;
        const quando = deLisboa(m[2], m[1], m[0], m[3], m[4]);
        if (!dentro(quando)) return;
        const equipas = ["Label2", "Label4"].map((k) => nomeEquipa(um(new RegExp(`_${k}"[^>]*>([^<]*)<`), b)));
        if (!equipas[0] || !equipas[1]) return;
        const [lh, la] = [...new Set([...b.matchAll(/https:\/\/images\.dataproject\.com\/fpv\/TeamLogo\/[\w/]+\.(?:jpg|png)/g)].map((x) => x[0]))];
        // (a Liga Solverde é a feminina e a Liga Una Seguros a masculina)
        const fem = /fem|solverde/i.test(nome), comp = acentuar(provaLimpa(nome) || "").replace(/ (Fem|Masc)$/, "");
        out.push(jogo(`fpv:${id}|${um(/mID=(\d+)/, b) || `${quando}|${equipas}`}`, equipas, quando, "voleibol", { comp: comp, marca: marcaDe("voleibol", null, fem ? "feminino" : ""), lh: lh || null, la: la || null }));
      });
    } catch { falhas++; }
  }
  if (falhas === provas.length) throw new Error("o portal do voleibol não respondeu a nenhuma competição");
  return out;
}

// Hóquei em patins: a agenda do hoqueipatins.pt (cada página do «ver mais» deles é um dia com jogos). Ficam as provas de
// seniores portuguesas, as europeias e mundiais, e os campeonatos principais de Espanha e de Itália
const HP = "https://www.hoqueipatins.pt";
const HP_FORA = /sub ?-?\d\d|u-?\d\d|veteran|masters|3 ?[x×] ?3|inter-regi|a[cç]orian|universit|bambis|escolares|benjamins/i;
const HP_PAIS = [[/ok liga(?! plata)|copa de(l rey| la reina)|supercopa de esp/i, "es"], [/serie a1|serie a femm|coppa italia(?! a2)|supercoppa/i, "it"], [/^wse|europeu|liga europeia|golden ?cat|eurockey/i, "eu"], [/^ws |^world|intercontinental/i, "un"], [/placard|^[23] ?divis|ta[cç]a de portugal|^elite cup|supertaça|^feminino/i, "pt"]];
export function lerHoquei(html, dentro) {
  const out = [];
  let comp = null;
  for (const l of html.split(/<tr\b/).slice(1)) {
    const nova = um(/class="leagueName"[^>]*>([\s\S]*?)<\/a>/, l);
    if (nova) { comp = texto(nova.replace(/<span class="competitionDay">[\s\S]*$/, "")); continue; }
    const [, id] = l.match(/data-live-event="(\d+)"/) || [], q = um(/data-sort-data="D(\d{8}[^"]*H\d{4})"/, l)?.match(/^(\d{4})(\d\d)(\d\d).*H(\d\d)(\d\d)$/)?.slice(1).map(Number);
    const pais = comp && !HP_FORA.test(comp) && HP_PAIS.find(([re]) => re.test(comp))?.[1];
    if (!id || !q || !pais) continue;
    const inicio = deLisboa(...q);
    if (!dentro(inicio)) continue;
    const lado = (c, fim) => { const t = um(new RegExp(`class="${c}[^"]*">([\\s\\S]*?)${fim}`), l) || ""; return [nomeEquipa(t, true), um(/src="(https:[^"]+)"/, t)]; };
    const [h, lh] = lado("teamHome", "</div>\\s*</div>"), [a, la] = lado("teamAway", "</div>\\s*</div>\\s*</td>");
    if (!h || !a) continue;
    const url = um(/class="tvGame">[\s\S]*?<a href="(https?:[^"]+)"/, l), onde = /fpp\.pt/.test(url || "") ? "FPP TV" : /youtu/.test(url || "") ? "YouTube" : "Online";
    const nome = acentuar(comp.replace(/^(\d) Divisao (.+)$/, "$1.ª Divisão · $2").replace(/^Campeonato Placard - Fase Regular$/, "Campeonato Placard").replace(/ - Fase Regular\b/, "").replace(/ - (?=Espanha$|It[aá]lia$)/, ", "));
    out.push(jogo(`hp:${id}`, [h, a], inicio, "hoquei_patins", { hp: id, comp: nome, marca: marcaDe("hoquei_patins", null, /iberdrola|femm|reina|women/i.test(comp) ? "feminino" : comp), pais, lh: lh && lh, la: la && la, ...(url ? { tv: { canal: onde, nome: onde, logo: null, cor: null, url: url } } : {}) }));
  }
  return out;
}
async function hoquei({ pedir, dentro, agora, esperar }) {
  const pagina = await (await pedir(`${HP}/agenda/`)).text();
  const jogos = new Map(lerHoquei(pagina, dentro).map((j) => [j.id, j]));
  const epoca = um(/data-season="(\d+)"/, pagina), fim = new Date(agora + DIAS * 24 * H).toISOString().slice(0, 10);
  let dia = um(/data-pagination-date="(\d{4}-\d\d-\d\d)"/, pagina);
  if (!epoca || !dia) throw new Error("a agenda do hóquei em patins mudou de forma");
  for (let n = 2; dia && dia < fim && n <= DIAS + 3; n++) {
    await esperar(1500);
    const r = await (await pedir(`${HP}/wp-admin/admin-ajax.php`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8", "X-Requested-With": "XMLHttpRequest" },
      body: new URLSearchParams({ action: "render_event_list", season: epoca, league: "0", team: "0", status: "future", order: "asc", limit: "300", show_games_by_round: "0", is_league_detail: "0", show_competition_separator: "1", hide_season: "1", tv: "0", url_key: "agenda", page: String(n), pagination_date: dia }).toString() })).json();
    for (const j of lerHoquei(r?.data?.html || "", dentro)) jogos.set(j.id, j);
    if (!r?.data?.pagination_date || r.data.pagination_date <= dia) break;
    dia = r.data.pagination_date;
  }
  return [...jogos.values()];
}
// o resultado dos jogos de hóquei a decorrer, da barra do topo do hoqueipatins.pt: id → [golos da casa, golos de fora]
export function lerResultados(html) {
  const out = new Map();
  for (const p of String(html || "").split("container-event-").slice(1)) {
    const id = um(/^(\d+)/, p), g = [...p.matchAll(/class="goals[^"]*">\s*(\d+|[^<]*)\s*</g)].map((x) => x[1].trim());
    if (id && /^\d+$/.test(g[0]) && /^\d+$/.test(g[1])) out.set(id, [Number(g[0]), Number(g[1])]);
  }
  return out;
}

// por ordem de confiança: quando duas fontes têm o mesmo jogo, vale o que diz a primeira
const FONTES = { basquetebol, andebol, voleibol, hoquei, benfica, porto, sporting };

export function createModalidades({ log = () => {}, buscar = fetch, esperar = sleep, fontes = FONTES } = {}) {
  const porFonte = new Map(); // fonte → jogos
  const estado = Object.fromEntries(Object.keys(fontes).map((f) => [f, { jogos: 0, lido: null, erro: null }]));
  let resultados = new Map();
  let versao = 0;

  async function pedir(url, o = {}) {
    const r = await buscar(url, { ...o, headers: { "User-Agent": UA, Accept: "text/html,application/json,*/*;q=0.8", "Accept-Language": "pt-PT,pt;q=0.9", ...o.headers }, signal: AbortSignal.timeout(45000) });
    if (!r.ok) throw new Error(`${new URL(url).hostname} respondeu ${r.status}`);
    return r;
  }

  // lê as fontes pedidas, uma de cada vez, e devolve as que falharam (dessas fica o que já se sabia)
  async function ler(nomes = Object.keys(fontes), agora = Date.now()) {
    const dentro = (t, folga = 0) => t > agora - JOGO - folga && t < agora + (DIAS + 1) * 24 * H + folga;
    const falhadas = [];
    for (const f of nomes) {
      try {
        const jogos = await fontes[f]({ pedir, dentro, agora, esperar });
        // uma fonte que tinha jogos por realizar e de repente não traz nenhum falhou, mesmo que não o diga
        if (!jogos.length && porFonte.get(f)?.some((j) => j.inicio > agora)) throw new Error("não trouxe nenhum jogo");
        porFonte.set(f, soltar([...new Map(jogos.map((j) => [j.id, j])).values()])); // (cópias: senão cada nome prendia na memória o bocado de página de onde saiu)
        estado[f] = { jogos: porFonte.get(f).length, lido: Date.now(), erro: null };
      } catch (e) { falhadas.push(f); estado[f] = { ...estado[f], erro: e.message }; }
      versao++;
      await esperar(3000);
    }
    return falhadas;
  }

  const jogos = () => Object.keys(fontes).flatMap((f) => porFonte.get(f) || []);
  const aJogar = (agora) => (porFonte.get("hoquei") || []).some((j) => agora > j.inicio && agora < j.inicio + 2.2 * H);
  async function lerAoVivo() {
    const r = await (await pedir("https://live.hoqueipatins.pt/api/schedule")).json();
    resultados = lerResultados(r?.data);
  }

  async function start() {
    await esperar(150e3); // depois de o servidor ter acabado de arrancar
    (async () => { for (;;) { await esperar(60e3); if (aJogar(Date.now())) await lerAoVivo().catch(() => {}); } })();
    // primeiro as agendas dos três clubes, que são rápidas; as federações demoram alguns minutos
    const ordem = Object.keys(fontes).reverse();
    for (let nomes = ordem, n = 0; ;) {
      nomes = await ler(nomes);
      if (nomes.length) log(`[Modalidades] por ler: ${nomes.map((f) => `${f} (${estado[f].erro})`).join(", ")}`);
      if (nomes.length && n < 5) { await esperar(5 * 2 ** n++ * 60e3); continue; } // só as que falharam: 5, 10, 20… minutos
      await esperar(RELER);
      nomes = ordem; n = 0;
    }
  }
  return { jogos, ler, lerAoVivo, resultado: (hp) => resultados.get(hp) || null, versao: () => versao, start, estado: () => estado };
}
