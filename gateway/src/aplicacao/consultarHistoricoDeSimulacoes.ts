import { Simulacao } from '../dominio/simulacao';
import { UsuarioAutenticado } from '../dominio/usuario';
import { ConsultarCarteira } from './consultarCarteira';
import { RepositorioDeSimulacoes } from './portas';

export class ConsultarHistoricoDeSimulacoes {
  constructor(
    private readonly carteiras: ConsultarCarteira,
    private readonly simulacoes: RepositorioDeSimulacoes,
  ) {}

  async executar(usuario: UsuarioAutenticado, carteiraId: string): Promise<Simulacao[]> {
    const carteira = await this.carteiras.executar(usuario, carteiraId);

    return this.simulacoes.listarDaCarteira(carteira.id);
  }
}
