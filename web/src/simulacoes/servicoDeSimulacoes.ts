import { Simulacao } from './simulacao';

export interface ServicoDeSimulacoes {
  /** Da mais recente para a mais antiga. */
  listar(carteiraId: string): Promise<Simulacao[]>;
  simular(carteiraId: string, aporteEmCentavos: number): Promise<Simulacao>;
}
