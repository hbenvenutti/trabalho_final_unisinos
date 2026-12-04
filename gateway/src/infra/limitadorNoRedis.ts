import { createClient } from 'redis';

import { LimitadorDeRequisicoes, SituacaoDoLimite } from '../aplicacao/portas';

export type ClienteRedis = ReturnType<typeof createClient>;

export interface RegraDoLimite {
  readonly maximo: number;
  readonly janelaEmSegundos: number;
}

/** Janela fixa por usuário: o contador nasce com prazo de validade e some quando a janela termina. */
export class LimitadorNoRedis implements LimitadorDeRequisicoes {
  constructor(
    private readonly redis: ClienteRedis,
    private readonly regra: RegraDoLimite,
  ) {}

  async registrar(usuarioId: string): Promise<SituacaoDoLimite> {
    const chave = `limite:${usuarioId}`;

    // Os três comandos rodam numa transação: o contador nunca fica sem prazo de validade.
    const [, total, restante] = await this.redis
      .multi()
      .set(chave, 0, { condition: 'NX', expiration: { type: 'EX', value: this.regra.janelaEmSegundos } })
      .incr(chave)
      .ttl(chave)
      .exec();

    return { permitida: Number(total) <= this.regra.maximo, segundosParaLiberar: Math.max(Number(restante), 1) };
  }
}
