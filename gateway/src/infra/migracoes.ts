import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { Pool, PoolClient } from 'pg';

import { executarEmTransacao } from './transacao';

const CHAVE_DO_BLOQUEIO = 7421;

/** Aplica, em ordem alfabética, os arquivos .sql ainda não registrados e devolve os nomes aplicados. */
export function aplicarMigracoes(banco: Pool, pasta: string): Promise<string[]> {
  return executarEmTransacao(banco, async (conexao) => {
    // Impede que duas instâncias migrem ao mesmo tempo; é liberado no fim da transação.
    await conexao.query('SELECT pg_advisory_xact_lock($1)', [CHAVE_DO_BLOQUEIO]);

    await conexao.query(
      'CREATE TABLE IF NOT EXISTS migracao (nome text PRIMARY KEY, aplicada_em timestamptz NOT NULL DEFAULT now())',
    );

    const pendentes = await listarPendentes(conexao, pasta);

    for (const nome of pendentes) {
      await aplicar(conexao, pasta, nome);
    }

    return pendentes;
  });
}

async function listarPendentes(conexao: PoolClient, pasta: string): Promise<string[]> {
  const { rows } = await conexao.query<{ nome: string }>('SELECT nome FROM migracao');

  const aplicadas = new Set(rows.map((linha) => linha.nome));

  const arquivos = await readdir(pasta);

  return arquivos.filter((nome) => nome.endsWith('.sql') && !aplicadas.has(nome)).sort();
}

async function aplicar(conexao: PoolClient, pasta: string, nome: string): Promise<void> {
  await conexao.query(await readFile(join(pasta, nome), 'utf-8'));

  await conexao.query('INSERT INTO migracao (nome) VALUES ($1)', [nome]);
}
