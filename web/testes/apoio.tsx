import { render } from '@testing-library/react';
import { Provider } from 'react-redux';

import { ProvedorDeIdentidade, Sessao } from '../src/autenticacao/provedorDeIdentidade';
import { Carteira, DadosDaCarteira } from '../src/carteiras/carteira';
import { ServicoDeCarteiras } from '../src/carteiras/servicoDeCarteiras';
import { Aplicacao } from '../src/componentes/Aplicacao';
import { criarLoja } from '../src/estado/loja';
import { iniciarSessao } from '../src/estado/sessao';
import { ServicoDeSimulacoes } from '../src/simulacoes/servicoDeSimulacoes';
import { Simulacao } from '../src/simulacoes/simulacao';

export const SESSAO: Sessao = { nomeDoUsuario: 'Investidor Demonstração' };

export const CARTEIRA: Carteira = {
  id: 'carteira-1',
  nome: 'Aposentadoria',
  ativos: [
    { codigo: 'BOVA11', valorAtualEmCentavos: 150050, pesoAlvoEmPontosBase: 6000 },
    { codigo: 'IVVB11', valorAtualEmCentavos: 100000, pesoAlvoEmPontosBase: 4000 },
  ],
};

export class ServicoFalso implements ServicoDeCarteiras {
  readonly listar = jest.fn<Promise<Carteira[]>, []>();
  readonly criar = jest.fn<Promise<Carteira>, [DadosDaCarteira]>(async (dados) => ({ id: 'carteira-nova', ...dados }));
  readonly alterar = jest.fn<Promise<Carteira>, [string, DadosDaCarteira]>(async (id, dados) => ({ id, ...dados }));

  constructor(carteiras: Carteira[] = []) {
    this.listar.mockResolvedValue(carteiras);
  }
}

function recomendacao(codigo: string, aporteEmCentavos: number, antes: number, depois: number) {
  return {
    codigo,
    aporteEmCentavos,
    pesoAlvoEmPontosBase: 5000,
    pesoAntesEmPontosBase: antes,
    pesoDepoisEmPontosBase: depois,
  };
}

export const SIMULACAO: Simulacao = {
  id: 'simulacao-nova',
  carteiraId: CARTEIRA.id,
  aporteEmCentavos: 10000,
  aporteMinimoParaEquilibrarEmCentavos: 75000,
  criadaEm: '2026-11-30T12:00:00.000Z',
  recomendacoes: [recomendacao('BOVA11', 8500, 4000, 4409), recomendacao('IVVB11', 1500, 6000, 5591)],
};

export class SimulacoesFalsas implements ServicoDeSimulacoes {
  readonly listar = jest.fn<Promise<Simulacao[]>, [string]>();
  readonly simular = jest.fn<Promise<Simulacao>, [string, number]>(async () => SIMULACAO);

  constructor(historico: Simulacao[] = []) {
    this.listar.mockResolvedValue(historico);
  }
}

export class TitularFalso {
  readonly exportar = jest.fn<Promise<unknown>, []>();
  readonly excluirConta = jest.fn<Promise<void>, []>(async () => undefined);
  readonly salvarArquivo = jest.fn<void, [string, string]>();

  constructor(dados: unknown = {}) {
    this.exportar.mockResolvedValue(dados);
  }
}

export class ProvedorFalso implements ProvedorDeIdentidade {
  readonly recuperarSessao = jest.fn<Promise<Sessao | null>, []>();
  readonly entrar = jest.fn<Promise<void>, []>(async () => undefined);
  readonly sair = jest.fn<Promise<void>, []>(async () => undefined);
  readonly descartarSessao = jest.fn<Promise<void>, []>(async () => undefined);

  private aviso: () => void = () => undefined;

  constructor(sessao: Sessao | null = null) {
    this.recuperarSessao.mockResolvedValue(sessao);
  }

  aoEncerrarSessao(aviso: () => void): void {
    this.aviso = aviso;
  }

  encerrarSessao(): void {
    this.aviso();
  }
}

export function abrirAplicacao(
  provedor: ProvedorFalso,
  servico = new ServicoFalso(),
  titular = new TitularFalso(),
  simulacoes = new SimulacoesFalsas(),
) {
  const loja = criarLoja({ provedor, carteiras: servico, simulacoes, titular, salvarArquivo: titular.salvarArquivo });

  const tela = render(
    <Provider store={loja}>
      <Aplicacao />
    </Provider>,
  );

  void loja.dispatch(iniciarSessao());

  return { ...tela, loja };
}
