import { Simulacao } from '../dominio/simulacao';

export class SimulacoesEmMemoria {
  private guardadas: Simulacao[] = [];

  guardar(simulacao: Simulacao): void {
    this.guardadas.push(simulacao);
  }

  /** Da mais antiga para a mais recente, na ordem em que foram guardadas. */
  dasCarteiras(carteiraIds: readonly string[]): Simulacao[] {
    return this.guardadas.filter((simulacao) => carteiraIds.includes(simulacao.carteiraId));
  }

  apagarDaCarteira(carteiraId: string): void {
    this.guardadas = this.guardadas.filter((simulacao) => simulacao.carteiraId !== carteiraId);
  }
}
