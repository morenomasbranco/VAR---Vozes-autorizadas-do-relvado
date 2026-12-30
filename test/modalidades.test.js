// Os leitores das agendas dos clubes e das federações, com excertos das páginas verdadeiras (26/12/2026)
import test from "node:test";
import assert from "node:assert/strict";
import { horaMarcada } from "../server/pt/index.js";
import { aosBocados, clubeDe, createModalidades, lerResultados, nomeEquipa, provaLimpa } from "../server/sources/modalidades.js";

const T0 = Date.parse("2026-12-26T01:40Z");
const evento = (id, start_date, title, tags, prova, canal, has_hour = "1") => ({ id, type: "2", title, start_date, end_date: null, has_hour, category: { id: "4", name: "x" }, tags, broadcaster: canal ? { id: "1", type: "1", name: canal } : null, extra: { competition_name: prova, tickets_url: null } });
const PORTO = {
  "2026-12": [evento("4868", "2026-12-29 20:00:00", "FC Porto vs CA Queluz", ["basquetebol"], "Liga Portuguesa de Basquetebol", "Porto Canal"), { ...evento("2291", "2026-12-28 10:00:00", "Campanha - Dia de Jogo", ["fcporto", "museufcporto"]), type: "1", extra: null },
    evento("c", "2026-12-27 14:00:00", "AFS vs FC Porto B", ["futebol", "FUTEBOLB"], "II Liga"), evento("d", "2026-12-05 15:00:00", "Sporting CP vs FC Porto", ["basquetebol"], "Liga"), evento("e", "2026-12-30 15:00:00", "FC Porto vs CD Feirense", ["futebol", "SUB17FEMININO"], null), evento("f", "2026-12-30 11:00:00", "AD Taboeira vs FC Porto", ["futebol", "sub15"], "x")],
  "2027-01": [evento("g", "2027-01-02 00:00:00", "Nun'Álvares B vs FC Porto", ["futsal"], "III Divisão", null, "0"), evento("h", "2027-01-20 19:00:00", "FC Porto vs Longe", ["andebol"], "x")],
};
const BENFICA = `<div class="agenda-day-item empty " data-year="2026" data-full="2026-12-28T00:00:00"></div><div class="agenda-day-item  " data-full="2026-12-29T00:00:00"><div class="agenda-event-item" data-id="dp:match:1" data-sport-id="x"> <p class="hour"> 20h45 </p> <div class="channels visible-xs"> <img src="https://media.slbenfica.pt/-/media/benficadp/images/CanaisTV/BTV-2026" /> </div> <p class="match ">SL Benfica vs Sporting CP</p> <p class="competition">Liga Portugal 26/27 - Jornada 16 (M)</p> <p class="sport">Futebol</p> </div>
<div class="agenda-event-item" data-id="dp:match:2"> <p class="hour"> 21h00 </p> <p class="match ">AD Sanjoanense vs SL Benfica</p> <p class="competition">Campeonato Nacional Liga Feminina | 26/27 - Jornada 13 (F)</p> <p class="sport">H&#243;quei em Patins</p> </div></div>
<div class="agenda-day-item  " data-full="2026-09-29T00:00:00"><div class="agenda-event-item" data-id="dp:match:3"> <p class="hour"> 20h45 </p> <p class="match ">SL Benfica vs Antigo</p> <p class="competition">Liga</p> <p class="sport">Futebol</p> </div></div>`;
const SPORTING = `news:[{id:"noticia",title:"Trabalho",date:"24 DEZ 2026"}],items:$R[543]=[$R[544]={id:"scp-22044",group:"futebol",team:"masculino",competition:"Liga Portugal Betclic · Jornada 16",date:"2026-12-29T20:45:00.000Z",opponent:"SL BENFICA",homeAway:"fora",venue:"Estádio"},$R[546]={id:"ecal-1",group:"modalidades",team:"voleibol-feminino",teamLabel:"Voleibol Feminino",competition:"Liga · Fase regular, Jornada 13",date:"2026-12-29T21:00:00.000Z",opponent:"CA Madalena",homeAway:"casa",venue:"Pavilhão \\"João Rocha\\""},$R[548]={id:"x",group:"modalidades",team:"andebol",competition:null,date:"2027-03-29T21:00:00.000Z",opponent:"Longe",homeAway:"casa"}]`;
const jogoFpb = (id, h, a, hora, comp, tv = "") => `<a href="/ficha-de-jogo?internalID=${id}" class="game-wrapper-a loadingOnclick"><div class="image-container"><img alt="Logo ${h} " src="https://sav2.fpb.pt/${id}h.png"></div><span class="sigla">${h} </span> <span class="fullName">${h} </span>${hora ? `<div class="hour align-self-center"><h3>${hora}  </h3></div>` : ""}<div class="image-container"> <img  alt="Logo ${a} " src="https://sav2.fpb.pt/${id}a.png"></div><span class="fullName">${a} </span><div class="competition"> <span> <?//=$_SESSION['x'] . ' ' ?> ${comp}   </span> </div>${tv}</a>`;
const FPB = `<a href="/competicao/11440">Liga Betclic Masculina</a><a href="/competicao/11445">Liga Betclic Feminina</a><a href="/competicao/11443">2ª Divisão Masculina</a><div class="day-wrapper appear-animation"><h3 class="date"> 29 DEZ 2026        </h3>${jogoFpb(1, "FC Porto", "Queluz O Nosso Prego", "20H00", "Liga Betclic Masculina", '<img class = "tv-logo-alone" src="https://www.fpb.pt//wp-content/logos/tv/hp/daznapp.png" alt="Logo TV">')}${jogoFpb(9, "Já", "Jogado", "", "Liga")}</div>`;
const FPA = JSON.stringify([{ ID_PROVA_JOGO: "328785", JOG_DATA: "2026-12-28", JOG_HORA: "19:00", JOG_NUM_JOGO: "1104", EQUIPA_CASA: "PÓVOA AC /BODEGÃO/CCR/PROTEU", EQUIPA_FORA: "SL BENFICA  'B'", PROVA: "PO10 - Campeonato Nacional 2a Divisao  Feminina", PRO_SEXO: "F" }, { ID_PROVA_JOGO: "1", JOG_DATA: "2026-12-28", JOG_HORA: "12:30", EQUIPA_CASA: "A", EQUIPA_FORA: "B", PROVA: "PO07 - Campeonato Nacional Sub 16 Masculino" }]);
const FPV0 = `<ul class="dropdown2"><li><a id="C_145" href="CompetitionHome.aspx?ID=145">Liga SOLVERDE.PT 2026/27</a></li><li><a href="CompetitionHome.aspx?ID=150">Sub21 Fem - 1ª Divisão</a></li></ul><ul class="dropdown2"><li><a href="CompetitionHome.aspx?ID=99">Liga UNA Seguros 2025/26</a></li></ul>`;
const jogoFpv = (m, quando, h, a) => `<input type="hidden" name="ctl00$HF_WonSetHome" id="ctl00_HF_WonSetHome" value="0" /><input name="HF_MatchDatetime" id="x_HF_MatchDatetime" value="${quando}" /><p onclick="window.location='MatchStatistics.aspx?mID=${m}&amp;ID=145'"></p><span style='background-image:url("https://images.dataproject.com/fpv/TeamLogo/40/30/TeamLogo_20.jpg")'></span><span id="x_Label2" style="font-weight:normal;">${h}</span><span style='background-image:url("https://images.dataproject.com/fpv/TeamLogo/40/30/TeamLogo_19.jpg")'></span><span id="x_Label4" style="font-weight:normal;">${a}</span>`;
const FPV1 = `<html>${"x".repeat(3000)}${jogoFpv(1, "20/12/2026 - 15:00", "Velho", "Jogo")}${jogoFpv(2, "02/01/2027 - 15:00", "SC Braga", "SL Benfica")}</html>`;
const linhaHp = (id, sort, h, a, tv = "") => `<tr data-live-event="${id}" data-sort-data="${sort}" onclick="x"><td class="teamsGame textNoBreak"><div class="teamHome textNoBreak">\n ${h} <div class="logoTeam">\n<img class="crest" src="https://www.hoqueipatins.pt/${id}h.png" alt="${h}"/>\n </div>\n </div><div></div><div class="teamAway textNoBreak">\n<div class="logoTeam"><img class="crest" src="https://www.hoqueipatins.pt/${id}a.png"/>\n </div> ${a} </div>\n </div>\n </td><td class="tvGame">${tv}</td></tr>`;
const provaHp = (n) => `<tr class="competitionName"><td><div class="leagueName" style="x"><a href="https://x"><img src="https://x/y.gif"/> ${n}<span class="competitionDay">Jornada 4</span></a></div></td></tr>`;
const HP1 = `<table data-season="1122" data-pagination-date="2026-12-27"><tr class="dateSeparatorTableEventList"><td>domingo</td></tr>${provaHp("Sub19 Zona Norte")}${linhaHp(1, "D20261227L92111J0102H1700", "Miúdos", "Outros")}${provaHp("2 Divisao Norte")}${linhaHp(2, "D20261227L92111J0102H1730", "CENAP", "HC Mealhada")}</table>`;
const HP2 = JSON.stringify({ success: true, data: { html: `${provaHp("Campeonato Placard - Fase Regular")}${linhaHp(110394, "D20270102L91212J0004H1800", "SC Tomar", "Sporting CP", '<div class="gameIcons"><a href="https://tv.fpp.pt/live?l=99" target="_blank"></a></div>')}`, pagination_date: "2027-01-02" } });

