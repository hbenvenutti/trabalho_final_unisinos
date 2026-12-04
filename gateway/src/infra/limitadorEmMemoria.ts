import { LimitadorDeRequisicoes, SituacaoDoLimite } from '../aplicacao/portas';

/** Contagem sem janela de tempo, usada nos testes. */
export class LimitadorEmMemoria implements LimitadorDeRequisicoes {
  private readonly contagens = new Map<string, number>();

  constructor(private readonly maximo: number) {}

  async registrar(usuarioId: string): Promise<SituacaoDoLimite> {
    const total = (this.contagens.get(usuarioId) ?? 0) + 1;

    this.contagens.set(usuarioId, total);

    return { permitida: total <= this.maximo, segundosParaLiberar: 60 };
  }
}
