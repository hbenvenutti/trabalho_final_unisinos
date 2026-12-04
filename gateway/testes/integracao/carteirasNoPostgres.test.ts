import { join } from 'node:path';

import { Pool } from 'pg';

import { AcaoAuditada, registrarSobreCarteira } from '../../src/dominio/auditoria';
import { DadosDoTitularNoPostgres } from '../../src/infra/dadosDoTitularNoPostgres';
import { aplicarMigracoes } from '../../src/infra/migracoes';
import { RepositorioDeCarteirasNoPostgres } from '../../src/infra/repositorioDeCarteirasNoPostgres';
import { RepositorioDeSimulacoesNoPostgres } from '../../src/infra/repositorioDeSimulacoesNoPostgres';
import { configurarUsuarioDaAplicacao, USUARIO_DA_APLICACAO } from '../../src/infra/usuarioDaAplicacao';
import { EventoGravado, testarTrilhaDeAuditoria } from '../cenariosDeAuditoria';
import { testarCadastroDeCarteiras } from '../cenariosDeCarteira';
import { testarExclusaoDeConta } from '../cenariosDeExclusaoDeConta';
import { testarExportacaoDeDados } from '../cenariosDeExportacao';
import { testarSimulacoes } from '../cenariosDeSimulacao';

const PASTA_DAS_MIGRACOES = join(__dirname, '..', '..', 'migracoes');

const SENHA_DE_TESTE = "senha-com-'aspas'-de-teste";

const administrador = new Pool();
// Os cenários rodam com o mesmo usuário restrito do gateway, o que também confere as permissões.
const banco = new Pool({ user: USUARIO_DA_APLICACAO, password: SENHA_DE_TESTE });

const CARTEIRA_TEMPORARIA = {
  id: '33333333-3333-4333-8333-333333333333',
  usuarioId: '11111111-1111-4111-8111-111111111111',
  nome: 'Temporária',
  ativos: [{ codigo: 'AAAA3', valorAtualEmCentavos: 1, pesoAlvoEmPontosBase: 10000 }],
};

const CRIACAO = registrarSobreCarteira('carteira.criada', CARTEIRA_TEMPORARIA);

async function lerTrilha(): Promise<EventoGravado[]> {
  const { rows } = await administrador.query<EventoGravado>(
    `SELECT usuario_id AS "usuarioId", acao, recurso, registrada_em AS "registradaEm"
       FROM auditoria ORDER BY registrada_em`,
  );

  return rows;
}

beforeAll(async () => {
  await aplicarMigracoes(administrador, PASTA_DAS_MIGRACOES);
  await configurarUsuarioDaAplicacao(administrador, SENHA_DE_TESTE);
});

beforeEach(async () => {
  await administrador.query('TRUNCATE usuario, auditoria CASCADE');
});

afterAll(async () => {
  await banco.end();
  await administrador.end();
});

describe('cadastro de carteiras no PostgreSQL', () => {
  testarCadastroDeCarteiras(() => new RepositorioDeCarteirasNoPostgres(banco));

  test('as migrações podem ser aplicadas de novo', async () => {
    await expect(aplicarMigracoes(administrador, PASTA_DAS_MIGRACOES)).resolves.toEqual([]);
    await expect(configurarUsuarioDaAplicacao(administrador, SENHA_DE_TESTE)).resolves.toBeUndefined();
  });

  test.each([
    'DROP TABLE carteira',
    'CREATE TABLE intrusa (id int)',
    'TRUNCATE ativo',
    'SELECT * FROM migracao',
    "UPDATE auditoria SET acao = 'outra'",
    'DELETE FROM auditoria',
    'UPDATE simulacao SET aporte_centavos = 1',
    'DELETE FROM recomendacao',
    'TRUNCATE auditoria',
    'CREATE ROLE intruso',
  ])('o usuário do gateway não pode executar "%s"', async (comando) => {
    await expect(banco.query(comando)).rejects.toThrow(/permission denied|must be owner/);
  });

  test('o usuário do gateway não é superusuário', async () => {
    const { rows } = await banco.query('SELECT rolsuper FROM pg_roles WHERE rolname = current_user');

    expect(rows).toEqual([{ rolsuper: false }]);
  });

  test('excluir a carteira apaga os ativos', async () => {
    const repositorio = new RepositorioDeCarteirasNoPostgres(banco);

    await repositorio.criar(CARTEIRA_TEMPORARIA, CRIACAO);
    await repositorio.remover(CARTEIRA_TEMPORARIA.id, registrarSobreCarteira('carteira.excluida', CARTEIRA_TEMPORARIA));

    expect((await banco.query('SELECT count(*)::int AS total FROM ativo')).rows[0].total).toBe(0);
  });
});

describe('trilha de auditoria no PostgreSQL', () => {
  testarTrilhaDeAuditoria(() => ({ repositorio: new RepositorioDeCarteirasNoPostgres(banco), lerTrilha }));

  test('a tabela só tem as colunas de quem, o quê e quando', async () => {
    const { rows } = await administrador.query(
      "SELECT column_name FROM information_schema.columns WHERE table_name = 'auditoria' ORDER BY ordinal_position",
    );

    expect(rows.map((linha) => linha.column_name)).toEqual(['id', 'usuario_id', 'acao', 'recurso', 'registrada_em']);
  });

  test('se o registro falhar, a carteira não é gravada', async () => {
    const repositorio = new RepositorioDeCarteirasNoPostgres(banco);
    const invalido = { ...CRIACAO, acao: 'x'.repeat(41) as AcaoAuditada };

    await expect(repositorio.criar(CARTEIRA_TEMPORARIA, invalido)).rejects.toThrow(/too long/);

    await expect(repositorio.buscarPorId(CARTEIRA_TEMPORARIA.id)).resolves.toBeUndefined();
  });

  test('apagar o usuário mantém o registro sem identificar quem era', async () => {
    await new RepositorioDeCarteirasNoPostgres(banco).criar(CARTEIRA_TEMPORARIA, CRIACAO);

    await banco.query('DELETE FROM usuario WHERE id = $1', [CARTEIRA_TEMPORARIA.usuarioId]);

    expect((await lerTrilha()).map((evento) => evento.usuarioId)).toEqual([null]);
  });
});

describe('exportação de dados no PostgreSQL', () => {
  testarExportacaoDeDados(() => ({
    repositorio: new RepositorioDeCarteirasNoPostgres(banco),
    dadosDoTitular: new DadosDoTitularNoPostgres(banco),
    lerTrilha,
  }));
});

describe('exclusão de conta no PostgreSQL', () => {
  testarExclusaoDeConta(() => ({
    repositorio: new RepositorioDeCarteirasNoPostgres(banco),
    dadosDoTitular: new DadosDoTitularNoPostgres(banco),
    lerTrilha,
  }));
});

describe('simulações no PostgreSQL', () => {
  testarSimulacoes(() => ({
    repositorio: new RepositorioDeCarteirasNoPostgres(banco),
    repositorioDeSimulacoes: new RepositorioDeSimulacoesNoPostgres(banco),
    dadosDoTitular: new DadosDoTitularNoPostgres(banco),
    lerTrilha,
  }));
});
