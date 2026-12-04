import { Router } from 'express';

import { ExcluirContaDoTitular } from '../aplicacao/excluirContaDoTitular';
import { ExportarDadosDoTitular } from '../aplicacao/exportarDadosDoTitular';
import { usuarioDa } from './autenticacao';

const NOME_DO_ARQUIVO = 'meus-dados.json';

export interface CasosDoTitular {
  readonly exportacao: ExportarDadosDoTitular;
  readonly exclusao: ExcluirContaDoTitular;
}

export function criarRotasDoTitular({ exportacao, exclusao }: CasosDoTitular): Router {
  const rotas = Router();

  rotas.get('/', (_requisicao, resposta) => {
    resposta.json({ id: usuarioDa(resposta).id });
  });

  rotas.get('/exportacao', async (_requisicao, resposta) => {
    const dados = await exportacao.executar(usuarioDa(resposta));

    resposta.attachment(NOME_DO_ARQUIVO).json(dados);
  });

  rotas.delete('/', async (_requisicao, resposta) => {
    await exclusao.executar(usuarioDa(resposta));

    resposta.status(204).end();
  });

  return rotas;
}
