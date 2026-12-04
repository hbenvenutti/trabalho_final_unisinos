import { ContasExcluidas } from '../aplicacao/portas';
import { ClienteRedis } from './limitadorNoRedis';

/** Guarda a conta só enquanto um token emitido antes da exclusão ainda pode valer. */
export class ContasExcluidasNoRedis implements ContasExcluidas {
  constructor(
    private readonly redis: ClienteRedis,
    private readonly prazoEmSegundos: number,
  ) {}

  async anotar(usuarioId: string): Promise<void> {
    await this.redis.set(chaveDe(usuarioId), 1, { expiration: { type: 'EX', value: this.prazoEmSegundos } });
  }

  async esquecer(usuarioId: string): Promise<void> {
    await this.redis.del(chaveDe(usuarioId));
  }

  async foiExcluida(usuarioId: string): Promise<boolean> {
    return (await this.redis.exists(chaveDe(usuarioId))) === 1;
  }
}

function chaveDe(usuarioId: string): string {
  return `conta-excluida:${usuarioId}`;
}
