import { IdentificacaoDaCarteira } from './carteira';

export type AcaoAuditada =
  | 'carteira.criada'
  | 'carteira.alterada'
  | 'carteira.excluida'
  | 'simulacao.criada'
  | 'dados.exportados'
  | 'conta.excluida';

/**
 * Quem fez o quê. A data é atribuída por quem grava.
 * A auditoria não recebe nomes nem valores: o recurso é identificado só pelo tipo e pelo id.
 */
export interface EventoDeAuditoria {
  /** Nulo quando o registro não pode mais apontar para a pessoa. */
  readonly usuarioId: string | null;
  readonly acao: AcaoAuditada;
  readonly recurso: string;
}

export type EventoDoUsuario = EventoDeAuditoria & { readonly usuarioId: string };

// O recurso não leva o id da pessoa, que ficaria na trilha depois de a conta ser excluída.
export function registrarExportacao(usuarioId: string): EventoDoUsuario {
  return { usuarioId, acao: 'dados.exportados', recurso: 'dados' };
}

export function registrarExclusaoDeConta(): EventoDeAuditoria {
  return { usuarioId: null, acao: 'conta.excluida', recurso: 'conta' };
}

export function registrarSimulacao(usuarioId: string, simulacaoId: string): EventoDeAuditoria {
  return { usuarioId, acao: 'simulacao.criada', recurso: `simulacao:${simulacaoId}` };
}

export function registrarSobreCarteira(acao: AcaoAuditada, carteira: IdentificacaoDaCarteira): EventoDeAuditoria {
  return { usuarioId: carteira.usuarioId, acao, recurso: `carteira:${carteira.id}` };
}
