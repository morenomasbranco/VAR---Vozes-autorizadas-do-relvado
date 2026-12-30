// As línguas do site. Os textos fixos estão traduzidos aqui (e no dicionário UI do App.jsx), sem serviço nenhum; as
// notícias são traduzidas no browser de quem lê (tradutor.js). O Glossário e as outras ferramentas de escrita ficam em
// português, porque é da escrita em português que tratam.
import { createContext, useContext } from "react";

export const LANGS = [
  { id: "pt", nome: "Português", locale: "pt-PT" },
  { id: "en", nome: "English", locale: "en-GB" },
  { id: "es", nome: "Español", locale: "es-ES" },
  { id: "fr", nome: "Français", locale: "fr-FR" },
  { id: "it", nome: "Italiano", locale: "it-IT" },
  { id: "de", nome: "Deutsch", locale: "de-DE" },
];
const CHAVE = "var-lingua";
export const lerLingua = () => { try { const l = localStorage.getItem(CHAVE); return LANGS.some((x) => x.id === l) ? l : "pt"; } catch { return "pt"; } };
export const guardarLingua = (l) => { try { localStorage.setItem(CHAVE, l); } catch { /* sem armazenamento */ } };

// [português, inglês, espanhol, francês, italiano, alemão]; {n}, {hora}, {fonte}… são trocados pelo valor
const LISTA = [
  // a faixa do topo, com os próximos jogos
  ["Próximos jogos", "Upcoming matches", "Próximos partidos", "Prochains matchs", "Prossime partite", "Nächste Spiele"],
  ["Próximos jogos das distritais", "Upcoming district matches", "Próximos partidos de las distritales", "Prochains matchs de district", "Prossime partite distrettuali", "Nächste Spiele der Distriktligen"],
  ["Hoje", "Today", "Hoy", "Aujourd'hui", "Oggi", "Heute"],
  ["Amanhã", "Tomorrow", "Mañana", "Demain", "Domani", "Morgen"],
  ["Sem hora", "Time TBC", "Sin hora", "Heure à confirmer", "Orario da definire", "Uhrzeit offen"],
  ["Jogos anteriores", "Earlier matches", "Partidos anteriores", "Matchs précédents", "Partite precedenti", "Frühere Spiele"],
  ["Jogos seguintes", "Later matches", "Partidos siguientes", "Matchs suivants", "Partite successive", "Spätere Spiele"],
  ["Sem jogos das distritais marcados para hoje e amanhã.", "No district matches scheduled for today or tomorrow.", "No hay partidos de las distritales programados para hoy ni mañana.", "Aucun match de district prévu aujourd'hui ni demain.", "Nessuna partita distrettuale in programma oggi e domani.", "Keine Spiele der Distriktligen für heute und morgen angesetzt."],
  ["Próximos jogos das modalidades", "Upcoming matches in other sports", "Próximos partidos de otros deportes", "Prochains matchs des autres sports", "Prossime partite degli altri sport", "Nächste Spiele anderer Sportarten"],
  ["Próximos jogos do {clube}", "Upcoming {clube} matches", "Próximos partidos del {clube}", "Prochains matchs du {clube}", "Prossime partite: {clube}", "Nächste Spiele: {clube}"],
  ["Sem jogos das modalidades marcados para hoje e amanhã.", "No matches in other sports scheduled for today or tomorrow.", "No hay partidos de otros deportes programados para hoy ni mañana.", "Aucun match des autres sports prévu aujourd'hui ni demain.", "Nessuna partita di altri sport in programma oggi e domani.", "Heute und morgen keine Spiele anderer Sportarten angesetzt."],
  ["Sem jogos do {clube} marcados para os próximos sete dias.", "No {clube} matches scheduled for the next seven days.", "No hay partidos del {clube} programados para los próximos siete días.", "Aucun match du {clube} prévu dans les sept prochains jours.", "Nessuna partita in programma nei prossimi sette giorni: {clube}.", "Keine Spiele in den nächsten sieben Tagen: {clube}."],
  ["Não há jogos das modalidades a decorrer.", "No matches in other sports in progress.", "No hay partidos de otros deportes en curso.", "Aucun match des autres sports en cours.", "Nessuna partita di altri sport in corso.", "Derzeit keine laufenden Spiele anderer Sportarten."],
  ["Todos", "All", "Todos", "Tous", "Tutti", "Alle"],
  ["Futebol", "Football", "Fútbol", "Football", "Calcio", "Fußball"],
  ["Modalidades", "Other sports", "Otros deportes", "Autres sports", "Altri sport", "Andere Sportarten"],
  ["feminino", "women", "femenino", "féminin", "femminile", "Frauen"],
  ["Mais {n} jogos: escolhe a associação", "{n} more matches: choose the association", "{n} partidos más: elige la asociación", "{n} matchs de plus : choisis l'association", "Altre {n} partite: scegli l'associazione", "{n} weitere Spiele: Verband auswählen"],
  ["Desde as {hora}", "Since {hora}", "Desde las {hora}", "Depuis {hora}", "Dalle {hora}", "Seit {hora}"],
  // Ronda pela atualidade
  ["Ver mais {n} jogo em direto", "See {n} more live match", "Ver {n} partido más en directo", "Voir {n} autre match en direct", "Vedi altra {n} partita in diretta", "{n} weiteres Live-Spiel ansehen"],
  ["Ver mais {n} jogos em direto", "See {n} more live matches", "Ver {n} partidos más en directo", "Voir {n} autres matchs en direct", "Vedi altre {n} partite in diretta", "{n} weitere Live-Spiele ansehen"],
  ["Hoje no VAR", "Today on VAR", "Hoy en VAR", "Aujourd'hui sur VAR", "Oggi su VAR", "Heute bei VAR"],
  ["Últimas Manchetes", "Latest headlines", "Últimos titulares", "Derniers titres", "Ultimi titoli", "Neueste Schlagzeilen"],
  ["Ler a peça em {fonte}", "Read the story at {fonte}", "Leer la noticia en {fonte}", "Lire l'article sur {fonte}", "Leggi l'articolo su {fonte}", "Artikel bei {fonte} lesen"],
  ["Ler", "Read", "Leer", "Lire", "Leggi", "Lesen"],
  ["Todas as notícias", "All news", "Todas las noticias", "Toutes les actualités", "Tutte le notizie", "Alle Nachrichten"],
  ["A abrir…", "Opening…", "Abriendo…", "Ouverture…", "Apertura…", "Wird geöffnet…"],
  ["Este browser não consegue tocar este vídeo aqui.", "This browser can't play this video here.", "Este navegador no puede reproducir este vídeo aquí.", "Ce navigateur ne peut pas lire cette vidéo ici.", "Questo browser non riesce a riprodurre il video qui.", "Dieser Browser kann das Video hier nicht abspielen."],
  ["Abrir o vídeo", "Open the video", "Abrir el vídeo", "Ouvrir la vidéo", "Apri il video", "Video öffnen"],
  ["pesquisa {motor}", "{motor} search", "búsqueda {motor}", "recherche {motor}", "ricerca {motor}", "{motor}-Suche"],
  ["Encontrado na web pela pesquisa: {motor}", "Found on the web by {motor}", "Encontrado en la web por {motor}", "Trouvé sur le web par {motor}", "Trovato sul web da {motor}", "Im Web gefunden von {motor}"],
  // o menu das línguas e as ferramentas de escrita
  ["Os menus estão traduzidos; as notícias passam pelo Google Tradutor à medida que aparecem no ecrã.", "Menus are translated by hand; news goes through Google Translate as it appears on screen.", "Los menús están traducidos; las noticias pasan por el Traductor de Google a medida que aparecen en pantalla.", "Les menus sont traduits ; les actualités passent par Google Traduction à mesure qu'elles s'affichent.", "I menu sono tradotti; le notizie passano per Google Traduttore man mano che compaiono sullo schermo.", "Die Menüs sind übersetzt; Nachrichten laufen beim Anzeigen durch Google Übersetzer."],
  ["O Google Tradutor não está a responder: as notícias ficam na língua em que estão. Podes usar o «Traduzir página» do teu browser.", "Google Translate isn't responding, so news stays in its current language. You can use your browser's «Translate page» option.", "El Traductor de Google no responde: las noticias se quedan en su idioma. Puedes usar «Traducir página» en tu navegador.", "Google Traduction ne répond pas : les actualités restent dans leur langue. Vous pouvez utiliser « Traduire la page » dans votre navigateur.", "Google Traduttore non risponde: le notizie restano nella loro lingua. Puoi usare «Traduci pagina» nel tuo browser.", "Google Übersetzer antwortet nicht: Nachrichten bleiben in ihrer Sprache. Nutze «Seite übersetzen» in deinem Browser."],
  ["Outra língua? Usa o «Traduzir página» do teu browser.", "Another language? Use your browser's «Translate page» option.", "¿Otro idioma? Usa «Traducir página» en tu navegador.", "Une autre langue ? Utilisez « Traduire la page » dans votre navigateur.", "Un'altra lingua? Usa «Traduci pagina» nel tuo browser.", "Andere Sprache? Nutze «Seite übersetzen» in deinem Browser."],
  ["Esta ferramenta é para escrever em português e só existe em português.", "This tool is for writing in Portuguese and is only available in Portuguese.", "Esta herramienta es para escribir en portugués y solo existe en portugués.", "Cet outil sert à écrire en portugais et n'existe qu'en portugais.", "Questo strumento serve a scrivere in portoghese ed esiste solo in portoghese.", "Dieses Werkzeug ist zum Schreiben auf Portugiesisch und nur auf Portugiesisch verfügbar."],
  // Distritais
  ["Resultados que queres ver", "Results you want to see", "Resultados que quieres ver", "Résultats à afficher", "Risultati da mostrare", "Ergebnisse, die du sehen willst"],
  ["Associação", "Association", "Asociación", "Association", "Associazione", "Verband"],
  ["Todas as associações", "All associations", "Todas las asociaciones", "Toutes les associations", "Tutte le associazioni", "Alle Verbände"],
  ["Competição", "Competition", "Competición", "Compétition", "Competizione", "Wettbewerb"],
  ["Escolhe primeiro a associação", "Choose the association first", "Elige primero la asociación", "Choisissez d'abord l'association", "Scegli prima l'associazione", "Zuerst den Verband wählen"],
  ["Todas as competições", "All competitions", "Todas las competiciones", "Toutes les compétitions", "Tutte le competizioni", "Alle Wettbewerbe"],
  ["Limpar", "Clear", "Limpiar", "Effacer", "Cancella", "Zurücksetzen"],
  ["Canais das associações, do Canal 11 e da FPF", "Channels of the associations, Canal 11 and the FPF", "Canales de las asociaciones, de Canal 11 y de la FPF", "Chaînes des associations, de Canal 11 et de la FPF", "Canali delle associazioni, di Canal 11 e della FPF", "Kanäle der Verbände, von Canal 11 und der FPF"],
  ["Jogos das distritais em direto", "Live district matches", "Partidos distritales en directo", "Matchs de district en direct", "Partite distrettuali in diretta", "Bezirksligaspiele live"],
  ["Em direto", "Live", "En directo", "En direct", "In diretta", "Live"],
  ["{n} em direto", "{n} live", "{n} en directo", "{n} en direct", "{n} in diretta", "{n} live"],
  ["{n} agendados", "{n} scheduled", "{n} programados", "{n} programmés", "{n} in programma", "{n} geplant"],
  ["{n} jogo", "{n} match", "{n} partido", "{n} match", "{n} partita", "{n} Spiel"],
  ["{n} jogos", "{n} matches", "{n} partidos", "{n} matchs", "{n} partite", "{n} Spiele"],
  ["Nenhum jogo em direto nesta escolha.", "No live matches for this selection.", "Ningún partido en directo en esta selección.", "Aucun match en direct pour ce choix.", "Nessuna partita in diretta per questa scelta.", "Keine Live-Spiele für diese Auswahl."],
  ["Neste momento não há jogos das distritais em direto.", "There are no live district matches right now.", "Ahora mismo no hay partidos distritales en directo.", "Aucun match de district en direct pour le moment.", "Al momento non ci sono partite distrettuali in diretta.", "Derzeit laufen keine Bezirksligaspiele."],
  ["Hoje ainda começa um, às {hora}.", "One more starts today, at {hora}.", "Hoy todavía empieza uno, a las {hora}.", "Un autre commence aujourd'hui, à {hora}.", "Oggi ne inizia ancora una, alle {hora}.", "Heute beginnt noch eines, um {hora}."],
  ["Hoje ainda começam {n}, o primeiro às {hora}.", "{n} more start today, the first at {hora}.", "Hoy todavía empiezan {n}, el primero a las {hora}.", "{n} autres commencent aujourd'hui, le premier à {hora}.", "Oggi ne iniziano ancora {n}, la prima alle {hora}.", "Heute beginnen noch {n}, das erste um {hora}."],
  ["Ver mais jogos", "See more matches", "Ver más partidos", "Voir plus de matchs", "Vedi altre partite", "Mehr Spiele ansehen"],
  ["Ver mais", "See more", "Ver más", "Voir plus", "Vedi altro", "Mehr ansehen"],
  ["Intervalo", "Half-time", "Descanso", "Mi-temps", "Intervallo", "Halbzeit"],
  ["Hoje, {hora}", "Today, {hora}", "Hoy, {hora}", "Aujourd'hui, {hora}", "Oggi, {hora}", "Heute, {hora}"],
  ["Jogos em direto no YouTube", "Live matches on YouTube", "Partidos en directo en YouTube", "Matchs en direct sur YouTube", "Partite in diretta su YouTube", "Live-Spiele auf YouTube"],
  ["Em direto e agendados no YouTube", "Live and scheduled on YouTube", "En directo y programados en YouTube", "En direct et programmés sur YouTube", "In diretta e in programma su YouTube", "Live und geplant auf YouTube"],
  ["AO VIVO", "LIVE", "EN DIRECTO", "EN DIRECT", "IN DIRETTA", "LIVE"],
  ["Ecrã inteiro", "Full screen", "Pantalla completa", "Plein écran", "Schermo intero", "Vollbild"],
  ["Fechar", "Close", "Cerrar", "Fermer", "Chiudi", "Schließen"],
  ["Ver", "Watch", "Ver", "Regarder", "Guarda", "Ansehen"],
  ["Agendado", "Scheduled", "Programado", "Programmé", "In programma", "Geplant"],
  ["Neste momento não há jogos em direto nem agendados no YouTube desta associação.", "There are no live or scheduled matches on this association's YouTube right now.", "Ahora mismo no hay partidos en directo ni programados en el YouTube de esta asociación.", "Aucun match en direct ou programmé sur le YouTube de cette association pour le moment.", "Al momento non ci sono partite in diretta o in programma sul YouTube di questa associazione.", "Derzeit gibt es auf dem YouTube-Kanal dieses Verbands keine laufenden oder geplanten Spiele."],
  ["Neste momento não há jogos em direto nem agendados nos canais de YouTube das associações, do Canal 11 e da FPF.", "There are no live or scheduled matches on the YouTube channels of the associations, Canal 11 and the FPF right now.", "Ahora mismo no hay partidos en directo ni programados en los canales de YouTube de las asociaciones, de Canal 11 y de la FPF.", "Aucun match en direct ou programmé sur les chaînes YouTube des associations, de Canal 11 et de la FPF pour le moment.", "Al momento non ci sono partite in diretta o in programma sui canali YouTube delle associazioni, di Canal 11 e della FPF.", "Derzeit gibt es auf den YouTube-Kanälen der Verbände, von Canal 11 und der FPF keine laufenden oder geplanten Spiele."],
  ["{n} a ver", "{n} watching", "{n} viéndolo", "{n} spectateurs", "{n} spettatori", "{n} Zuschauer"],
  ["agora", "now", "ahora", "à l'instant", "adesso", "jetzt"],
  ["há {n} min", "{n} min ago", "hace {n} min", "il y a {n} min", "{n} min fa", "vor {n} Min."],
  ["há {n} h", "{n} h ago", "hace {n} h", "il y a {n} h", "{n} h fa", "vor {n} Std."],
  ["ontem", "yesterday", "ayer", "hier", "ieri", "gestern"],
  ["Notícia", "News", "Noticia", "Actualité", "Notizia", "Nachricht"],
  ["Comunicado", "Statement", "Comunicado", "Communiqué", "Comunicato", "Mitteilung"],
  ["Imprensa", "Press", "Prensa", "Presse", "Stampa", "Presse"],
  ["Tudo", "All", "Todo", "Tout", "Tutto", "Alles"],
  ["Clubes", "Clubs", "Clubes", "Clubs", "Club", "Vereine"],
  ["{n} clubes", "{n} clubs", "{n} clubes", "{n} clubs", "{n} club", "{n} Vereine"],
  ["Ver no {rede}", "View on {rede}", "Ver en {rede}", "Voir sur {rede}", "Vedi su {rede}", "Auf {rede} ansehen"],
  ["também no", "also on", "también en", "aussi sur", "anche su", "auch auf"],
  ["vídeo", "video", "vídeo", "vidéo", "video", "Video"],
  ["Sem ligação ao servidor", "Can't reach the server", "Sin conexión con el servidor", "Pas de connexion au serveur", "Nessuna connessione al server", "Keine Verbindung zum Server"],
  ["A carregar as associações e os clubes…", "Loading the associations and clubs…", "Cargando las asociaciones y los clubes…", "Chargement des associations et des clubs…", "Caricamento delle associazioni e dei club…", "Verbände und Vereine werden geladen…"],
  ["O que mostrar", "What to show", "Qué mostrar", "Que montrer", "Cosa mostrare", "Was angezeigt wird"],
  ["Notícias e comunicados de cada associação, a imprensa que fala dela e os posts do Instagram dos clubes ({n} notícias e comunicados).", "News and statements from each association, press coverage of it and the clubs' Instagram posts ({n} news items and statements).", "Noticias y comunicados de cada asociación, la prensa que habla de ella y los posts de Instagram de los clubes ({n} noticias y comunicados).", "Actualités et communiqués de chaque association, la presse qui en parle et les posts Instagram des clubs ({n} actualités et communiqués).", "Notizie e comunicati di ogni associazione, la stampa che ne parla e i post Instagram dei club ({n} notizie e comunicati).", "Nachrichten und Mitteilungen jedes Verbands, Presseberichte darüber und die Instagram-Beiträge der Vereine ({n} Nachrichten und Mitteilungen)."],
  ["Nada com esta pesquisa.", "Nothing for this search.", "Nada con esta búsqueda.", "Rien pour cette recherche.", "Nessun risultato per questa ricerca.", "Nichts zu dieser Suche."],
  ["Ainda sem notícias nem posts desta associação.", "No news or posts from this association yet.", "Todavía no hay noticias ni posts de esta asociación.", "Pas encore d'actualités ni de posts de cette association.", "Ancora nessuna notizia né post di questa associazione.", "Noch keine Nachrichten oder Beiträge dieses Verbands."],
];
export const FRASES = new Map(LISTA.map((l) => [l[0], Object.fromEntries(LANGS.map((x, i) => [x.id, l[i]]))]));
export function frase(lang, pt, valores = {}) {
  const t = FRASES.get(pt)?.[lang] || pt;
  return t.replace(/\{(\w+)\}/g, (m, k) => (k in valores ? valores[k] : m));
}

// a língua escolhida, as frases fixas (f) e a tradução de textos que chegam das fontes (tr: texto, língua dele)
export const LinguaCtx = createContext({ lang: "pt", locale: "pt-PT", f: (t, v) => frase("pt", t, v), tr: (t) => t });
export const useLingua = () => useContext(LinguaCtx);
