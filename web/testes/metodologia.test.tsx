import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';

import { abrirAplicacao, CARTEIRA, ProvedorFalso, ServicoFalso, SESSAO } from './apoio';

const TITULO = 'Metodologia e riscos';

async function abrirSemSessao() {
  const tela = abrirAplicacao(new ProvedorFalso());

  await screen.findByRole('button', { name: 'Entrar' });

  return tela;
}

async function abrirComSessao() {
  const tela = abrirAplicacao(new ProvedorFalso(SESSAO), new ServicoFalso([CARTEIRA]));

  await screen.findByRole('table');

  return tela;
}

function menu(nome: string) {
  return screen.getByRole('button', { name: nome });
}

function titulo() {
  return screen.getByRole('heading', { level: 1 });
}

describe.each([
  ['sem sessão', abrirSemSessao],
  ['com sessão', abrirComSessao],
])('página de metodologia %s', (_descricao, abrir) => {
  async function abrirMetodologia() {
    await abrir();

    await userEvent.click(menu(TITULO));
  }

  test('abre com o foco no título e é marcada como página atual', async () => {
    await abrirMetodologia();

    expect(titulo()).toHaveTextContent(TITULO);
    expect(titulo()).toHaveFocus();
    expect(menu(TITULO)).toHaveAttribute('aria-current', 'page');
    expect(menu('Início')).not.toHaveAttribute('aria-current');
  });

  test('não tem violações no axe e tem um único título principal', async () => {
    await abrirMetodologia();

    expect(await axe(document.body)).toHaveNoViolations();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  test('mostra o aviso de risco', async () => {
    await abrirMetodologia();

    expect(screen.getByRole('region', { name: 'Aviso de risco' })).toBeVisible();
  });

  test('descreve o objetivo, as restrições, a regra com a fonte e como simular', async () => {
    await abrirMetodologia();

    const conteudo = screen.getByRole('main');

    expect(conteudo).toHaveTextContent('sem vender ativos');
    expect(conteudo).toHaveTextContent('A soma dos valores recomendados é igual ao aporte informado.');
    expect(conteudo).toHaveTextContent('Nenhum valor recomendado é negativo.');
    expect(conteudo).toHaveTextContent('peso atual menos o peso alvo');
    expect(conteudo).toHaveTextContent('vai primeiro para o ativo ao qual falta o maior valor');
    expect(conteudo).toHaveTextContent('soma dos quadrados dos desvios');
    expect(conteudo).toHaveTextContent('o desvio de um ativo sozinho pode aumentar');
    expect(conteudo).toHaveTextContent('BARTROFF, J. Rebalance your portfolio without selling.');
    expect(conteudo).toHaveTextContent('Para simular, use o botão “Simular aporte” de uma carteira');
  });
});

describe('aviso de risco', () => {
  test('aparece na tela das carteiras, de onde a simulação vai partir', async () => {
    await abrirComSessao();

    const aviso = screen.getByRole('region', { name: 'Aviso de risco' });

    expect(aviso).toHaveTextContent('renda variável');
    expect(aviso).toHaveTextContent('não é um serviço de consultoria automatizada');
  });
});

describe('navegação', () => {
  test('Início volta para a tela de entrada', async () => {
    await abrirSemSessao();

    await userEvent.click(menu(TITULO));
    await userEvent.click(menu('Início'));

    expect(titulo()).toHaveTextContent('Rebalanceie sua carteira com novos aportes');
    expect(menu('Início')).toHaveAttribute('aria-current', 'page');
  });

  test('consultar a metodologia não apaga o que está sendo digitado na carteira', async () => {
    await abrirComSessao();

    await userEvent.click(screen.getByRole('button', { name: 'Nova carteira' }));
    await userEvent.type(screen.getByLabelText('Nome da carteira'), 'Reserva');
    await userEvent.click(menu(TITULO));
    await userEvent.click(menu('Início'));

    expect(screen.getByLabelText('Nome da carteira')).toHaveValue('Reserva');
  });

  test('voltar para o início não busca as carteiras de novo', async () => {
    const servico = new ServicoFalso([CARTEIRA]);
    abrirAplicacao(new ProvedorFalso(SESSAO), servico);
    await screen.findByRole('table');

    await userEvent.click(menu(TITULO));
    await userEvent.click(menu('Início'));

    expect(servico.listar).toHaveBeenCalledTimes(1);
  });
});
