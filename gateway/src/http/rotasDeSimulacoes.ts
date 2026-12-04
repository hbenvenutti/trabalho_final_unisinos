import { Router } from 'express';

import { ConsultarHistoricoDeSimulacoes } from '../aplicacao/consultarHistoricoDeSimulacoes';
import { SimularAporte } from '../aplicacao/simularAporte';
import { usuarioDa } from './autenticacao';
import { lerAporte } from './entradaDeSimulacao';

export interface CasosDeSimulacao {
  readonly simulacao: SimularAporte;
  readonly historico: ConsultarHistoricoDeSimulacoes;
}

interface ParametrosDaRota {
  carteiraId: string;
}

export function criarRotasDeSimulacoes({ simulacao, historico }: CasosDeSimulacao): Router {
  const rotas = Router({ mergeParams: true });

  rotas.get<ParametrosDaRota>('/', async (requisicao, resposta) => {
    resposta.json(await historico.executar(usuarioDa(resposta), requisicao.params.carteiraId));
  });

  rotas.post<ParametrosDaRota>('/', async (requisicao, resposta) => {
    const aporte = lerAporte(requisicao.body);

    const criada = await simulacao.executar(usuarioDa(resposta), requisicao.params.carteiraId, aporte);

    resposta.status(201).json(criada);
  });

  return rotas;
}
