import request from 'supertest';

import { RepositorioDeCarteiras } from '../src/aplicacao/portas';
import { registrarSobreCarteira } from '../src/dominio/auditoria';
import { RecursoNaoEncontrado } from '../src/dominio/erros';
import { montarCenario, USUARIO_A, USUARIO_B } from './apoio';

const ROTA = '/api/carteiras';

const FOLGA_DO_RELOGIO_EM_MS = 1000;

const CARTEIRA_INEXISTENTE = { id: '99999999-9999-4999-8999-999999999999', usuarioId: USUARIO_A };

const CORPO = {
  nome: 'Reserva da Maria',
  ativos: [{ codigo: 'BBBB3', valorAtualEmCentavos: 987654321, pesoAlvoEmPontosBase: 10000 }],
};

export interface EventoGravado {
  usuarioId: string | null;
  acao: string;
  recurso: string;
  registradaEm: Date;
}

export interface RepositorioAuditado {
  repositorio: RepositorioDeCarteiras;
  lerTrilha: () => Promise<readonly EventoGravado[]>;
}

/** Mesmos cenários para a trilha em memória e para a tabela do PostgreSQL. */
export function testarTrilhaDeAuditoria(criarRepositorio: () => RepositorioAuditado) {
  let auditado: RepositorioAuditado;
  let cenario: Awaited<ReturnType<typeof montarCenario>>;

  beforeEach(async () => {
    auditado = criarRepositorio();

    cenario = await montarCenario({ repositorio: auditado.repositorio });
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

  test('criar, alterar e excluir registram usuário, ação, recurso e data', async () => {
    const usuario = await como(USUARIO_A);
    const inicio = Date.now() - FOLGA_DO_RELOGIO_EM_MS;

    const { id } = (await usuario.criar(CORPO)).body;
    await usuario.alterar(id, CORPO);
    await usuario.excluir(id);

    const trilha = await auditado.lerTrilha();
    const fim = Date.now() + FOLGA_DO_RELOGIO_EM_MS;
    const comum = { usuarioId: USUARIO_A, recurso: `carteira:${id}` };

    expect(trilha.map(({ registradaEm, ...evento }) => evento)).toEqual([
      { ...comum, acao: 'carteira.criada' },
      { ...comum, acao: 'carteira.alterada' },
      { ...comum, acao: 'carteira.excluida' },
    ]);
    expect(trilha.filter(({ registradaEm }) => registradaEm.getTime() < inicio || registradaEm.getTime() > fim)).toEqual([]);
  });

  test('a trilha não guarda nome, ativos nem valores da carteira', async () => {
    await (await como(USUARIO_A)).criar(CORPO);

    const gravado = JSON.stringify(await auditado.lerTrilha());

    expect(gravado).not.toMatch(/Maria|BBBB3|987654321/);
  });

  test('consultas e operações recusadas não geram registro', async () => {
    const dono = await como(USUARIO_B);
    const intruso = await como(USUARIO_A);
    const { id } = (await dono.criar(CORPO)).body;

    await dono.listar();
    await dono.consultar(id);
    await dono.alterar(id, { ...CORPO, nome: '' });
    await intruso.alterar(id, CORPO);
    await intruso.excluir(id);

    expect((await auditado.lerTrilha()).map((evento) => evento.acao)).toEqual(['carteira.criada']);
  });

  test('excluir carteira que já não existe falha sem gerar registro', async () => {
    const evento = registrarSobreCarteira('carteira.excluida', CARTEIRA_INEXISTENTE);

    await expect(auditado.repositorio.remover(CARTEIRA_INEXISTENTE.id, evento)).rejects.toThrow(RecursoNaoEncontrado);

    expect(await auditado.lerTrilha()).toEqual([]);
  });
}
