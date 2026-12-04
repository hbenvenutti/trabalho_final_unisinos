import request from 'supertest';

import { RepositorioDeCarteiras } from '../src/aplicacao/portas';
import { montarCenario, USUARIO_A, USUARIO_B } from './apoio';

const ROTA = '/api/carteiras';

const CORPO = {
  nome: 'Longo prazo',
  ativos: [
    { codigo: 'BBBB3', valorAtualEmCentavos: 250000, pesoAlvoEmPontosBase: 4000 },
    { codigo: 'AAAA3', valorAtualEmCentavos: 900000000000, pesoAlvoEmPontosBase: 6000 },
  ],
};

const OUTRO_CORPO = {
  nome: 'Aposentadoria',
  ativos: [{ codigo: 'CCCC11', valorAtualEmCentavos: 0, pesoAlvoEmPontosBase: 10000 }],
};

/** Mesmos cenários para o repositório em memória e para o PostgreSQL. */
export function testarCadastroDeCarteiras(criarRepositorio: () => RepositorioDeCarteiras) {
  let cenario: Awaited<ReturnType<typeof montarCenario>>;

  beforeEach(async () => {
    cenario = await montarCenario({ repositorio: criarRepositorio() });
  });

  async function como(usuario: string) {
    const cabecalho = `Bearer ${await cenario.emitirToken({ usuario })}`;
    const cliente = request(cenario.aplicacao);

    return {
      listar: () => cliente.get(ROTA).set('Authorization', cabecalho),
      criar: (corpo: object) => cliente.post(ROTA).set('Authorization', cabecalho).send(corpo),
      consultar: (id: string) => cliente.get(`${ROTA}/${id}`).set('Authorization', cabecalho),
      alterar: (id: string, corpo: object) => cliente.put(`${ROTA}/${id}`).set('Authorization', cabecalho).send(corpo),
      excluir: (id: string) => cliente.delete(`${ROTA}/${id}`).set('Authorization', cabecalho),
    };
  }

  test('cria e consulta a carteira com os ativos na ordem informada', async () => {
    const usuario = await como(USUARIO_A);
    const criada = await usuario.criar(CORPO);
    const consultada = await usuario.consultar(criada.body.id);

    expect(criada.status).toBe(201);
    expect(criada.headers.location).toBe(`${ROTA}/${criada.body.id}`);
    expect(consultada.body).toEqual({ id: criada.body.id, ...CORPO });
  });

  test('lista somente as carteiras do próprio usuário', async () => {
    const dono = `${USUARIO_A.slice(0, -4)}aaaa`;
    const usuario = await como(dono);
    await usuario.criar(CORPO);
    await (await como(USUARIO_B)).criar(OUTRO_CORPO);

    const lista = await usuario.listar();

    expect(lista.status).toBe(200);
    expect(lista.body.map((carteira: { nome: string }) => carteira.nome)).toEqual([CORPO.nome]);
  });

  test('altera o nome e substitui os ativos', async () => {
    const usuario = await como(USUARIO_A);
    const { id } = (await usuario.criar(CORPO)).body;

    const alterada = await usuario.alterar(id, OUTRO_CORPO);

    expect(alterada.status).toBe(200);
    expect((await usuario.consultar(id)).body).toEqual({ id, ...OUTRO_CORPO });
  });

  test('exclui a carteira', async () => {
    const usuario = await como(USUARIO_A);
    const { id } = (await usuario.criar(CORPO)).body;

    expect((await usuario.excluir(id)).status).toBe(204);
    expect((await usuario.consultar(id)).status).toBe(404);
    expect((await usuario.excluir(id)).status).toBe(404);
  });

  test('pesos que não somam 100% são rejeitados sem alterar a carteira', async () => {
    const usuario = await como(USUARIO_A);
    const { id } = (await usuario.criar(CORPO)).body;
    const incompleta = { ...CORPO, ativos: [CORPO.ativos[0]] };

    const criacao = await usuario.criar(incompleta);
    const alteracao = await usuario.alterar(id, incompleta);

    expect([criacao.status, alteracao.status]).toEqual([400, 400]);
    expect(alteracao.body.mensagem).toMatch(/somar 100%.*40,00%/);
    expect((await usuario.consultar(id)).body).toEqual({ id, ...CORPO });
  });

  test('outro usuário não consulta, não altera e não exclui', async () => {
    const dono = await como(USUARIO_B);
    const intruso = await como(USUARIO_A);
    const { id } = (await dono.criar(CORPO)).body;

    const situacoes = [
      (await intruso.consultar(id)).status,
      (await intruso.alterar(id, OUTRO_CORPO)).status,
      (await intruso.excluir(id)).status,
    ];

    expect(situacoes).toEqual([403, 403, 403]);
    expect((await dono.consultar(id)).body).toEqual({ id, ...CORPO });
  });

  test.each(['nao-e-uuid', '99999999-9999-4999-8999-999999999999'])('carteira "%s" retorna 404', async (id) => {
    expect((await (await como(USUARIO_A)).consultar(id)).status).toBe(404);
  });

  test.each([
    ['corpo vazio', {}, /nome/],
    ['valor como texto', { nome: 'x', ativos: [{ ...CORPO.ativos[0], valorAtualEmCentavos: '1' }] }, /valorAtualEmCentavos/],
  ])('entrada com %s retorna 400', async (_descricao, corpo, mensagem) => {
    const resposta = await (await como(USUARIO_A)).criar(corpo);

    expect(resposta.status).toBe(400);
    expect(resposta.body.mensagem).toMatch(mensagem);
  });

  test('JSON malformado retorna 400', async () => {
    const token = await cenario.emitirToken();
    const resposta = await request(cenario.aplicacao)
      .post(ROTA)
      .set('Authorization', `Bearer ${token}`)
      .set('Content-Type', 'application/json')
      .send('{"nome":');

    expect(resposta.status).toBe(400);
  });
}
