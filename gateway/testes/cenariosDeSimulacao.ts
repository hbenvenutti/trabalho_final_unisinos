import request from 'supertest';

import { DadosDoTitular, RepositorioDeCarteiras, RepositorioDeSimulacoes } from '../src/aplicacao/portas';
import { CalculoIndisponivel } from '../src/dominio/erros';
import { montarCenario, MotorFalso, USUARIO_A, USUARIO_B } from './apoio';
import { EventoGravado } from './cenariosDeAuditoria';

const CARTEIRA = {
  nome: 'Exemplo do texto',
  ativos: [
    { codigo: 'AAAA3', valorAtualEmCentavos: 40000, pesoAlvoEmPontosBase: 5000 },
    { codigo: 'BBBB3', valorAtualEmCentavos: 25000, pesoAlvoEmPontosBase: 3000 },
    { codigo: 'CCCC3', valorAtualEmCentavos: 35000, pesoAlvoEmPontosBase: 2000 },
  ],
};

const DATA_EM_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

const CARTEIRA_INEXISTENTE = '99999999-9999-4999-8999-999999999999';

export interface ArmazenamentoDeSimulacoes {
  repositorio: RepositorioDeCarteiras;
  repositorioDeSimulacoes: RepositorioDeSimulacoes;
  dadosDoTitular: DadosDoTitular;
  lerTrilha: () => Promise<readonly EventoGravado[]>;
}

