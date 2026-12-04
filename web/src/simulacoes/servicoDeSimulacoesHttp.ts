import { ClienteDaApi } from '../api/clienteDaApi';
import { ServicoDeSimulacoes } from './servicoDeSimulacoes';
import { Simulacao } from './simulacao';

export class ServicoDeSimulacoesHttp implements ServicoDeSimulacoes {
  constructor(private readonly api: ClienteDaApi) {}

  listar(carteiraId: string): Promise<Simulacao[]> {
    return this.api.pedir<Simulacao[]>('GET', rotaDaCarteira(carteiraId));
  }

  simular(carteiraId: string, aporteEmCentavos: number): Promise<Simulacao> {
    return this.api.pedir<Simulacao>('POST', rotaDaCarteira(carteiraId), { aporteEmCentavos });
  }
}

function rotaDaCarteira(carteiraId: string): string {
  return `/api/carteiras/${encodeURIComponent(carteiraId)}/simulacoes`;
}
