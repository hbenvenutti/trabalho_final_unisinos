FROM node:24-alpine AS base

WORKDIR /app

COPY package.json package-lock.json ./


FROM base AS fontes

RUN npm ci --no-audit --no-fund

COPY . .


FROM fontes AS compilacao

RUN npm run compilar


FROM fontes AS testes

USER node

# Com PGHOST definido, o Jest inclui os testes de integração com o PostgreSQL.
CMD ["npm", "test", "--", "--runInBand"]


FROM base AS servico

ENV NODE_ENV=production

RUN npm ci --omit=dev --no-audit --no-fund

COPY --from=compilacao /app/dist ./dist

COPY migracoes ./migracoes

USER node

CMD ["node", "dist/principal.js"]
