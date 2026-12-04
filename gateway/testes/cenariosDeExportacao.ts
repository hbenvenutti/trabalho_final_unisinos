import request from 'supertest';

import { DadosDoTitular, RepositorioDeCarteiras } from '../src/aplicacao/portas';
import { EventoGravado } from './cenariosDeAuditoria';
import { montarCenario, USUARIO_A, USUARIO_B } from './apoio';

const ROTA = '/api/eu/exportacao';

const CARTEIRA = {
  nome: 'Reserva',
  ativos: [
    { codigo: 'BBBB3', valorAtualEmCentavos: 150050, pesoAlvoEmPontosBase: 6000 },
    { codigo: 'AAAA3', valorAtualEmCentavos: 100000, pesoAlvoEmPontosBase: 4000 },
  ],
};

const CONTA = { preferred_username: 'maria', name: 'Maria Exemplo', email: 'maria@exemplo.test' };

const DATA_EM_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

export interface ArmazenamentoExportavel {
  repositorio: RepositorioDeCarteiras;
  dadosDoTitular: DadosDoTitular;
  lerTrilha: () => Promise<readonly EventoGravado[]>;
}

/** Mesmos cenários para o armazenamento em memória e para o PostgreSQL. */
export function testarExportacaoDeDados(criarArmazenamento: () => ArmazenamentoExportavel) {
  let armazenamento: ArmazenamentoExportavel;
  let cenario: Awaited<ReturnType<typeof montarCenario>>;

  beforeEach(async () => {
    armazenamento = criarArmazenamento();

    cenario = await montarCenario(armazenamento);
  });

  async function cabecalhoDe(usuario: string) {
    return `Bearer ${await cenario.emitirToken({ usuario, dadosDaConta: CONTA })}`;
  }

  async function criarCarteira(usuario: string, nome = CARTEIRA.nome) {
    const resposta = await request(cenario.aplicacao)
      .post('/api/carteiras')
      .set('Authorization', await cabecalhoDe(usuario))
      .send({ ...CARTEIRA, nome });

    return resposta.body.id as string;
  }

  async function exportar(usuario: string) {
    return request(cenario.aplicacao).get(ROTA).set('Authorization', await cabecalhoDe(usuario));
  }

  test('devolve conta, carteiras com ativos, simulações e auditoria', async () => {
    const id = await criarCarteira(USUARIO_A);

    const { status, body } = await exportar(USUARIO_A);

    expect(status).toBe(200);
    expect(body).toEqual({
      geradoEm: expect.stringMatching(DATA_EM_ISO),
      conta: {
        identificador: USUARIO_A,
        nomeDeUsuario: 'maria',
        nome: 'Maria Exemplo',
        email: 'maria@exemplo.test',
        primeiroRegistroEm: expect.stringMatching(DATA_EM_ISO),
      },
      carteiras: [{ id, nome: 'Reserva', criadaEm: expect.stringMatching(DATA_EM_ISO), ativos: CARTEIRA.ativos }],
      simulacoes: [],
      auditoria: [
        { acao: 'carteira.criada', recurso: `carteira:${id}`, registradaEm: expect.stringMatching(DATA_EM_ISO) },
      ],
    });
  });

  test('é entregue como arquivo para baixar e não fica em cache', async () => {
    const resposta = await exportar(USUARIO_A);

    expect(resposta.headers['content-disposition']).toBe('attachment; filename=meus-dados.json');
    expect(resposta.headers['cache-control']).toBe('no-store');
  });

  test('não traz dados de outro usuário', async () => {
    await criarCarteira(USUARIO_B, 'Carteira alheia');

    const { body } = await exportar(USUARIO_A);

    expect(body.carteiras).toEqual([]);
    expect(body.auditoria).toEqual([]);
    expect(JSON.stringify(body)).not.toContain('Carteira alheia');
  });

  test('quem nunca gravou nada recebe a exportação vazia', async () => {
    const { status, body } = await exportar(USUARIO_A);

    expect(status).toBe(200);
    expect(body.conta.primeiroRegistroEm).toBeNull();
    expect(body.carteiras).toEqual([]);
  });

  test('cada exportação é registrada na auditoria e aparece na seguinte', async () => {
    await exportar(USUARIO_A);

    const { body } = await exportar(USUARIO_A);

    const comum = { usuarioId: USUARIO_A, acao: 'dados.exportados', recurso: 'dados' };

    expect((await armazenamento.lerTrilha()).map(({ registradaEm, ...evento }) => evento)).toEqual([comum, comum]);
    expect(body.auditoria.map((evento: { acao: string }) => evento.acao)).toEqual(['dados.exportados']);
  });

  test('sem token, recusa e não registra', async () => {
    await request(cenario.aplicacao).get(ROTA).expect(401);

    expect(await armazenamento.lerTrilha()).toEqual([]);
  });
}