const pedidos = [];
const site = (falha = null) => async (u, o) => {
  pedidos.push(`${o?.method || "GET"} ${u}`);
  if (falha && falha.test(u)) throw new Error("timeout");
  const mes = u.match(/fcporto\.pt\/v2\/calendars\/(\d{4}-\d\d)\/occurrences/)?.[1];
  const r = [[/api\.app\.fcporto/, JSON.stringify({ data: PORTO[mes] || [] })], [/slbenfica/, BENFICA], [/\/\/sporting\.pt/, SPORTING], [/fpb\.pt\/calendario/, FPB], [/competicao=11445/, JSON.stringify({ result: ['<div class="day-wrapper x"><h3 class="date">30 DEZ 2026</h3>', jogoFpb(2, "Sporting CP", "GDRAR REMAX Évora", "15H30", "Liga Betclic Feminina"), "</div>"], hasmore: true })], [/get_more_days/, '{"result":[],"hasmore":false}'], [/getAgendaJogosFAP/, FPA], [/MainHome/, FPV0], [/CompetitionMatches\.aspx\?ID=145/, FPV1], [/hoqueipatins\.pt\/agenda/, HP1], [/admin-ajax\.php$/, HP2]].find(([re]) => re.test(u));
  return r ? new Response(r[1]) : new Response("", { status: 404 });
};
const criar = (falha) => createModalidades({ buscar: site(falha), esperar: async () => {} });
const ver = (m, fonte) => m.jogos().filter((j) => j.id.startsWith(`${fonte}:`)).map((j) => `${new Date(j.inicio).toISOString().slice(5, 16)} ${j.h} - ${j.a} | ${j.mod} | ${j.comp} | ${j.marca} | ${j.tv?.canal || "—"}`);

