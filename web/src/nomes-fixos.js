// Nomes que um tradutor não deve mudar: os clubes portugueses cujo nome é também uma terra, uma pessoa ou uma palavra
// («Porto» → «Port», «Académico» → «Academic», «Chaves» → «Keys»). Serve os dois tradutores: o do browser (o site marca
// estes nomes com translate="no") e o do site, que repete a frase quando um deles sai mudado (tradutor.js).
const CLUBES = [
  "FC Porto", "Porto(?! (?:Alegre|Santo|Rico|Seguro))", "SL Benfica", "Benfica", "Sporting (?:CP|de Portugal|da Covilhã)", "Sporting", "SC Braga", "Braga",
  "Vitória (?:SC|de Guimarães|de Setúbal|FC)", "Boavista", "Famalicão", "Gil Vicente", "Moreirense", "Estoril Praia", "Estoril", "Casa Pia", "Rio Ave", "Santa Clara",
  "Arouca", "CD Nacional", "Estrela da Amadora", "AVS", "Tondela", "Alverca", "Académico de Viseu", "Académico", "Académica de Coimbra", "Académica", "Chaves", "Torreense",
  "Vizela", "Leixões", "Feirense", "Penafiel", "Paços de Ferreira", "Marítimo", "Oliveirense", "União de Leiria", "Felgueiras", "Farense", "Portimonense", "Belenenses",
  "Varzim", "Trofense", "Lusitânia", "Lourosa", "Amarante", "Fafe", "Sanjoanense", "Mafra",
];
// só são nomes de clubes quando a notícia os marca como o nome principal; soltos, são palavras do dia a dia
const SO_MARCADOS = ["Vitória", "Nacional", "Estrela", "União"];
// marcados na notícia, mas que se traduzem: os países e as seleções
const TRADUZ_SE = /^(?:Espanha|França|Inglaterra|Alemanha|Itália|Brasil|Países Baixos|Holanda|Bélgica|Croácia|Escócia|(?:República da )?Irlanda(?: do Norte)?|País de Gales|Suíça|Suécia|Noruega|Dinamarca|Finlândia|Islândia|Polónia|Turquia|Grécia|Marrocos|Estados Unidos|EUA|México|Canadá|Japão|Coreia do Sul|Arábia Saudita|Catar|Egito|Argélia|Tunísia|Costa do Marfim|Camarões|Gana|Cabo Verde|África do Sul|Colômbia|Uruguai|Paraguai|Equador|Chéquia|Eslováquia|Eslovénia|Sérvia|Ucrânia|Rússia|Áustria|Hungria|Roménia|Sele[cç][aã]o.*)$/;

const SOLTOS = new RegExp(`(?<antes>^|[^\\p{L}\\d])(?<nome>${CLUBES.join("|")})(?![\\p{L}\\d])`, "gu");
const INTEIRO = new RegExp(`^(?:${[...CLUBES, ...SO_MARCADOS].join("|")})$`, "u");

// um clube português que tem de sair igual da tradução
export const clubeFixo = (nome) => INTEIRO.test(String(nome || "").trim());
// um nome marcado com ==…== numa notícia que o tradutor do browser não deve tocar
export const nomeFixo = (nome) => !TRADUZ_SE.test(String(nome || "").trim());
// o texto em pedaços: { t, fixo } — os clubes ficam à parte do resto da frase
export function pedacos(texto) {
  const s = String(texto || ""), out = [];
  let i = 0;
  for (const m of s.matchAll(SOLTOS)) {
    const de = m.index + m.groups.antes.length;
    if (de > i) out.push({ t: s.slice(i, de), fixo: false });
    out.push({ t: m.groups.nome, fixo: true });
    i = de + m.groups.nome.length;
  }
  if (i < s.length || !out.length) out.push({ t: s.slice(i), fixo: false });
  return out;
}
