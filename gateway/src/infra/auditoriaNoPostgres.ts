import { PoolClient } from 'pg';

import { EventoDeAuditoria } from '../dominio/auditoria';

/** Recebe a conexão da transação em curso, para o registro e a operação valerem juntos ou nenhum dos dois. */
export async function gravarEventoDeAuditoria(conexao: PoolClient, evento: EventoDeAuditoria): Promise<void> {
  await conexao.query('INSERT INTO auditoria (usuario_id, acao, recurso) VALUES ($1, $2, $3)', [
    evento.usuarioId,
    evento.acao,
    evento.recurso,
  ]);
}
