import { Router } from 'express';

import { GerenciarCarteiras } from '../aplicacao/gerenciarCarteiras';
import { Carteira } from '../dominio/carteira';
import { usuarioDa } from './autenticacao';
import { lerDadosDaCarteira } from './entradaDeCarteira';

export function criarRotasDeCarteiras(carteiras: GerenciarCarteiras): Router {
  const rotas = Router();

  rotas.get('/', async (_requisicao, resposta) => {
    const encontradas = await carteiras.listar(usuarioDa(resposta));

    resposta.json(encontradas.map(apresentar));
  });

  rotas.post('/', async (requisicao, resposta) => {
    const criada = await carteiras.criar(usuarioDa(resposta), lerDadosDaCarteira(requisicao.body));

    resposta.status(201).location(`${requisicao.baseUrl}/${criada.id}`).json(apresentar(criada));
  });

  rotas.get('/:carteiraId', async (requisicao, resposta) => {
    const carteira = await carteiras.consultar(usuarioDa(resposta), requisicao.params.carteiraId);

    resposta.json(apresentar(carteira));
  });

  rotas.put('/:carteiraId', async (requisicao, resposta) => {
    const dados = lerDadosDaCarteira(requisicao.body);

    const alterada = await carteiras.alterar(usuarioDa(resposta), requisicao.params.carteiraId, dados);

    resposta.json(apresentar(alterada));
  });

  rotas.delete('/:carteiraId', async (requisicao, resposta) => {
    await carteiras.excluir(usuarioDa(resposta), requisicao.params.carteiraId);

    resposta.status(204).end();
  });

  return rotas;
}

function apresentar({ id, nome, ativos }: Carteira) {
  return { id, nome, ativos };
}
