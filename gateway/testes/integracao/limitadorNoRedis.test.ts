import { randomUUID } from 'node:crypto';

import { createClient } from 'redis';

import { LimitadorNoRedis } from '../../src/infra/limitadorNoRedis';

const redis = createClient({ url: process.env.REDIS_ENDERECO });

beforeAll(async () => {
  await redis.connect();
});

afterAll(async () => {
  await redis.close();
});

test('recusa a partir da requisição que passa do máximo e informa a espera', async () => {
  const limitador = new LimitadorNoRedis(redis, { maximo: 2, janelaEmSegundos: 30 });
  const usuario = randomUUID();

  const situacoes = [];

  for (let chamada = 0; chamada < 3; chamada += 1) {
    situacoes.push(await limitador.registrar(usuario));
  }

  expect(situacoes.map((situacao) => situacao.permitida)).toEqual([true, true, false]);
  expect(situacoes[2].segundosParaLiberar).toBeGreaterThan(0);
  expect(situacoes[2].segundosParaLiberar).toBeLessThanOrEqual(30);
});

test('libera de novo quando a janela termina', async () => {
  const limitador = new LimitadorNoRedis(redis, { maximo: 1, janelaEmSegundos: 1 });
  const usuario = randomUUID();
  await limitador.registrar(usuario);

  expect((await limitador.registrar(usuario)).permitida).toBe(false);

  await esperarAte(async () => (await redis.exists(`limite:${usuario}`)) === 0);

  expect((await limitador.registrar(usuario)).permitida).toBe(true);
});

async function esperarAte(condicao: () => Promise<boolean>): Promise<void> {
  const prazo = Date.now() + 4000;

  while (!(await condicao())) {
    if (Date.now() > prazo) {
      throw new Error('A janela não terminou no prazo.');
    }

    await new Promise((resolver) => setTimeout(resolver, 100));
  }
}
