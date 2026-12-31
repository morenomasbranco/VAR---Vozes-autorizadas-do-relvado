// Nomes das equipas: a mesma equipa escrita de maneiras diferentes, e os vídeos de cada jogo juntos.
// Os nomes comparam-se com as mesmas regras do servidor (zapping.js): sem siglas de clube e com as abreviaturas
// que a ESPN, o zerozero e os títulos dos vídeos escrevem de maneiras diferentes («Man Utd», «Spurs», «PSG»)
const EQ_RUIDO = /\b(fc|sc|cf|ac|sl|cd|ad|ca|rc|afc|sad|ud|cs|gd|ss|us|ssc|vfl|vfb|bsc|tsg|fsv|nk|fk|sk|if|bk|cp|aa|gc|se|ec|club|clube|de|da|do|of|the|and|le|la|el)\b/g;
const EQ_NOMES = {
  vitoria: "vitoria guimaraes", guimaraes: "vitoria guimaraes", "sporting braga": "braga", inter: "inter milan", internazionale: "inter milan",
  atleti: "atletico madrid", atletico: "atletico madrid", psg: "paris saint germain", "paris sg": "paris saint germain", betis: "real betis", spurs: "tottenham", wolves: "wolverhampton",
  leipzig: "rb leipzig", brighton: "brighton hove albion", leverkusen: "bayer leverkusen", dortmund: "borussia dortmund",
  athletic: "athletic bilbao", "olympique marseille": "marseille", "olympique lyonnais": "lyon", "olympique lyon": "lyon", estoril: "estoril praia", boro: "middlesbrough",
};
const EQ_PALAVRAS = { munique: "munich", munchen: "munich", muenchen: "munich", koln: "cologne", colonia: "cologne", utd: "united", gladbach: "monchengladbach", mgladbach: "monchengladbach", nottm: "nottingham", afs: "avs", hotspur: "tottenham" };
const eqKey = (n) => {
  const base = String(n || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[.'’`-]/g, " ").replace(EQ_RUIDO, " ").replace(/\s+/g, " ").trim();
  return (EQ_NOMES[base] || base).split(" ").map((w) => EQ_PALAVRAS[w] || w).join(" ");
};
const eqTokCache = new Map();
export const eqTok = (n) => {
  let t = eqTokCache.get(n);
  if (!t) { t = eqKey(n).split(" ").filter(Boolean); if (eqTokCache.size > 5000) eqTokCache.clear(); eqTokCache.set(n, t); }
  return t;
};
// semelhança entre dois nomes (0 a 1); uma palavra que começa pela outra conta como igual («Man» e «Manchester»).
// Se sobram palavras diferentes dos dois lados, são clubes distintos com uma palavra em comum (Real Madrid e Real Sociedad)
export const eqSimil = (a, b) => {
  const A = eqTok(a), B = eqTok(b);
  if (!A.length || !B.length) return 0;
  const par = (x, y) => x === y || (x.length >= 3 && y.length >= 3 && (x.startsWith(y) || y.startsWith(x)));
  const iguais = A.filter((x) => B.some((y) => par(x, y))).length;
  if (iguais < A.length && B.some((y) => !A.some((x) => par(x, y)))) return 0;
  return iguais / Math.max(A.length, B.length);
};
export const eqIgualT = (a, b) => eqSimil(a, b) >= 0.5;
// o mesmo jogo: as duas equipas parecidas e o par convincente no conjunto (o Real Madrid não passa por Real Sociedad);
// aceita as equipas trocadas, porque há títulos de vídeos que as escrevem ao contrário
export const parNota = (h1, a1, h2, a2) => {
  const d = [eqSimil(h1, h2), eqSimil(a1, a2)], t = [eqSimil(h1, a2), eqSimil(a1, h2)];
  const ok = (p) => p[0] >= 0.5 && p[1] >= 0.5 && p[0] + p[1] >= 1.3;
  return Math.max(ok(d) ? d[0] + d[1] : 0, ok(t) ? t[0] + t[1] : 0);
};

// a equipa B, as sub-19 e as femininas não são a primeira equipa
const marca = (n) => eqTok(n).filter((x) => /^(b|c|sub|u?\d+|sub\d+|fem|feminin[oa]|women|w)$/.test(x)).join(" ");

const equipasDe = (v) => [v.teams?.home || v.home_team, v.teams?.away || v.away_team];

// Os vídeos de cada jogo, num só grupo. «grupos» traz já os jogos a decorrer e os que acabaram há pouco (chave → grupo)
// e é completado aqui; «jogoDoVideo» dá o jogo com resultados de um vídeo (ou null) e «grupoDoJogo» o grupo novo desse jogo.
// O que não se liga a nenhum jogo é devolvido. A mesma partida aparece escrita de várias maneiras («Lourosa FC 3-3 U. Leiria»,
// «Lusitânia de Lourosa FC 3-3 U. Leiria») e há entrevistas e golos só com uma das equipas: vão todos para o mesmo grupo.
export function juntarVideos(videos, { grupos, jogoDoVideo, grupoDoJogo, t, recente }) {
  const velho = (v) => t - v.created_time > recente, porLigar = [], semJogo = [];
  const mete = (g, v) => { g.vids.push(v); g.ult = Math.max(g.ult, v.created_time); };
  // do mais antigo para o mais recente: a chave do grupo não muda quando sai mais um vídeo do mesmo jogo
  const ordem = [...videos].sort((a, b) => a.created_time - b.created_time);
  for (const v of ordem) {
    const [h, a] = equipasDe(v), jogo = h && a ? jogoDoVideo(v, h, a) : null;
    if (!jogo) { if (!velho(v)) porLigar.push(v); continue; }
    if (velho(v) && !grupos.get(jogo.chave)?.live) continue; // vídeo antigo de um jogo que não está a decorrer
    if (!grupos.has(jogo.chave)) grupos.set(jogo.chave, grupoDoJogo(jogo));
    mete(grupos.get(jogo.chave), v);
  }
  // sem resultados em direto desse jogo: junta-se aos vídeos do mesmo par de equipas
  const nomes = (g) => (g.jogo ? [g.jogo.score.h, g.jogo.score.a] : [g.h, g.a]), soUma = [];
  for (const v of porLigar) {
    const [h, a] = equipasDe(v);
    if (!h || !a) { soUma.push(v); continue; }
    let g = null, nota = 0;
    for (const x of grupos.values()) { const n = parNota(...nomes(x), h, a); if (n > nota) { nota = n; g = x; } }
    // a fonte enganou-se numa das equipas («Penafiel 2-3 Tondela» no Feirense 2-3 Tondela): a outra equipa, do mesmo lado e
    // com o mesmo resultado, não pode ter tido dois jogos em tão pouco tempo
    if (!g && v.score) g = [...grupos.values()].find((x) => !x.jogo && x.vids.some((w) => w.score === v.score) && nomes(x).some((e, i) => { const n = [h, a][i]; return eqTok(e).join() === eqTok(n).join(); })) || null;
    if (!g) { const key = `t:${eqTok(h).join(" ")}|${eqTok(a).join(" ")}`; g = { key, jogo: null, live: false, vids: [], ult: 0, h, a }; grupos.set(key, g); }
    mete(g, v);
  }
  // só com uma equipa («Flash Interview Luís Tralhão (U. Leiria)»): o jogo dessa equipa com vídeos mais próximos na hora
  for (const v of soUma) {
    let g = null, nota = 0;
    if (v.equipa) for (const x of grupos.values()) {
      const n = Math.max(...nomes(x).map((e) => (marca(e) === marca(v.equipa) ? eqSimil(e, v.equipa) : 0)));
      if (n >= 0.5 && (n > nota || (n === nota && Math.abs(x.ult - v.created_time) < Math.abs(g.ult - v.created_time)))) { nota = n; g = x; }
    }
    if (g) mete(g, v); else semJogo.push(v);
  }
  const recentes = (a, b) => b.created_time - a.created_time;
  for (const g of grupos.values()) {
    g.vids.sort(recentes);
    if (g.jogo || !g.vids.length) continue;
    // o nome mais completo e com emblemas, e a competição que algum dos vídeos traga
    const peso = (v) => (v.equipas || []).filter((e) => e?.logo).length * 100 + equipasDe(v).join("").length;
    const melhor = g.vids.filter((v) => parNota(g.h, g.a, ...equipasDe(v)) > 0).sort((x, y) => peso(y) - peso(x))[0];
    [g.h, g.a] = equipasDe(melhor);
    g.equipas = melhor.equipas;
    g.comp = g.vids.find((v) => v.competition)?.competition || null;
  }
  return semJogo.sort(recentes);
}
