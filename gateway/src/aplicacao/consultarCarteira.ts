import { Carteira, exigirDono } from '../dominio/carteira';
import { RecursoNaoEncontrado } from '../dominio/erros';
import { UsuarioAutenticado } from '../dominio/usuario';
import { RepositorioDeCarteiras } from './portas';

export class ConsultarCarteira {
  constructor(private readonly carteiras: RepositorioDeCarteiras) {}

  async executar(usuario: UsuarioAutenticado, carteiraId: string): Promise<Carteira> {
    const carteira = await this.carteiras.buscarPorId(carteiraId);

    if (!carteira) {
      throw new RecursoNaoEncontrado('Carteira não encontrada.');
    }

    exigirDono(carteira, usuario);

    return carteira;
  }
}
