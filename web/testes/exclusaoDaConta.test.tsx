import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';

import { ClienteDaApi } from '../src/api/clienteDaApi';
import { ServicoDoTitularHttp } from '../src/titular/servicoDoTitularHttp';
import { abrirAplicacao, CARTEIRA, ProvedorFalso, ServicoFalso, SESSAO, TitularFalso } from './apoio';

const PEDIR = 'Excluir minha conta';
const CONFIRMAR = 'Sim, excluir definitivamente';

async function abrirMeusDados(titular = new TitularFalso()) {
  const provedor = new ProvedorFalso(SESSAO);

  abrirAplicacao(provedor, new ServicoFalso([CARTEIRA]), titular);

  await screen.findByRole('table');

  await clicar('Meus dados');

  return { provedor, titular };
}

function clicar(nome: string) {
  return userEvent.click(screen.getByRole('button', { name: nome }));
}

describe('exclusão da conta', () => {
  test('o primeiro botão só pede a confirmação, com o foco no título dela', async () => {
    const { titular } = await abrirMeusDados();

    await clicar(PEDIR);

    expect(screen.getByRole('heading', { name: 'Confirmar a exclusão' })).toHaveFocus();
    expect(screen.getByRole('main')).toHaveTextContent('Não é possível desfazer');
    expect(titular.excluirConta).not.toHaveBeenCalled();
    expect(await axe(document.body)).toHaveNoViolations();
  });

  test('cancelar fecha a confirmação e devolve o foco ao botão', async () => {
    const { titular } = await abrirMeusDados();
    await clicar(PEDIR);

    await clicar('Cancelar');

    expect(screen.queryByRole('button', { name: CONFIRMAR })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: PEDIR })).toHaveFocus();
    expect(titular.excluirConta).not.toHaveBeenCalled();
  });

  test('confirmar exclui, descarta a sessão e volta ao início com um aviso', async () => {
    const { provedor, titular } = await abrirMeusDados();
    await clicar(PEDIR);

    await clicar(CONFIRMAR);

    expect(titular.excluirConta).toHaveBeenCalledTimes(1);
    expect(provedor.descartarSessao).toHaveBeenCalled();
    expect(provedor.sair).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent('Sua conta e seus dados foram excluídos.');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Rebalanceie sua carteira');
    expect(screen.queryByRole('button', { name: 'Meus dados' })).not.toBeInTheDocument();
  });

  test('enquanto exclui, avisa e ignora novo clique e o cancelar', async () => {
    const titular = new TitularFalso();
    titular.excluirConta.mockReturnValue(new Promise(() => undefined));
    await abrirMeusDados(titular);
    await clicar(PEDIR);

    await clicar(CONFIRMAR);
    await clicar(CONFIRMAR);
    await clicar('Cancelar');

    expect(screen.getByRole('status')).toHaveTextContent('Excluindo sua conta…');
    expect(screen.getByRole('button', { name: CONFIRMAR })).toHaveAttribute('aria-disabled', 'true');
    expect(titular.excluirConta).toHaveBeenCalledTimes(1);
  });

  test('se falhar, mostra o motivo e mantém a sessão', async () => {
    const titular = new TitularFalso();
    titular.excluirConta.mockRejectedValue(new Error('O serviço não respondeu como esperado.'));
    const { provedor } = await abrirMeusDados(titular);
    await clicar(PEDIR);

    await clicar(CONFIRMAR);

    expect(screen.getByRole('alert')).toHaveTextContent('O serviço não respondeu como esperado.');
    expect(provedor.descartarSessao).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Sair' })).toBeVisible();
  });
});

describe('serviço do titular na exclusão', () => {
  function montar(status: number, corpo?: unknown) {
    const buscar = jest.fn(
      async () =>
        ({
          ok: status < 400,
          status,
          json: async () => {
            if (corpo === undefined) {
              throw new SyntaxError('sem corpo');
            }

            return corpo;
          },
        }) as unknown as Response,
    );

    return { buscar, servico: new ServicoDoTitularHttp(new ClienteDaApi(buscar, { obterToken: async () => 'token' })) };
  }

  test('envia DELETE com o token e aceita a resposta sem corpo', async () => {
    const { buscar, servico } = montar(204);

    await expect(servico.excluirConta()).resolves.toBeUndefined();

    expect(buscar).toHaveBeenCalledWith('/api/eu', { method: 'DELETE', headers: { Authorization: 'Bearer token' } });
  });

  test('resposta de erro vira mensagem para o usuário', async () => {
    const { servico } = montar(503, { mensagem: 'Keycloak fora do ar.' });

    await expect(servico.excluirConta()).rejects.toThrow('O serviço não respondeu como esperado.');
  });
});
