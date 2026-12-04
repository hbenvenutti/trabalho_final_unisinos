import { ClienteDaApi } from '../src/api/clienteDaApi';
import { ServicoDeCarteirasHttp } from '../src/carteiras/servicoDeCarteirasHttp';
import { CARTEIRA } from './apoio';

const DADOS = { nome: CARTEIRA.nome, ativos: CARTEIRA.ativos };

function resposta(status: number, corpo: unknown) {
  return { ok: status < 400, status, json: async () => corpo } as Response;
}

function montar(retorno: Response, token: string | null = 'token-de-teste') {
  const buscar = jest.fn<Promise<Response>, [string, RequestInit]>(async () => retorno);

  return { buscar, servico: new ServicoDeCarteirasHttp(new ClienteDaApi(buscar, { obterToken: async () => token })) };
}

describe('serviço de carteiras', () => {
  test('lista com o token no cabeçalho', async () => {
    const { buscar, servico } = montar(resposta(200, [CARTEIRA]));

    await expect(servico.listar()).resolves.toEqual([CARTEIRA]);

    expect(buscar).toHaveBeenCalledWith('/api/carteiras', {
      method: 'GET',
      headers: { Authorization: 'Bearer token-de-teste' },
    });
  });

  test.each([
    ['cria com POST', (servico: ServicoDeCarteirasHttp) => servico.criar(DADOS), '/api/carteiras', 'POST'],
    [
      'altera com PUT',
      (servico: ServicoDeCarteirasHttp) => servico.alterar('c 1', DADOS),
      '/api/carteiras/c%201',
      'PUT',
    ],
  ])('%s enviando os dados em JSON', async (_cenario, gravar, rota, metodo) => {
    const { buscar, servico } = montar(resposta(200, CARTEIRA));

    await expect(gravar(servico)).resolves.toEqual(CARTEIRA);

    expect(buscar).toHaveBeenCalledWith(rota, {
      method: metodo,
      headers: { Authorization: 'Bearer token-de-teste', 'Content-Type': 'application/json' },
      body: JSON.stringify(DADOS),
    });
  });

  test.each([
    [400, { mensagem: 'Há código de ativo repetido na carteira.' }, 'Há código de ativo repetido na carteira.'],
    [429, { mensagem: 'Limite de requisições excedido.' }, 'Limite de requisições excedido.'],
    [401, { mensagem: 'Token inválido.' }, 'Sua sessão não é mais válida. Saia e entre novamente.'],
    [500, { mensagem: 'Erro interno.' }, 'O serviço não respondeu como esperado. Tente de novo em instantes.'],
    [502, null, 'O serviço não respondeu como esperado. Tente de novo em instantes.'],
  ])('a resposta %i vira uma mensagem para o usuário', async (status, corpo, mensagem) => {
    const { servico } = montar(resposta(status, corpo));

    await expect(servico.listar()).rejects.toThrow(mensagem);
  });

  test('sem conexão, pede para conferir a rede', async () => {
    const { buscar, servico } = montar(resposta(200, []));
    buscar.mockRejectedValue(new TypeError('Failed to fetch'));

    await expect(servico.listar()).rejects.toThrow('Não foi possível falar com o serviço. Confira a conexão.');
  });

  test('sem token, não chama a API', async () => {
    const { buscar, servico } = montar(resposta(200, []), null);

    await expect(servico.listar()).rejects.toThrow('Sua sessão não é mais válida.');
    expect(buscar).not.toHaveBeenCalled();
  });
});
