// Proteções dos pedidos que chegam de quem usa o site.

// endereços da própria máquina ou da rede interna (não se vai lá buscar nada a pedido de quem usa o site)
export const interno = (h) => /^(localhost|.*\.local|.*\.internal|0\.0\.0\.0|\[?::1?\]?|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|169\.254\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|\[?f[cd][0-9a-f]*:.*|\[?fe80:.*)$/i.test(String(h));

// limite de pedidos por pessoa (por IP): os modelos gratuitos têm quota por dia, e um abuso deixava o site sem eles
export function limitador({ porHora = 40 } = {}) {
  const contas = new Map();
  return (req, res, next) => {
    const ip = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "").split(",")[0].trim();
    const agora = Date.now();
    const c = contas.get(ip) || { n: 0, desde: agora };
    if (agora - c.desde > 3600e3) { c.n = 0; c.desde = agora; }
    c.n++;
    contas.set(ip, c);
    if (contas.size > 5000) contas.clear();
    if (c.n > porHora) return res.status(429).json({ erro: "demasiados pedidos: tenta daqui a pouco" });
    next();
  };
}
