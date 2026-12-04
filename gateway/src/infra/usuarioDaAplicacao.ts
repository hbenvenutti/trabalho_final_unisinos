import { Pool, PoolClient } from 'pg';

import { executarEmTransacao } from './transacao';

export const USUARIO_DA_APLICACAO = 'gateway';

// Cada tabela é liberada de forma explícita, só com as operações que o gateway usa.
const PERMISSOES = [
  'GRANT USAGE ON SCHEMA public TO gateway',
  'GRANT SELECT, INSERT, DELETE ON usuario TO gateway',
  'GRANT SELECT, INSERT, UPDATE, DELETE ON carteira TO gateway',
  'GRANT SELECT, INSERT, DELETE ON ativo TO gateway',
  // O histórico não é alterado; ele só é apagado em cascata, junto com a carteira ou a conta.
  'GRANT SELECT, INSERT ON simulacao TO gateway',
  'GRANT SELECT, INSERT ON recomendacao TO gateway',
  // A trilha só cresce: o gateway não altera nem apaga registros.
  'GRANT SELECT, INSERT ON auditoria TO gateway',
];

/** Cria ou atualiza o usuário com que o gateway acessa o banco; pode rodar a cada subida. */
export function configurarUsuarioDaAplicacao(banco: Pool, senha: string): Promise<void> {
  return executarEmTransacao(banco, async (conexao) => {
    await criarSeNaoExistir(conexao);

    await definirSenha(conexao, senha);

    for (const permissao of PERMISSOES) {
      await conexao.query(permissao);
    }
  });
}

async function criarSeNaoExistir(conexao: PoolClient): Promise<void> {
  const { rowCount } = await conexao.query('SELECT 1 FROM pg_roles WHERE rolname = $1', [USUARIO_DA_APLICACAO]);

  if (rowCount === 0) {
    await conexao.query(`CREATE ROLE ${USUARIO_DA_APLICACAO} NOSUPERUSER NOCREATEDB NOCREATEROLE`);
  }
}

// ALTER ROLE não aceita parâmetros; o format do PostgreSQL monta o comando com a senha escapada.
async function definirSenha(conexao: PoolClient, senha: string): Promise<void> {
  const { rows } = await conexao.query<{ comando: string }>(
    "SELECT format('ALTER ROLE %I LOGIN PASSWORD %L', $1::text, $2::text) AS comando",
    [USUARIO_DA_APLICACAO, senha],
  );

  await conexao.query(rows[0].comando);
}