test("modalidades: lê as agendas dos clubes e das federações, só com os jogos da próxima semana", async () => {
  const m = criar();
  assert.deepEqual(await m.ler(undefined, T0), []);
  assert.deepEqual(ver(m, "fcp"), ["12-29T20:00 FC Porto - CA Queluz | basquetebol | Liga Portuguesa de Basquetebol | Basquetebol | Porto Canal", "12-27T14:00 AFS - FC Porto B | futebol | II Liga | Futebol | —", "12-30T15:00 FC Porto - CD Feirense | futebol | null | Futebol feminino Sub-17 | —", "01-02T15:00 Nun'Álvares B - FC Porto | futsal | III Divisão | Futsal | —"]);
  assert.deepEqual(m.jogos().filter((j) => j.semHora).map((j) => j.id), ["fcp:g"]);
  assert.deepEqual(ver(m, "slb"), ["12-29T20:45 SL Benfica - Sporting CP | futebol | Liga Portugal | Futebol | BTV", "12-29T21:00 AD Sanjoanense - SL Benfica | hoquei_patins | Campeonato Nacional Liga Feminina | Hóquei em patins feminino | —"]);
  assert.deepEqual(ver(m, "scp"), ["12-29T20:45 SL Benfica - Sporting CP | futebol | Liga Portugal Betclic | Futebol | —", "12-29T21:00 Sporting CP - CA Madalena | voleibol | Liga | Voleibol feminino | —"]);
  assert.deepEqual(ver(m, "fpb"), ["12-29T20:00 FC Porto - Queluz O Nosso Prego | basquetebol | Liga Betclic Masculina | Basquetebol | DAZN", "12-30T15:30 Sporting CP - GDRAR REMAX Évora | basquetebol | Liga Betclic Feminina | Basquetebol feminino | —"]);
  assert.deepEqual(ver(m, "fpa"), ["12-28T19:00 Póvoa AC - SL Benfica B | andebol | Campeonato Nacional 2.ª Divisão Feminina | Andebol feminino | —"]);
  assert.deepEqual(ver(m, "fpv"), ["01-02T15:00 SC Braga - SL Benfica | voleibol | Liga SOLVERDE.PT | Voleibol feminino | —"]);
  assert.deepEqual(ver(m, "hp"), ["12-27T17:30 CENAP - HC Mealhada | hoquei_patins | 2.ª Divisão · Norte | Hóquei em patins | —", "01-02T18:00 SC Tomar - Sporting CP | hoquei_patins | Campeonato Placard | Hóquei em patins | FPP TV"]);
  const logos = Object.fromEntries(m.jogos().filter((j) => j.lh).map((j) => [j.id, [j.lh, j.la]]));
  assert.deepEqual(logos["fpb:1"], ["https://sav2.fpb.pt/1h.png", "https://sav2.fpb.pt/1a.png"]);
  assert.deepEqual(logos["hp:110394"], ["https://www.hoqueipatins.pt/110394h.png", "https://www.hoqueipatins.pt/110394a.png"]);
  assert.match(logos["fpv:145|2"][1], /TeamLogo_19\.jpg$/);
  assert.ok(!pedidos.some((u) => /competicao=11443|ID=150|ID=99/.test(u))); // nem as segundas divisões, nem a formação, nem a época passada
  assert.equal(pedidos.filter((u) => u.startsWith("POST")).length, 1); // o «ver mais» para quando já passou uma semana
});

