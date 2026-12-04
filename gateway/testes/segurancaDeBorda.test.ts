import request from 'supertest';

import { LimitadorEmMemoria } from '../src/infra/limitadorEmMemoria';
import { CARTEIRA_DE_B, montarCenario, ORIGEM_PERMITIDA, USUARIO_A, USUARIO_B } from './apoio';

const ROTA = '/api/eu';

type Cenario = Awaited<ReturnType<typeof montarCenario>>;

async function comUsuario(cenario: Cenario, usuario: string) {
  const cabecalho = `Bearer ${await cenario.emitirToken({ usuario })}`;

  return () => request(cenario.aplicacao).get(ROTA).set('Authorization', cabecalho);
}

describe('limite de requisições', () => {
  test('exceder o limite retorna 429 com o tempo de espera, sem afetar outro usuário', async () => {
    const cenario = await montarCenario({ limitador: new LimitadorEmMemoria(2) });
    const chamarA = await comUsuario(cenario, USUARIO_A);
    const chamarB = await comUsuario(cenario, USUARIO_B);

    const situacoes = [(await chamarA()).status, (await chamarA()).status];
    const excedida = await chamarA();

    expect(situacoes).toEqual([200, 200]);
    expect(excedida.status).toBe(429);
    expect(Number(excedida.headers['retry-after'])).toBeGreaterThan(0);
    expect(excedida.body.mensagem).toMatch(/Limite de requisições/);
    expect((await chamarB()).status).toBe(200);
  });

  test('limitador indisponível retorna 503 e não libera a requisição', async () => {
    const limitador = {
      registrar: async () => {
        throw new Error('redis fora do ar');
      },
    };
    const chamar = await comUsuario(await montarCenario({ limitador }), USUARIO_A);

    expect((await chamar()).status).toBe(503);
  });
});

describe('cabeçalhos de segurança', () => {
  test.each(['/saude', ROTA])('o helmet protege a resposta de %s', async (rota) => {
    const { headers } = await request((await montarCenario()).aplicacao).get(rota);

    expect(headers['content-security-policy']).toContain("default-src 'self'");
    expect(headers['strict-transport-security']).toContain('max-age=');
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(headers['x-powered-by']).toBeUndefined();
  });

  test('respostas da API não são guardadas em cache', async () => {
    const chamar = await comUsuario(await montarCenario(), USUARIO_A);

    expect((await chamar()).headers['cache-control']).toBe('no-store');
  });
});

describe('CORS', () => {
  function preflight(cenario: Cenario, origem: string) {
    return request(cenario.aplicacao).options(ROTA).set('Origin', origem).set('Access-Control-Request-Method', 'GET');
  }

  test('a origem da interface web é aceita antes da autenticação', async () => {
    const resposta = await preflight(await montarCenario(), ORIGEM_PERMITIDA);

    expect(resposta.status).toBe(204);
    expect(resposta.headers['access-control-allow-origin']).toBe(ORIGEM_PERMITIDA);
  });

  test.each(['https://malicioso.exemplo', 'http://localhost', 'null'])('a origem %s é bloqueada', async (origem) => {
    const cenario = await montarCenario();

    const previa = await preflight(cenario, origem);
    const simples = await request(cenario.aplicacao).get('/saude').set('Origin', origem);

    expect(previa.headers['access-control-allow-origin']).toBeUndefined();
    expect(simples.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('entrada inválida', () => {
  async function enviar(corpo: string, tipo = 'application/json') {
    const cenario = await montarCenario();
    const token = await cenario.emitirToken();

    return request(cenario.aplicacao)
      .post('/api/carteiras')
      .set('Authorization', `Bearer ${token}`)
      .set('Content-Type', tipo)
      .send(corpo);
  }

  test('corpo grande demais retorna 413', async () => {
    const resposta = await enviar(JSON.stringify({ nome: 'a'.repeat(200_000), ativos: [] }));

    expect(resposta.status).toBe(413);
    expect(resposta.body.mensagem).toMatch(/grande demais/);
  });

  test('conjunto de caracteres não suportado retorna 415, não 500', async () => {
    expect((await enviar('{}', 'application/json; charset=klingon')).status).toBe(415);
  });

  test.each([
    ['no nome', 'a\u0000b', 'AAAA3'],
    ['no código', 'ok', 'A\u0000'],
  ])('caractere de controle %s retorna 400', async (_descricao, nome, codigo) => {
    const ativos = [{ codigo, valorAtualEmCentavos: 1, pesoAlvoEmPontosBase: 10000 }];

    const resposta = await enviar(JSON.stringify({ nome, ativos }));

    expect(resposta.status).toBe(400);
    expect(resposta.body.mensagem).toMatch(/caracteres/);
  });

  test('o texto enviado é gravado como dado, sem ser interpretado', async () => {
    const nome = "x'); DROP TABLE carteira; --";

    const resposta = await enviar(JSON.stringify({ nome, ativos: CARTEIRA_DE_B.ativos }));

    expect(resposta.status).toBe(201);
    expect(resposta.body.nome).toBe(nome);
  });
});
