import { ContasExcluidas } from '../aplicacao/portas';

/** Sem prazo de validade, usada nos testes. */
export class ContasExcluidasEmMemoria implements ContasExcluidas {
  private readonly excluidas = new Set<string>();

  async anotar(usuarioId: string): Promise<void> {
    this.excluidas.add(usuarioId);
  }

  async esquecer(usuarioId: string): Promise<void> {
    this.excluidas.delete(usuarioId);
  }

  async foiExcluida(usuarioId: string): Promise<boolean> {
    return this.excluidas.has(usuarioId);
  }
}
