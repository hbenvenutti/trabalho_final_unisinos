import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';

import { AxeBuilder } from '@axe-core/playwright';

import { abrirLogin, abrirNavegador, calcularTotp, criarUsuario, entrar, enviar, SENHA } from './apoio.mjs';

const IMPACTOS_BARRADOS = ['serious', 'critical'];
const CODIGO_ERRADO = '000000';

let navegador;

before(async () => {
  navegador = await abrirNavegador();
});

after(async () => {
  await navegador.close();
});

async function abrirEntrada() {
  return abrirLogin(navegador);
}

async function abrirEntradaComErro() {
  const pagina = await abrirLogin(navegador);

  await entrar(pagina, 'ninguem', 'senha-errada-123');

  return pagina;
}

async function abrirCadastro() {
  const pagina = await abrirLogin(navegador);

  await Promise.all([pagina.waitForEvent('load'), pagina.click('a[href*="registration"]')]);

  return pagina;
}

async function abrirCadastroComErros() {
  const pagina = await abrirCadastro();

  await enviar(pagina);

  return pagina;
}

async function abrirConfiguracaoDoAutenticador() {
  const pagina = await abrirLogin(navegador);

  await entrar(pagina, await criarUsuario());

  await pagina.waitForSelector('#totp');

  return pagina;
}

async function abrirConfiguracaoManual() {
  const pagina = await abrirConfiguracaoDoAutenticador();

  await Promise.all([pagina.waitForEvent('load'), pagina.click('#mode-manual')]);

  return pagina;
}

async function abrirConfiguracaoComErro() {
  const pagina = await abrirConfiguracaoManual();

  await pagina.fill('#totp', CODIGO_ERRADO);

  await enviar(pagina);

  return pagina;
}

// Configura o autenticador de um usuário novo e entra de novo, para chegar à tela que pede o código.
async function abrirPedidoDoCodigo() {
  const usuario = await criarUsuario();

  const primeiroAcesso = await abrirLogin(navegador);

  await entrar(primeiroAcesso, usuario, SENHA);

  await Promise.all([primeiroAcesso.waitForEvent('load'), primeiroAcesso.click('#mode-manual')]);

  const chave = await primeiroAcesso.innerText('#kc-totp-secret-key');

  await primeiroAcesso.fill('#totp', calcularTotp(chave));

  const retorno = primeiroAcesso.waitForRequest((pedido) => pedido.url().startsWith('https://localhost/'));

  await primeiroAcesso.click('#saveTOTPBtn');

  await retorno;

  const pagina = await abrirLogin(navegador);

  await entrar(pagina, usuario);

  await pagina.waitForSelector('#otp');

  return pagina;
}

async function abrirCodigoRecusado() {
  const pagina = await abrirPedidoDoCodigo();

  await pagina.fill('#otp', CODIGO_ERRADO);

  await enviar(pagina);

  return pagina;
}

const TELAS = [
  ['entrada', abrirEntrada],
  ['entrada com erro', abrirEntradaComErro],
  ['cadastro', abrirCadastro],
  ['cadastro com erros', abrirCadastroComErros],
  ['configuração do autenticador por QR code', abrirConfiguracaoDoAutenticador],
  ['configuração do autenticador por chave', abrirConfiguracaoManual],
  ['configuração do autenticador com código errado', abrirConfiguracaoComErro],
  ['pedido do código', abrirPedidoDoCodigo],
  ['código recusado', abrirCodigoRecusado],
];

describe('telas de login e MFA', () => {
  for (const [nome, abrir] of TELAS) {
    test(`${nome}: em português, sem violações sérias no axe e com contraste suficiente`, async () => {
      const pagina = await abrir();

      assert.equal(await pagina.getAttribute('html', 'lang'), 'pt-BR');

      const { violations, incomplete } = await new AxeBuilder({ page: pagina }).analyze();

      const graves = violations.filter((violacao) => IMPACTOS_BARRADOS.includes(violacao.impact));

      assert.deepEqual(graves.map(resumir), []);

      // "Incompleto" é o que o axe não consegue medir, como texto sobre imagem de fundo.
      assert.deepEqual(incomplete.filter((item) => item.id === 'color-contrast').map(resumir), []);
    });
  }
});

describe('textos', () => {
  test('a imagem do QR code tem descrição em português', async () => {
    const pagina = await abrirConfiguracaoDoAutenticador();

    const descricao = await pagina.getAttribute('#kc-totp-secret-qr-code', 'alt');

    assert.equal(descricao, 'Código QR para configurar o aplicativo autenticador');
  });

  test('a instrução cita o nome do botão que existe na tela', async () => {
    const pagina = await abrirConfiguracaoDoAutenticador();

    const botao = await pagina.inputValue('#saveTOTPBtn');

    assert.match(await pagina.innerText('#kc-totp-settings'), new RegExp(`clique em ${botao}`));
  });
});

describe('teclado', () => {
  test('é possível enviar usuário e senha sem usar o mouse', async () => {
    const usuario = await criarUsuario();
    const pagina = await abrirLogin(navegador);

    assert.equal(await identificarFoco(pagina), 'username');

    await pagina.keyboard.type(usuario);
    await pagina.keyboard.press('Tab');
    await pagina.keyboard.type(SENHA);
    await Promise.all([pagina.waitForEvent('load'), pagina.keyboard.press('Enter')]);

    await pagina.waitForSelector('#totp');
  });

  for (const [nome, abrir] of [
    ['entrada', abrirEntrada],
    ['configuração do autenticador', abrirConfiguracaoDoAutenticador],
    ['pedido do código', abrirPedidoDoCodigo],
  ]) {
    test(`${nome}: cada parada do Tab tem contorno de foco visível`, async () => {
      const pagina = await abrir();

      const semContorno = new Set();

      for (let parada = 0; parada < 12; parada += 1) {
        await pagina.keyboard.press('Tab');

        const foco = await descreverFoco(pagina);

        if (foco && !foco.temContorno) {
          semContorno.add(foco.elemento);
        }
      }

      assert.deepEqual([...semContorno], []);
    });
  }
});

function resumir({ id, nodes }) {
  return `${id}: ${nodes.map((no) => no.target.join(' ')).join(', ')}`;
}

function identificarFoco(pagina) {
  return pagina.evaluate(() => document.activeElement.id);
}

function descreverFoco(pagina) {
  return pagina.evaluate(() => {
    const elemento = document.activeElement;

    if (!elemento || elemento === document.body) {
      return null;
    }

    const { outlineStyle, outlineWidth } = getComputedStyle(elemento);

    return {
      elemento: elemento.id || elemento.outerHTML.slice(0, 80),
      temContorno: outlineStyle !== 'none' && parseFloat(outlineWidth) >= 2,
    };
  });
}
