import { randomUUID } from 'node:crypto';

import { registrarSobreCarteira } from '../dominio/auditoria';
import { Carteira, DadosDaCarteira, montarCarteira } from '../dominio/carteira';
import { UsuarioAutenticado } from '../dominio/usuario';
import { ConsultarCarteira } from './consultarCarteira';
import { RepositorioDeCarteiras } from './portas';

export class GerenciarCarteiras {
  private readonly consulta: ConsultarCarteira;

  constructor(private readonly carteiras: RepositorioDeCarteiras) {
    this.consulta = new ConsultarCarteira(carteiras);
  }

  listar(usuario: UsuarioAutenticado): Promise<Carteira[]> {
    return this.carteiras.listarDoUsuario(usuario.id);
  }

  consultar(usuario: UsuarioAutenticado, carteiraId: string): Promise<Carteira> {
    return this.consulta.executar(usuario, carteiraId);
  }

  async criar(usuario: UsuarioAutenticado, dados: DadosDaCarteira): Promise<Carteira> {
    const carteira = montarCarteira({ id: randomUUID(), usuarioId: usuario.id }, dados);

    await this.carteiras.criar(carteira, registrarSobreCarteira('carteira.criada', carteira));

    return carteira;
  }

  async alterar(usuario: UsuarioAutenticado, carteiraId: string, dados: DadosDaCarteira): Promise<Carteira> {
    const atual = await this.consultar(usuario, carteiraId);

    const carteira = montarCarteira(atual, dados);

    await this.carteiras.atualizar(carteira, registrarSobreCarteira('carteira.alterada', carteira));

    return carteira;
  }

  async excluir(usuario: UsuarioAutenticado, carteiraId: string): Promise<void> {
    const carteira = await this.consultar(usuario, carteiraId);

    await this.carteiras.remover(carteira.id, registrarSobreCarteira('carteira.excluida', carteira));
  }
}
