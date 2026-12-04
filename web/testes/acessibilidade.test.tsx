import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';

import { abrirAplicacao, CARTEIRA, ProvedorFalso, ServicoFalso, SESSAO } from './apoio';

function semSessao() {
  return new ProvedorFalso();
}

function comSessao() {
  return new ProvedorFalso(SESSAO);
}

function comFalha() {
  const provedor = new ProvedorFalso();

  provedor.recuperarSessao.mockRejectedValue(new Error('falha'));

  return provedor;
}

describe.each([
  ['de entrada', semSessao, 'Entrar'],
  ['com sessão', comSessao, 'Sair'],
  ['com falha', comFalha, 'Entrar'],
])('acessibilidade da tela %s', (_descricao, criarProvedor, botao) => {
  async function abrir() {
    const tela = abrirAplicacao(criarProvedor());

    await screen.findByRole('button', { name: botao });

    return tela;
  }

  test('não tem violações no axe', async () => {
    await abrir();

    expect(await axe(document.body)).toHaveNoViolations();
  });

  test('tem uma região de cada: cabeçalho, conteúdo principal e rodapé', async () => {
    await abrir();

    expect(screen.getAllByRole('banner')).toHaveLength(1);
    expect(screen.getAllByRole('main')).toHaveLength(1);
    expect(screen.getAllByRole('contentinfo')).toHaveLength(1);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  test('o primeiro Tab leva ao link que pula para o conteúdo', async () => {
    await abrir();

    await userEvent.tab();
    const link = screen.getByRole('link', { name: 'Pular para o conteúdo' });

    expect(link).toHaveFocus();
    expect(link).toHaveAttribute('href', `#${screen.getByRole('main').id}`);
    expect(screen.getByRole('main')).toHaveAttribute('tabindex', '-1');
  });
});

describe('acessibilidade das telas de carteira', () => {
  async function abrirLista() {
    abrirAplicacao(comSessao(), new ServicoFalso([CARTEIRA]));

    await screen.findByRole('table');
  }

  async function abrirFormulario() {
    await abrirLista();

    await userEvent.click(screen.getByRole('button', { name: 'Editar Aposentadoria' }));
  }

  async function abrirFormularioComErros() {
    await abrirLista();

    await userEvent.click(screen.getByRole('button', { name: 'Nova carteira' }));
    await userEvent.click(screen.getByRole('button', { name: 'Salvar carteira' }));
  }

  test.each([
    ['a lista', abrirLista],
    ['o formulário', abrirFormulario],
    ['o formulário com erros', abrirFormularioComErros],
  ])('%s não tem violações no axe e tem um único título principal', async (_descricao, abrir) => {
    await abrir();

    expect(await axe(document.body)).toHaveNoViolations();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });
});

describe('documento', () => {
  const pagina = new DOMParser().parseFromString(readFileSync(join(__dirname, '..', 'index.html'), 'utf-8'), 'text/html');

  test('declara o idioma e tem título', () => {
    expect(pagina.documentElement.lang).toBe('pt-BR');
    expect(pagina.title).toBe('Rebalanceamento Buy and Hold');
  });

  test('não impede o zoom', () => {
    const viewport = pagina.querySelector('meta[name="viewport"]')?.getAttribute('content');

    expect(viewport).toBe('width=device-width, initial-scale=1');
  });
});
