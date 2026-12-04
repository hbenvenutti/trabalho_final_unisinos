import { ClienteDaApi } from '../api/clienteDaApi';
import { ServicoDoTitular } from './servicoDoTitular';

export class ServicoDoTitularHttp implements ServicoDoTitular {
  constructor(private readonly api: ClienteDaApi) {}

  exportar(): Promise<unknown> {
    return this.api.pedir('GET', '/api/eu/exportacao');
  }

  excluirConta(): Promise<void> {
    return this.api.enviar('DELETE', '/api/eu');
  }
}
