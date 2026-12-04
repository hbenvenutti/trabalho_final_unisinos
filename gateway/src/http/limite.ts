import { RequestHandler } from 'express';

import { LimitadorDeRequisicoes, SituacaoDoLimite } from '../aplicacao/portas';
import { LimitadorIndisponivel, LimiteExcedido } from '../dominio/erros';
import { usuarioDa } from './autenticacao';

export function limitarRequisicoes(limitador: LimitadorDeRequisicoes): RequestHandler {
  return async (_requisicao, resposta, prosseguir) => {
    const situacao = await consultar(limitador, usuarioDa(resposta).id);

    if (!situacao.permitida) {
      throw new LimiteExcedido(situacao.segundosParaLiberar);
    }

    prosseguir();
  };
}

// Sem o limitador a requisição é recusada: liberar significaria ficar sem limite nenhum.
async function consultar(limitador: LimitadorDeRequisicoes, usuarioId: string): Promise<SituacaoDoLimite> {
  try {
    return await limitador.registrar(usuarioId);
  } catch (erro) {
    throw new LimitadorIndisponivel('Serviço temporariamente indisponível.', { cause: erro });
  }
}