test("modalidades: uma fonte que falha não estraga as outras, e fica com o que já tinha", async () => {
  const m = criar(/fcporto|getAgenda/);
  assert.deepEqual(await m.ler(undefined, T0), ["andebol", "porto"]);
  assert.deepEqual([ver(m, "fcp").length, ver(m, "slb").length, m.estado().porto.erro, m.estado().benfica.erro], [0, 2, "timeout", null]);
  let mudo = false;
  const vazio = createModalidades({ buscar: async (u) => (mudo ? new Response("") : /fcporto/.test(u) ? new Response('{"data":[]}') : site()(u)), esperar: async () => {} });
  assert.deepEqual(await vazio.ler(["porto", "benfica"], T0), ["porto"]); // um calendário vazio é uma falha
  mudo = true;
  assert.deepEqual([await vazio.ler(["benfica"], T0 + 60e3), ver(vazio, "slb").length], [["benfica"], 2]); // e não apaga os jogos que já se sabiam
  const v = m.versao();
  await m.ler(["benfica"], T0 + 60e3);
  assert.ok(ver(m, "slb").length === 2 && m.versao() > v);
});

test("modalidades: nomes das equipas, competições e clubes", () => {
  assert.deepEqual(["CJ A. GARRETT /GESTI DOURO UAE", "SPORTING CP  'A'", "FC PORTO  'B'", "CF OS BELENENSES / ESFERA AM", "B.E.C.A.", "Vitória SC", "CD SANTA CLARA", "BSA-GALP"].map((n) => nomeEquipa(n)), ["CJ A. Garrett", "Sporting CP", "FC Porto B", "CF os Belenenses", "B.E.C.A.", "Vitória SC", "CD Santa Clara", "BSA-Galp"]);
  assert.deepEqual(["Torneio Memorial Pedro Raimundo | 2026 - Semi Final (M)", "Basquetebol · Liga Betclic · Fase regular, Jornada 12", "Allianz Cup · Meias-finais", "Segunda Liga 26/27 - Jornada 16 (M)", "Jornada 3", null, "LIGA BPI 26/27", "TAÇA CEV · 1/8 FINAL", "Euro Cup Women - Grupo I Jornada 7 (F)"].map(provaLimpa), ["Torneio Memorial Pedro Raimundo · Meia-final", "Liga Betclic", "Allianz Cup · Meias-finais", "Segunda Liga", null, null, "Liga BPI", "Taça CEV · 1/8 Final", "Euro Cup Women · Grupo I"]);
  assert.deepEqual(["Benfica", "SL Benfica B", "Sport Lisboa e Benfica", "S.L. Benfica Sub-23", "FC Porto", "Porto B", "Futebol Clube do Porto", "Sporting", "Sporting CP", "Sporting Clube de Portugal", "Sporting CP - Futebol SAD"].map(clubeDe), [..."bbbb"].map(() => "benfica").concat(Array(3).fill("porto"), Array(4).fill("sporting")));
  assert.deepEqual(["Benfica de Castelo Branco", "Sport Lisboa e Olivais", "SIM Porto Salvo", "Porto Santo", "Sporting de Espinho", "Sporting Braga", "Sporting KC", "SC Braga"].map(clubeDe), Array(8).fill(null));
});

