import { generateKeyPair, UnsecuredJWT } from 'jose';
import request from 'supertest';

import { criarAplicacao } from '../src/http/aplicacao';
import { LimitadorEmMemoria } from '../src/infra/limitadorEmMemoria';
import { RepositorioDeCarteirasEmMemoria } from '../src/infra/repositorioDeCarteirasEmMemoria';
import { ValidadorDeTokenJwt } from '../src/infra/validadorDeTokenJwt';
import { AUDIENCIA, EMISSOR, montarCenario, OpcoesDoToken, USUARIO_A } from './apoio';
import { ContasExcluidasEmMemoria } from '../src/infra/contasExcluidasEmMemoria';
import { ContasFalsas, MotorFalso } from './apoio';

const ROTA = '/api/eu';

let cenario: Awaited<ReturnType<typeof montarCenario>>;

beforeAll(async () => {
  cenario = await montarCenario();
});

function chamar(token: string) {
  return request(cenario.aplicacao).get(ROTA).set('Authorization', `Bearer ${token}`);
}

test('token válido identifica o usuário', async () => {
  const resposta = await chamar(await cenario.emitirToken());

  expect(resposta.status).toBe(200);
  expect(resposta.body).toEqual({ id: USUARIO_A });
});

test('requisição sem token retorna 401', async () => {
  const resposta = await request(cenario.aplicacao).get(ROTA);

  expect(resposta.status).toBe(401);
  expect(resposta.headers['www-authenticate']).toBe('Bearer');
});

test.each(['', 'Basic abc', 'Bearer', 'Bearer a b'])('cabeçalho "%s" retorna 401', async (cabecalho) => {
  const resposta = await request(cenario.aplicacao).get(ROTA).set('Authorization', cabecalho);

  expect(resposta.status).toBe(401);
});

const tokensRecusados: [string, OpcoesDoToken][] = [
  ['expirado', { validade: '-1m' }],
  ['de outro emissor', { emissor: 'https://outro.exemplo/realms/tcc' }],
  ['com outra audiência', { audiencia: 'outro-servico' }],
  ['sem usuário', { usuario: null }],
  ['sem expiração', { validade: null }],
];

test.each(tokensRecusados)('token %s retorna 401', async (_descricao, opcoes) => {
  const resposta = await chamar(await cenario.emitirToken(opcoes));

  expect(resposta.status).toBe(401);
});

test('token assinado por outra chave retorna 401', async () => {
  const intruso = await generateKeyPair('RS256');
  const resposta = await chamar(await cenario.emitirToken({ chave: intruso.privateKey }));

  expect(resposta.status).toBe(401);
});

test('token sem assinatura retorna 401', async () => {
  const token = new UnsecuredJWT({})
    .setIssuer(EMISSOR)
    .setAudience(AUDIENCIA)
    .setSubject(USUARIO_A)
    .setExpirationTime('5m')
    .encode();

  expect((await chamar(token)).status).toBe(401);
});

test('chaves do Keycloak indisponíveis retornam 503', async () => {
  const semChaves = async () => {
    throw new TypeError('fetch failed');
  };
  const aplicacao = criarAplicacao({
    validadorDeToken: new ValidadorDeTokenJwt(semChaves, EMISSOR, AUDIENCIA),
    repositorioDeCarteiras: new RepositorioDeCarteirasEmMemoria(),
    repositorioDeSimulacoes: new RepositorioDeCarteirasEmMemoria(),
    motorDeCalculo: new MotorFalso(),
    limitador: new LimitadorEmMemoria(10),
    dadosDoTitular: new RepositorioDeCarteirasEmMemoria(),
    contas: { provedor: new ContasFalsas(), excluidas: new ContasExcluidasEmMemoria() },
    origemPermitida: 'https://localhost',
  });
  const token = await cenario.emitirToken();
  const resposta = await request(aplicacao).get(ROTA).set('Authorization', `Bearer ${token}`);

  expect(resposta.status).toBe(503);
});

test('saúde não exige token', async () => {
  expect((await request(cenario.aplicacao).get('/saude')).status).toBe(200);
});
