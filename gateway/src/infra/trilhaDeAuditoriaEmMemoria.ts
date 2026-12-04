import { EventoDeAuditoria } from '../dominio/auditoria';

export interface EventoRegistrado extends EventoDeAuditoria {
  readonly registradaEm: Date;
}

export class TrilhaDeAuditoriaEmMemoria {
  private readonly registrados: EventoRegistrado[] = [];

  anotar(evento: EventoDeAuditoria): void {
    this.registrados.push({ ...evento, registradaEm: new Date() });
  }

  anonimizar(usuarioId: string): void {
    this.registrados.forEach((evento, posicao) => {
      if (evento.usuarioId === usuarioId) {
        this.registrados[posicao] = { ...evento, usuarioId: null };
      }
    });
  }

  eventos(): readonly EventoRegistrado[] {
    return [...this.registrados];
  }
}
