import { join } from 'node:path';

import { Pool } from 'pg';

import { encerrarComErro, lerVariavel } from './ambiente';
import { aplicarMigracoes } from './infra/migracoes';
import { configurarUsuarioDaAplicacao } from './infra/usuarioDaAplicacao';

/** Roda antes do gateway, com o usuário administrador do banco informado nas variáveis PG*. */
async function migrar(): Promise<void> {
  const banco = new Pool();

  const aplicadas = await aplicarMigracoes(banco, join(__dirname, '..', 'migracoes'));

  await configurarUsuarioDaAplicacao(banco, lerVariavel('SENHA_DO_USUARIO_DA_APLICACAO'));

  await banco.end();

  console.log(`Migrações aplicadas nesta execução: ${aplicadas.length}.`);
}

migrar().catch(encerrarComErro);
