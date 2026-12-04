import { registrarExclusaoDeConta } from '../dominio/auditoria';
import { UsuarioAutenticado } from '../dominio/usuario';
import { ContasExcluidas, DadosDoTitular, ProvedorDeContas } from './portas';

export interface ContasDoTitular {
  readonly provedor: ProvedorDeContas;
  readonly excluidas: ContasExcluidas;
}

export class ExcluirContaDoTitular {
  constructor(
    private readonly dados: DadosDoTitular,
    private readonly contas: ContasDoTitular,
  ) {}

  async executar({ id }: UsuarioAutenticado): Promise<void> {
    // A anotação vem antes, para o token já ser recusado enquanto os dados são apagados.
    await this.contas.excluidas.anotar(id);

    try {
      await this.dados.eliminar(id, registrarExclusaoDeConta(), () => this.contas.provedor.remover(id));
    } catch (erro) {
      await this.contas.excluidas.esquecer(id);

      throw erro;
    }
  }
}
