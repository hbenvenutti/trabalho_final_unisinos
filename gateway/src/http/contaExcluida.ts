import { RequestHandler } from 'express';

import { ContasExcluidas } from '../aplicacao/portas';
import { LimitadorIndisponivel, NaoAutenticado } from '../dominio/erros';
import { usuarioDa } from './autenticacao';

/** Um access token continua assinado e no prazo depois da exclusão; sem isto ele recriaria dados. */
export function recusarContaExcluida(contas: ContasExcluidas): RequestHandler {
  return async (_requisicao, resposta, prosseguir) => {
    if (await consultar(contas, usuarioDa(resposta).id)) {
      throw new NaoAutenticado('Esta conta foi excluída.');
    }

    prosseguir();
  };
}

// Sem a consulta a requisição é recusada, pelo mesmo motivo do limite.
async function consultar(contas: ContasExcluidas, usuarioId: string): Promise<boolean> {
  try {
    return await contas.foiExcluida(usuarioId);
  } catch (erro) {
    throw new LimitadorIndisponivel('Serviço temporariamente indisponível.', { cause: erro });
  }
}
