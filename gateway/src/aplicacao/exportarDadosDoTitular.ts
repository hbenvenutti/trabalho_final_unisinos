import { registrarExportacao } from '../dominio/auditoria';
import { ContaDoUsuario, UsuarioAutenticado } from '../dominio/usuario';
import { DadosDoTitular, DadosGuardados } from './portas';

export interface ExportacaoDosDados extends Omit<DadosGuardados, 'primeiroRegistroEm'> {
  readonly geradoEm: Date;
  readonly conta: ContaDoUsuario & { readonly identificador: string; readonly primeiroRegistroEm: Date | null };
}

export class ExportarDadosDoTitular {
  constructor(private readonly dados: DadosDoTitular) {}

  async executar(usuario: UsuarioAutenticado): Promise<ExportacaoDosDados> {
    const evento = registrarExportacao(usuario.id);

    const { primeiroRegistroEm, carteiras, simulacoes, auditoria } = await this.dados.reunir(evento);

    return {
      geradoEm: new Date(),
      conta: { identificador: usuario.id, ...usuario.conta, primeiroRegistroEm },
      carteiras,
      simulacoes,
      auditoria,
    };
  }
}
