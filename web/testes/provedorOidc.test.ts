import type { User } from 'oidc-client-ts';

import { Endereco, GerenciadorOidc, ProvedorOidc } from '../src/autenticacao/provedorOidc';

function criarUsuario(expired = false, perfil: object = { name: 'Investidor Demonstração' }): User {
  return { expired, profile: { sub: 'id-do-usuario', ...perfil } } as unknown as User;
}

function criarGerenciador() {
  let aoExpirar: () => void = () => undefined;

  const gerenciador = {
    getUser: jest.fn(async (): Promise<User | null> => null),
    signinRedirect: jest.fn(async () => undefined),
    signinRedirectCallback: jest.fn(async () => criarUsuario()),
    signinSilent: jest.fn(async (): Promise<User | null> => criarUsuario()),
    signoutRedirect: jest.fn(async () => undefined),
    removeUser: jest.fn(async () => undefined),
    events: {
      addAccessTokenExpired: jest.fn((acao: () => void) => {
        aoExpirar = acao;

        return () => undefined;
      }),
    },
  };

  return { gerenciador, expirar: () => aoExpirar() };
}

function criarEndereco(consulta = ''): Endereco & { limpar: jest.Mock } {
  return { consulta, limpar: jest.fn() };
}

function montar(consulta = '') {
  const { gerenciador, expirar } = criarGerenciador();
  const endereco = criarEndereco(consulta);
  const provedor = new ProvedorOidc(gerenciador as unknown as GerenciadorOidc, endereco);

  return { gerenciador, endereco, provedor, expirar };
}

describe('provedor OIDC', () => {
  test('sem usuário guardado, não há sessão', async () => {
    await expect(montar().provedor.recuperarSessao()).resolves.toBeNull();
  });

  test('conclui o retorno do login e retira o código do endereço', async () => {
    const { provedor, gerenciador, endereco } = montar('?state=abc&code=xyz');

    await expect(provedor.recuperarSessao()).resolves.toEqual({ nomeDoUsuario: 'Investidor Demonstração' });

    expect(gerenciador.signinRedirectCallback).toHaveBeenCalledTimes(1);
    expect(endereco.limpar).toHaveBeenCalledTimes(1);
  });

  test('retorno com erro também limpa o endereço e propaga a falha', async () => {
    const { provedor, gerenciador, endereco } = montar('?state=abc&error=access_denied');
    gerenciador.signinRedirectCallback.mockRejectedValue(new Error('access_denied'));

    await expect(provedor.recuperarSessao()).rejects.toThrow('access_denied');

    expect(endereco.limpar).toHaveBeenCalledTimes(1);
  });

  test('um "code" sem "state" não é tratado como retorno do login', async () => {
    const { provedor, gerenciador } = montar('?code=xyz');

    await provedor.recuperarSessao();

    expect(gerenciador.signinRedirectCallback).not.toHaveBeenCalled();
  });

  test('usuário com access token válido não é renovado', async () => {
    const { provedor, gerenciador } = montar();
    gerenciador.getUser.mockResolvedValue(criarUsuario(false, { preferred_username: 'investidor' }));

    await expect(provedor.recuperarSessao()).resolves.toEqual({ nomeDoUsuario: 'investidor' });

    expect(gerenciador.signinSilent).not.toHaveBeenCalled();
  });

  test('access token expirado é renovado com o refresh token', async () => {
    const { provedor, gerenciador } = montar();
    gerenciador.getUser.mockResolvedValue(criarUsuario(true));

    await expect(provedor.recuperarSessao()).resolves.toEqual({ nomeDoUsuario: 'Investidor Demonstração' });

    expect(gerenciador.signinSilent).toHaveBeenCalledTimes(1);
  });

  test('se a renovação for recusada, descarta o usuário guardado', async () => {
    const { provedor, gerenciador } = montar();
    gerenciador.getUser.mockResolvedValue(criarUsuario(true));
    gerenciador.signinSilent.mockRejectedValue(new Error('invalid_grant'));

    await expect(provedor.recuperarSessao()).resolves.toBeNull();

    expect(gerenciador.removeUser).toHaveBeenCalledTimes(1);
  });

  test.each([
    ['sem usuário', null, null],
    ['com o access token expirado', { expired: true, access_token: 'antigo' }, null],
    ['com o access token válido', { expired: false, access_token: 'vigente' }, 'vigente'],
  ])('o token para a API, %s', async (_cenario, usuario, esperado) => {
    const { provedor, gerenciador } = montar();
    gerenciador.getUser.mockResolvedValue(usuario as unknown as User | null);

    await expect(provedor.obterToken()).resolves.toBe(esperado);
  });

  test('entrar e sair redirecionam para o Keycloak', async () => {
    const { provedor, gerenciador } = montar();

    await provedor.entrar();
    await provedor.sair();

    expect(gerenciador.signinRedirect).toHaveBeenCalledTimes(1);
    expect(gerenciador.signoutRedirect).toHaveBeenCalledTimes(1);
  });

  test('quando o access token expira sem renovação, descarta o usuário e avisa', () => {
    const { provedor, gerenciador, expirar } = montar();
    const aviso = jest.fn();
    provedor.aoEncerrarSessao(aviso);

    expirar();

    expect(gerenciador.removeUser).toHaveBeenCalledTimes(1);
    expect(aviso).toHaveBeenCalledTimes(1);
  });
});
