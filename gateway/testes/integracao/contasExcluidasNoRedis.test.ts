import { randomUUID } from 'node:crypto';

import { createClient } from 'redis';

import { ContasExcluidasNoRedis } from '../../src/infra/contasExcluidasNoRedis';

const redis = createClient({ url: process.env.REDIS_ENDERECO });

beforeAll(async () => {
  await redis.connect();
});

afterAll(async () => {
  await redis.close();
});

test('lembra a conta anotada, pelo prazo informado, até ser esquecida', async () => {
  const contas = new ContasExcluidasNoRedis(redis, 960);
  const usuario = randomUUID();

  await expect(contas.foiExcluida(usuario)).resolves.toBe(false);

  await contas.anotar(usuario);

  await expect(contas.foiExcluida(usuario)).resolves.toBe(true);
  expect(await redis.ttl(`conta-excluida:${usuario}`)).toBeGreaterThan(900);
  expect(await redis.ttl(`conta-excluida:${usuario}`)).toBeLessThanOrEqual(960);

  await contas.esquecer(usuario);

  await expect(contas.foiExcluida(usuario)).resolves.toBe(false);
});