/** Mesmos cenários para o armazenamento em memória e para o PostgreSQL. */
export function testarSimulacoes(criarArmazenamento: () => ArmazenamentoDeSimulacoes) {
  let armazenamento: ArmazenamentoDeSimulacoes;
  let motor: MotorFalso;
  let cenario: Awaited<ReturnType<typeof montarCenario>>;

  beforeEach(async () => {
    armazenamento = criarArmazenamento();
    motor = new MotorFalso();

    cenario = await montarCenario({ ...armazenamento, motor });
  });

  async function como(usuario: string) {
    const cabecalho = `Bearer ${await cenario.emitirToken({ usuario })}`;
    const cliente = request(cenario.aplicacao);
    const rota = (carteiraId: string) => `/api/carteiras/${carteiraId}/simulacoes`;

    return {
      criarCarteira: async () =>
        (await cliente.post('/api/carteiras').set('Authorization', cabecalho).send(CARTEIRA)).body.id as string,
      excluirCarteira: (id: string) => cliente.delete(`/api/carteiras/${id}`).set('Authorization', cabecalho),
      simular: (id: string, corpo: object = { aporteEmCentavos: 10000 }) =>
        cliente.post(rota(id)).set('Authorization', cabecalho).send(corpo),
      historico: (id: string) => cliente.get(rota(id)).set('Authorization', cabecalho),
      exportar: () => cliente.get('/api/eu/exportacao').set('Authorization', cabecalho),
      excluirConta: () => cliente.delete('/api/eu').set('Authorization', cabecalho),
    };
  }

  test('devolve a recomendação do motor com o peso alvo de cada ativo', async () => {
    const usuario = await como(USUARIO_A);
    const carteiraId = await usuario.criarCarteira();

    const { status, body } = await usuario.simular(carteiraId);

    expect(status).toBe(201);
    expect(body).toEqual({
      id: expect.any(String),
      carteiraId,
      aporteEmCentavos: 10000,
      aporteMinimoParaEquilibrarEmCentavos: 75000,
      versaoDoAlgoritmo: 'maior-atraso-1',
      criadaEm: expect.stringMatching(DATA_EM_ISO),
      recomendacoes: [
        {
          codigo: 'AAAA3',
          aporteEmCentavos: 8500,
          pesoAlvoEmPontosBase: 5000,
          pesoAntesEmPontosBase: 4000,
          pesoDepoisEmPontosBase: 4409,
        },
        {
          codigo: 'BBBB3',
          aporteEmCentavos: 1500,
          pesoAlvoEmPontosBase: 3000,
          pesoAntesEmPontosBase: 2500,
          pesoDepoisEmPontosBase: 2409,
        },
        {
          codigo: 'CCCC3',
          aporteEmCentavos: 0,
          pesoAlvoEmPontosBase: 2000,
          pesoAntesEmPontosBase: 3500,
          pesoDepoisEmPontosBase: 3182,
        },
      ],
    });
    expect(motor.pedidos).toEqual([{ ativos: CARTEIRA.ativos, aporteEmCentavos: 10000 }]);
  });

  test('o histórico vem da mais recente para a mais antiga', async () => {
    const usuario = await como(USUARIO_A);
    const carteiraId = await usuario.criarCarteira();
    const primeira = (await usuario.simular(carteiraId)).body;
    const segunda = (await usuario.simular(carteiraId)).body;

    const { status, body } = await usuario.historico(carteiraId);

    expect(status).toBe(200);
    expect(body).toEqual([segunda, primeira]);
  });

  test('carteira sem simulação tem histórico vazio', async () => {
    const usuario = await como(USUARIO_A);

    const { body } = await usuario.historico(await usuario.criarCarteira());

    expect(body).toEqual([]);
  });

  test('registra a simulação na auditoria, sem valores', async () => {
    const usuario = await como(USUARIO_A);

    const { body } = await usuario.simular(await usuario.criarCarteira());

    const [, evento] = await armazenamento.lerTrilha();

    expect(evento).toMatchObject({ usuarioId: USUARIO_A, acao: 'simulacao.criada', recurso: `simulacao:${body.id}` });
    expect(JSON.stringify(await armazenamento.lerTrilha())).not.toMatch(/AAAA3|10000|8500|Exemplo do texto/);
  });

  test('não deixa simular nem ver o histórico da carteira de outro usuário', async () => {
    const carteiraId = await (await como(USUARIO_B)).criarCarteira();
    const intruso = await como(USUARIO_A);

    await intruso.simular(carteiraId).expect(403);
    await intruso.historico(carteiraId).expect(403);

    expect(motor.pedidos).toEqual([]);
  });

  test('carteira inexistente responde 404', async () => {
    const usuario = await como(USUARIO_A);

    await usuario.simular(CARTEIRA_INEXISTENTE).expect(404);
    await usuario.historico(CARTEIRA_INEXISTENTE).expect(404);
  });

  test.each([
    ['zero', { aporteEmCentavos: 0 }],
    ['negativo', { aporteEmCentavos: -1 }],
    ['com fração de centavo', { aporteEmCentavos: 10.5 }],
    ['em texto', { aporteEmCentavos: '10000' }],
    ['ausente', {}],
  ])('recusa aporte %s sem chamar o motor nem gravar', async (_descricao, corpo) => {
    const usuario = await como(USUARIO_A);
    const carteiraId = await usuario.criarCarteira();

    await usuario.simular(carteiraId, corpo).expect(400);

    expect(motor.pedidos).toEqual([]);
    expect((await usuario.historico(carteiraId)).body).toEqual([]);
  });

  test('com o motor fora do ar responde 503 e não grava nada', async () => {
    const usuario = await como(USUARIO_A);
    const carteiraId = await usuario.criarCarteira();
    motor.falha = new CalculoIndisponivel('O cálculo não está disponível agora.');

    await usuario.simular(carteiraId).expect(503);

    expect((await usuario.historico(carteiraId)).body).toEqual([]);
    expect((await armazenamento.lerTrilha()).map(({ acao }) => acao)).toEqual(['carteira.criada']);
  });

  test('a exportação traz as simulações do usuário e só as dele', async () => {
    const outro = await como(USUARIO_B);
    await outro.simular(await outro.criarCarteira());
    const usuario = await como(USUARIO_A);
    const simulacao = (await usuario.simular(await usuario.criarCarteira())).body;

    const { body } = await usuario.exportar();

    expect(body.simulacoes).toEqual([simulacao]);
  });

  test('excluir a carteira apaga as simulações dela', async () => {
    const usuario = await como(USUARIO_A);
    const carteiraId = await usuario.criarCarteira();
    await usuario.simular(carteiraId);

    await usuario.excluirCarteira(carteiraId).expect(204);

    expect((await usuario.exportar()).body.simulacoes).toEqual([]);
  });

  test('excluir a conta apaga as simulações', async () => {
    const usuario = await como(USUARIO_A);
    const carteiraId = await usuario.criarCarteira();
    await usuario.simular(carteiraId);

    await usuario.excluirConta().expect(204);

    await expect(armazenamento.repositorioDeSimulacoes.listarDaCarteira(carteiraId)).resolves.toEqual([]);
  });
}
