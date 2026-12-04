import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { abrirAplicacao, ProvedorFalso, SESSAO } from './apoio';

describe('sessão', () => {
  test('avisa que está verificando a sessão antes de mostrar a entrada', () => {
    const provedor = new ProvedorFalso();
    provedor.recuperarSessao.mockReturnValue(new Promise(() => undefined));

    abrirAplicacao(provedor);

    expect(screen.getByRole('status')).toHaveTextContent('Verificando sua sessão');
    expect(screen.queryByRole('button', { name: 'Entrar' })).not.toBeInTheDocument();
  });

  test('sem sessão, o botão Entrar leva ao provedor de identidade', async () => {
    const provedor = new ProvedorFalso();
    abrirAplicacao(provedor);

    await userEvent.click(await screen.findByRole('button', { name: 'Entrar' }));

    expect(provedor.entrar).toHaveBeenCalledTimes(1);
  });

  test('com sessão, mostra o nome do usuário e permite sair', async () => {
    const provedor = new ProvedorFalso(SESSAO);
    abrirAplicacao(provedor);

    expect(await screen.findByText(SESSAO.nomeDoUsuario)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Sair' }));

    expect(provedor.sair).toHaveBeenCalledTimes(1);
  });

  test('quando a sessão expira, volta à entrada e explica o motivo', async () => {
    const provedor = new ProvedorFalso(SESSAO);
    abrirAplicacao(provedor);
    await screen.findByRole('button', { name: 'Sair' });

    act(() => provedor.encerrarSessao());

    expect(screen.getByRole('status')).toHaveTextContent('Sua sessão terminou. Entre novamente.');
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeInTheDocument();
    expect(screen.queryByText(SESSAO.nomeDoUsuario)).not.toBeInTheDocument();
  });

  test.each([
    ['recuperar a sessão', 'recuperarSessao' as const, undefined],
    ['ir para a tela de login', 'entrar' as const, 'Entrar'],
  ])('falha ao %s mostra um alerta e mantém o botão Entrar', async (_descricao, operacao, botao) => {
    const provedor = new ProvedorFalso();
    provedor[operacao].mockRejectedValue(new Error('Keycloak fora do ar'));
    abrirAplicacao(provedor);

    if (botao) {
      await userEvent.click(await screen.findByRole('button', { name: botao }));
    }

    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível');
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeInTheDocument();
  });

  test('falha ao sair mantém a sessão e mostra um alerta', async () => {
    const provedor = new ProvedorFalso(SESSAO);
    provedor.sair.mockRejectedValue(new Error('Keycloak fora do ar'));
    abrirAplicacao(provedor);

    await userEvent.click(await screen.findByRole('button', { name: 'Sair' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível sair');
    expect(screen.getByRole('button', { name: 'Sair' })).toBeInTheDocument();
  });
});
