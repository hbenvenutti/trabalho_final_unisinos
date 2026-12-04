import { Pool, PoolClient } from 'pg';

export async function executarEmTransacao<Resultado>(
  banco: Pool,
  trabalho: (conexao: PoolClient) => Promise<Resultado>,
): Promise<Resultado> {
  const conexao = await banco.connect();

  try {
    await conexao.query('BEGIN');

    const resultado = await trabalho(conexao);

    await conexao.query('COMMIT');

    return resultado;
  } catch (erro) {
    await conexao.query('ROLLBACK');

    throw erro;
  } finally {
    conexao.release();
  }
}
