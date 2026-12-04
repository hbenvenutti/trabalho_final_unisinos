import cors from 'cors';
import express, { Express, Router } from 'express';
import helmet from 'helmet';

import { ConsultarCarteira } from '../aplicacao/consultarCarteira';
import { ConsultarHistoricoDeSimulacoes } from '../aplicacao/consultarHistoricoDeSimulacoes';
import { ContasDoTitular, ExcluirContaDoTitular } from '../aplicacao/excluirContaDoTitular';
import { ExportarDadosDoTitular } from '../aplicacao/exportarDadosDoTitular';
import { GerenciarCarteiras } from '../aplicacao/gerenciarCarteiras';
import {
  DadosDoTitular,
  LimitadorDeRequisicoes,
  MotorDeCalculo,
  RepositorioDeCarteiras,
  RepositorioDeSimulacoes,
  ValidadorDeToken,
} from '../aplicacao/portas';
import { SimularAporte } from '../aplicacao/simularAporte';
import { exigirAutenticacao } from './autenticacao';
import { recusarContaExcluida } from './contaExcluida';
import { responderErro } from './erros';
import { limitarRequisicoes } from './limite';
import { criarRotasDeCarteiras } from './rotasDeCarteiras';
import { CasosDeSimulacao, criarRotasDeSimulacoes } from './rotasDeSimulacoes';
import { criarRotasDoTitular } from './rotasDoTitular';

export interface Dependencias {
  validadorDeToken: ValidadorDeToken;
  repositorioDeCarteiras: RepositorioDeCarteiras;
  repositorioDeSimulacoes: RepositorioDeSimulacoes;
  motorDeCalculo: MotorDeCalculo;
  dadosDoTitular: DadosDoTitular;
  contas: ContasDoTitular;
  limitador: LimitadorDeRequisicoes;
  origemPermitida: string;
}

export function criarAplicacao(dependencias: Dependencias): Express {
  const aplicacao = express();

  aplicacao.use(helmet());

  // A lista faz o cabeçalho ser enviado somente quando a origem confere.
  aplicacao.use(cors({ origin: [dependencias.origemPermitida] }));

  aplicacao.get('/saude', (_requisicao, resposta) => {
    resposta.json({ situacao: 'ok' });
  });

  aplicacao.use('/api', criarRotasProtegidas(dependencias));

  aplicacao.use(responderErro);

  return aplicacao;
}

function criarRotasProtegidas(dependencias: Dependencias): Router {
  const { validadorDeToken, repositorioDeCarteiras, dadosDoTitular, contas, limitador } = dependencias;

  const rotas = Router();

  rotas.use((_requisicao, resposta, prosseguir) => {
    resposta.set('Cache-Control', 'no-store');

    prosseguir();
  });

  rotas.use(exigirAutenticacao(validadorDeToken));

  rotas.use(recusarContaExcluida(contas.excluidas));

  rotas.use(limitarRequisicoes(limitador));

  // O corpo só é lido depois da autenticação e do limite.
  rotas.use(express.json());

  const titular = {
    exportacao: new ExportarDadosDoTitular(dadosDoTitular),
    exclusao: new ExcluirContaDoTitular(dadosDoTitular, contas),
  };

  rotas.use('/eu', criarRotasDoTitular(titular));

  rotas.use('/carteiras/:carteiraId/simulacoes', criarRotasDeSimulacoes(montarCasosDeSimulacao(dependencias)));

  rotas.use('/carteiras', criarRotasDeCarteiras(new GerenciarCarteiras(repositorioDeCarteiras)));

  return rotas;
}

function montarCasosDeSimulacao(dependencias: Dependencias): CasosDeSimulacao {
  const { repositorioDeCarteiras, repositorioDeSimulacoes, motorDeCalculo } = dependencias;

  const carteiras = new ConsultarCarteira(repositorioDeCarteiras);

  return {
    simulacao: new SimularAporte(carteiras, motorDeCalculo, repositorioDeSimulacoes),
    historico: new ConsultarHistoricoDeSimulacoes(carteiras, repositorioDeSimulacoes),
  };
}
