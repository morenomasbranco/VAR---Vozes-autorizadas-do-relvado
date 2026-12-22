# Imagem do VAR: compila o site e corre o servidor (usada pelo Northflank ou por qualquer serviço com Docker)
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:22-alpine
WORKDIR /app
# ffmpeg: tira um fotograma dos vídeos que chegam sem imagem (e dos stories em vídeo)
# tesseract-ocr: lê o texto dos stories dos clubes (resultados, minutos, marcadores), em português
RUN apk add --no-cache ffmpeg tesseract-ocr tesseract-ocr-data-por
# o alojamento dá 488 MB ao contentor inteiro: 280 para o Node, 48 para as imagens guardadas (server/memoria.js) e o resto
# para o código, o ffmpeg e o tesseract. Com 384, tudo junto passava do limite e o alojamento terminava o processo
ENV NODE_ENV=production PORT=3001 NODE_OPTIONS=--max-old-space-size=280
COPY --from=build /app /app
EXPOSE 3001
CMD ["node", "server/index.js"]
