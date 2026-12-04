import { createHmac, randomUUID } from 'node:crypto';

import { chromium } from 'playwright-core';

// O container de testes divide a rede com o Keycloak descartável. Em "localhost" o navegador aceita os
// cookies seguros sem HTTPS, e nenhum certificado precisa ser ignorado.
const KEYCLOAK = 'http://localhost:8080';
const REALM = 'tcc';
const RETORNO = 'https://localhost/';
const DESAFIO_PKCE = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM';
const ALFABETO_BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export const SENHA = 'Senha-de-teste-do-tema-123';

const ENDERECO_DE_LOGIN = `${KEYCLOAK}/realms/${REALM}/protocol/openid-connect/auth?${new URLSearchParams({
  client_id: 'web',
  response_type: 'code',
  scope: 'openid',
  redirect_uri: RETORNO,
  code_challenge: DESAFIO_PKCE,
  code_challenge_method: 'S256',
})}`;

export function abrirNavegador() {
  return chromium.launch({ executablePath: '/usr/bin/chromium-browser', args: ['--no-sandbox'] });
}

/**
 * Cada página tem um contexto próprio, sem a sessão das anteriores. A janela é alta para a página caber inteira:
 * o axe não mede o contraste do que fica cortado pela borda.
 */
export async function abrirLogin(navegador) {
  const contexto = await navegador.newContext({ viewport: { width: 1000, height: 1600 }, colorScheme: 'light' });

  const pagina = await contexto.newPage();

  await pagina.goto(ENDERECO_DE_LOGIN);

  return pagina;
}

export async function entrar(pagina, usuario, senha = SENHA) {
  await pagina.fill('#username', usuario);

  await pagina.fill('#password', senha);

  await enviar(pagina);
}

export async function enviar(pagina) {
  await Promise.all([pagina.waitForEvent('load'), pagina.click('[type=submit]')]);
}

/** Usuário criado pela API de administração, ainda sem autenticador. */
export async function criarUsuario() {
  const nome = `tema-${randomUUID()}`;

  const token = await obterTokenDeAdministrador();

  const resposta = await fetch(`${KEYCLOAK}/admin/realms/${REALM}/users`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: nome,
      email: `${nome}@exemplo.test`,
      firstName: 'Pessoa',
      lastName: 'de Teste',
      enabled: true,
      credentials: [{ type: 'password', value: SENHA, temporary: false }],
    }),
  });

  if (!resposta.ok) {
    throw new Error(`Não foi possível criar o usuário de teste: ${resposta.status}`);
  }

  return nome;
}

/** Código TOTP (RFC 6238) da chave que a tela mostra em base32. */
export function calcularTotp(chave) {
  const bits = [...chave.replace(/\s/g, '')]
    .map((letra) => ALFABETO_BASE32.indexOf(letra).toString(2).padStart(5, '0'))
    .join('');

  const segredo = Buffer.from(bits.match(/.{8}/g).map((octeto) => parseInt(octeto, 2)));

  const contador = Buffer.alloc(8);

  contador.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));

  const resumo = createHmac('sha1', segredo).update(contador).digest();

  const numero = resumo.readUInt32BE(resumo.at(-1) & 0xf) & 0x7fffffff;

  return String(numero % 1_000_000).padStart(6, '0');
}

async function obterTokenDeAdministrador() {
  const resposta = await fetch(`${KEYCLOAK}/realms/master/protocol/openid-connect/token`, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'password',
      client_id: 'admin-cli',
      username: process.env.KC_BOOTSTRAP_ADMIN_USERNAME,
      password: process.env.KC_BOOTSTRAP_ADMIN_PASSWORD,
    }),
  });

  const { access_token: token } = await resposta.json();

  return token;
}
