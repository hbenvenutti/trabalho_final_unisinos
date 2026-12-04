import request from 'supertest';

import { CARTEIRA_DE_B, montarCenario, USUARIO_A, USUARIO_B } from './apoio';

let cenario: Awaited<ReturnType<typeof montarCenario>>;

beforeAll(async () => {
  cenario = await montarCenario();
});

async function consultar(usuario: string, carteiraId: string) {
  const token = await cenario.emitirToken({ usuario });

  return request(cenario.aplicacao).get(`/api/carteiras/${carteiraId}`).set('Authorization', `Bearer ${token}`);
}

test('o dono consulta a própria carteira', async () => {
  const resposta = await consultar(USUARIO_B, CARTEIRA_DE_B.id);

  expect(resposta.status).toBe(200);
  const { usuarioId: _dono, ...publica } = CARTEIRA_DE_B;

  expect(resposta.body).toEqual(publica);
});

test('o usuário A não acessa a carteira do usuário B', async () => {
  const resposta = await consultar(USUARIO_A, CARTEIRA_DE_B.id);

  expect(resposta.status).toBe(403);
  expect(JSON.stringify(resposta.body)).not.toContain(CARTEIRA_DE_B.nome);
});

test('carteira inexistente retorna 404', async () => {
  expect((await consultar(USUARIO_A, 'nao-existe')).status).toBe(404);
});

test('consulta sem token retorna 401', async () => {
  expect((await request(cenario.aplicacao).get(`/api/carteiras/${CARTEIRA_DE_B.id}`)).status).toBe(401);
});
