import { IdentidadeIndisponivel } from '../src/dominio/erros';
import { Chamar, ContasNoKeycloak } from '../src/infra/contasNoKeycloak';

const CONFIGURACAO = { endereco: 'http://keycloak:8080', realm: 'tcc', cliente: 'gateway', segredo: 'segredo-de-teste' };

const TOKEN = { access_token: 'token-de-servico' };

function resposta(status: number, corpo: unknown = null) {
  return { ok: status < 300, status, json: async () => corpo } as Response;
}

function montar(...respostas: Response[]) {
  const chamar = jest.fn<ReturnType<Chamar>, Parameters<Chamar>>();

  respostas.forEach((cada) => chamar.mockResolvedValueOnce(cada));

  return { chamar, contas: new ContasNoKeycloak(CONFIGURACAO, chamar) };
}

test('pede um token de serviço e apaga o usuário', async () => {
  const { chamar, contas } = montar(resposta(200, TOKEN), resposta(204));

  await contas.remover('id do usuário');

  const [[enderecoDoToken, pedidoDoToken], [enderecoDoUsuario, pedidoDeRemocao]] = chamar.mock.calls;

  expect(enderecoDoToken).toBe('http://keycloak:8080/realms/tcc/protocol/openid-connect/token');
  expect(String(pedidoDoToken.body)).toBe(
    'grant_type=client_credentials&client_id=gateway&client_secret=segredo-de-teste',
  );
  expect(enderecoDoUsuario).toBe('http://keycloak:8080/admin/realms/tcc/users/id%20do%20usu%C3%A1rio');
  expect(pedidoDeRemocao).toMatchObject({ method: 'DELETE', headers: { Authorization: 'Bearer token-de-servico' } });
});

test('usuário que já não existe conta como removido', async () => {
  const { contas } = montar(resposta(200, TOKEN), resposta(404));

  await expect(contas.remover('id')).resolves.toBeUndefined();
});

test.each([
  ['o token de serviço é negado', [resposta(401)]],
  ['a resposta do token vem sem o token', [resposta(200, {})]],
  ['a remoção é proibida', [resposta(200, TOKEN), resposta(403)]],
  ['a remoção dá erro no servidor', [resposta(200, TOKEN), resposta(500)]],
])('se %s, avisa que o provedor está indisponível', async (_cenario, respostas) => {
  const { contas } = montar(...respostas);

  await expect(contas.remover('id')).rejects.toThrow(IdentidadeIndisponivel);
});

test('sem conexão, avisa que o provedor está indisponível', async () => {
  const { chamar, contas } = montar();
  chamar.mockRejectedValue(new TypeError('fetch failed'));

  await expect(contas.remover('id')).rejects.toThrow(IdentidadeIndisponivel);
});
