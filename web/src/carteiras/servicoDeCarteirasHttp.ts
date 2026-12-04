import { ClienteDaApi } from '../api/clienteDaApi';
import { Carteira, DadosDaCarteira } from './carteira';
import { ServicoDeCarteiras } from './servicoDeCarteiras';

const ROTA = '/api/carteiras';

export class ServicoDeCarteirasHttp implements ServicoDeCarteiras {
  constructor(private readonly api: ClienteDaApi) {}

  listar(): Promise<Carteira[]> {
    return this.api.pedir<Carteira[]>('GET', ROTA);
  }

  criar(dados: DadosDaCarteira): Promise<Carteira> {
    return this.api.pedir<Carteira>('POST', ROTA, dados);
  }

  alterar(carteiraId: string, dados: DadosDaCarteira): Promise<Carteira> {
    return this.api.pedir<Carteira>('PUT', `${ROTA}/${encodeURIComponent(carteiraId)}`, dados);
  }
}