test("modalidades: lê uma página aos bocados, mesmo com a marca partida ao meio", async () => {
  const partes = [];
  const bytes = new TextEncoder().encode("lixo é [MARCA]um á[MARCA]dois ç[MARCA]três");
  await aosBocados((async function* () { for (let i = 0; i < bytes.length; i += 3) yield bytes.slice(i, i + 3); })(), "[MARCA]", (p) => partes.push(p));
  assert.deepEqual(partes, ["[MARCA]um á", "[MARCA]dois ç", "[MARCA]três"]);
  partes.length = 0; // uma parte enorme corta-se, e a seguinte lê-se na mesma
  await aosBocados((async function* () { yield new TextEncoder().encode(`#a${"x".repeat(500)}`); yield new TextEncoder().encode("yyy#b"); })(), "#", (p) => partes.push(p.slice(0, 2)), 100);
  assert.deepEqual(partes, ["#a", "#b"]);
});

test("modalidades: o resultado dos jogos de hóquei a decorrer", () => {
  const item = (id, h, a) => `<li class="agenda-item container-event-${id}" itemscope><span class="live_time_${id} live_time"></span><span class="goals numberResult live_result_${id}_0">${h}</span><span class="goals numberResult live_result_${id}_1">${a}</span></li>`;
  assert.deepEqual([...lerResultados(item(110035, 3, 4) + item(110394, "—", "—"))], [["110035", [3, 4]]]);
  assert.equal(lerResultados(null).size, 0);
});

test("jogos da federação sem hora marcada: 00:00 e 23:59 querem dizer que ainda não se sabe", () => {
  const h = (t) => { const r = horaMarcada({ inicio: Date.parse(t), semHora: false }); return [new Date(r.inicio).toISOString().slice(0, 16), r.semHora]; };
  assert.deepEqual(["2026-12-31T00:00Z", "2026-12-31T23:59Z", "2026-12-31T21:30Z", "2026-06-30T23:00Z"].map(h), [["2026-12-31T15:00", true], ["2026-12-31T15:00", true], ["2026-12-31T21:30", false], ["2026-07-01T14:00", true]]);
  assert.deepEqual(horaMarcada({ inicio: null }), { inicio: null, semHora: false });
});
