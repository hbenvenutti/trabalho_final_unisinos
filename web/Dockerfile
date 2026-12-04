FROM node:24-alpine AS base

WORKDIR /app

COPY package.json package-lock.json ./

RUN npm ci --no-audit --no-fund


FROM base AS fontes

COPY . .


FROM fontes AS compilacao

RUN npm run compilar


FROM fontes AS testes

USER node

CMD ["npm", "test", "--", "--runInBand"]


FROM nginxinc/nginx-unprivileged:1.29-alpine AS servico

COPY nginx.conf /etc/nginx/conf.d/default.conf

COPY --from=compilacao /app/dist /usr/share/nginx/html
