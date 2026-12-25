// A página pode estar noutro endereço (verifiedactionreports.vercel.app) e pedir os dados a este servidor. O browser só deixa se o
// servidor disser que confia nesse endereço. Outros endereços juntam-se em ALLOWED_ORIGIN, separados por vírgulas.
const DA_CASA = ["https://verifiedactionreports.vercel.app"];
const limpo = (o) => o.trim().replace(/\/+$/, "");

export function outroEndereco({ method, headers }, extra = process.env.ALLOWED_ORIGIN || "") {
  const origem = headers.origin;
  const aceites = [...DA_CASA, ...extra.split(",").map(limpo).filter(Boolean)];
  if (!origem || !aceites.includes(origem)) return { cabecalhos: { Vary: "Origin" }, terminar: false };
  const cabecalhos = { "Access-Control-Allow-Origin": origem, Vary: "Origin" };
  // antes de enviar dados (traduzir, ler uma imagem) o browser pergunta primeiro se pode, com um pedido OPTIONS
  const pergunta = method === "OPTIONS" && !!headers["access-control-request-method"];
  if (pergunta) Object.assign(cabecalhos, { "Access-Control-Allow-Methods": "GET, POST", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400" });
  return { cabecalhos, terminar: pergunta };
}
