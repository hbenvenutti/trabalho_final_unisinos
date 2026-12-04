import request from 'supertest';

import { IdentidadeIndisponivel } from '../src/dominio/erros';
import { ContasFalsas, montarCenario, USUARIO_A, USUARIO_B } from './apoio';
import { ArmazenamentoExportavel } from './cenariosDeExportacao';

const ROTA = '/api/eu';

const CARTEIRA = { nome: 'Reserva', ativos: [{ codigo: 'BBBB3', valorAtualEmCentavos: 100, pesoAlvoEmPontosBase: 10000 }] };

/** Mesmos cenários para o armazenamento em memória e para o PostgreSQL. */
export function testarExclusaoDeConta(criarArmazenamento: () => ArmazenamentoExportavel) {
  let armazenamento: ArmazenamentoExportavel;
  let contas: ContasFalsas;
  let cenario: Awaited<ReturnType<typeof montarCenario>>;

  beforeEach(async () => {
    armazenamento = criarArmazenamento();
    contas = new ContasFalsas();

    cenario = await montarCenario({ ...armazenamento, contas });
  });

  async function como(usuario: string) {
    const cabecalho = `Bearer ${await cenario.emitirToken({ usuario })}`;
    const cliente = request(cenario.aplicacao);

    return {
      listar: () => cliente.get('/api/carteiras').set('Authorization', cabecalho),
      criar: () => cliente.post('/api/carteiras').set('Authorization', cabecalho).send(CARTEIRA),
      exportar: () => cliente.get(`${ROTA}/exportacao`).set('Authorization', cabecalho),
      excluirConta: () => cliente.delete(ROTA).set('Authorization', cabecalho),
    };
  }

  const carteirasGuardadas = (usuarioId: string) => armazenamento.repositorio.listarDoUsuario(usuarioId);

  async function trilhaSemDatas() {
    return (await armazenamento.lerTrilha()).map(({ registradaEm, ...evento }) => evento);
  }

  test('apaga os dados e remove a conta no provedor de identidade', async () => {
    const usuario = await como(USUARIO_A);
    await usuario.criar();

    await usuario.excluirConta().expect(204);

    expect(await carteirasGuardadas(USUARIO_A)).toEqual([]);
    expect(contas.removidas).toEqual([USUARIO_A]);
  });

  test('não mexe nos dados de outro usuário', async () => {
    await (await como(USUARIO_B)).criar();

    await (await como(USUARIO_A)).excluirConta().expect(204);

    expect(await carteirasGuardadas(USUARIO_B)).toHaveLength(1);
  });

  test('a auditoria é mantida sem nada que identifique quem era', async () => {
    const usuario = await como(USUARIO_A);
    await usuario.criar();
    await usuario.exportar();

    await usuario.excluirConta();

    const trilha = await trilhaSemDatas();

    expect(trilha.map(({ acao }) => acao)).toEqual(['carteira.criada', 'dados.exportados', 'conta.excluida']);
    expect(trilha.map(({ usuarioId }) => usuarioId)).toEqual([null, null, null]);
    expect(JSON.stringify(trilha)).not.toContain(USUARIO_A);
  });

  test('quem nunca gravou nada também exclui a conta', async () => {
    await (await como(USUARIO_A)).excluirConta().expect(204);

    expect(contas.removidas).toEqual([USUARIO_A]);
    expect(await trilhaSemDatas()).toEqual([{ usuarioId: null, acao: 'conta.excluida', recurso: 'conta' }]);
  });

  test('o token de uma conta excluída é recusado e não recria dados', async () => {
    const usuario = await como(USUARIO_A);
    await usuario.excluirConta();

    await usuario.criar().expect(401);
    await usuario.exportar().expect(401);
    await usuario.excluirConta().expect(401);

    expect(await carteirasGuardadas(USUARIO_A)).toEqual([]);
  });

  test('se o provedor de identidade falhar, nada é apagado e a pessoa pode tentar de novo', async () => {
    const usuario = await como(USUARIO_A);
    await usuario.criar();
    contas.falhaAoRemover = new IdentidadeIndisponivel('Não foi possível remover a conta agora.');

    await usuario.excluirConta().expect(503);

    expect(await carteirasGuardadas(USUARIO_A)).toHaveLength(1);
    expect((await trilhaSemDatas()).map(({ acao }) => acao)).toEqual(['carteira.criada']);
    await usuario.listar().expect(200);
  });

  test('sem token, recusa e não remove nada', async () => {
    await request(cenario.aplicacao).delete(ROTA).expect(401);

    expect(contas.removidas).toEqual([]);
  });
}
