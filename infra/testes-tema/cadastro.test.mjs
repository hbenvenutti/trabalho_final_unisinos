import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';

import { abrirLogin, abrirNavegador, calcularTotp, enviar, SENHA } from './apoio.mjs';

let navegador;

before(async () => {
  navegador = await abrirNavegador();
});

after(async () => {
  await navegador.close();
});

test('o cadastro só libera o acesso depois de configurar o autenticador', async () => {
  const pagina = await abrirLogin(navegador);
  const retornos = vigiarRetornosParaAplicacao(pagina);

  await cadastrar(pagina, `cadastro-${randomUUID()}`);

  assert.deepEqual(retornos, [], 'o código de acesso saiu antes do segundo fator');
  assert.equal(await pagina.locator('#totp').count(), 1, 'a tela do autenticador não apareceu');

  await configurarAutenticador(pagina);

  assert.ok(retornos.at(-1)?.searchParams.has('code'), 'o acesso não foi liberado depois do autenticador');
});

function vigiarRetornosParaAplicacao(pagina) {
  const retornos = [];

  pagina.on('request', (pedido) => {
    if (pedido.url().startsWith('https://localhost/')) {
      retornos.push(new URL(pedido.url()));
    }
  });

  return retornos;
}

async function cadastrar(pagina, usuario) {
  await Promise.all([pagina.waitForEvent('load'), pagina.click('a[href*="registration"]')]);

  const campos = {
    username: usuario,
    password: SENHA,
    'password-confirm': SENHA,
    email: `${usuario}@exemplo.test`,
    firstName: 'Pessoa',
    lastName: 'de Teste',
  };

  for (const [campo, valor] of Object.entries(campos)) {
    await pagina.fill(`#${campo}`, valor);
  }

  await enviar(pagina);
}

async function configurarAutenticador(pagina) {
  await Promise.all([pagina.waitForEvent('load'), pagina.click('#mode-manual')]);

  const chave = await pagina.innerText('#kc-totp-secret-key');

  await pagina.fill('#totp', calcularTotp(chave));

  const retorno = pagina.waitForRequest((pedido) => pedido.url().startsWith('https://localhost/'));

  await pagina.click('#saveTOTPBtn');

  await retorno;
}
