FROM node:24-alpine

RUN apk add --no-cache chromium

WORKDIR /testes

COPY package.json package-lock.json ./
RUN npm ci

COPY *.mjs ./

USER node

CMD ["npm", "test"]
