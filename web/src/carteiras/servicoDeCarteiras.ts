import { Carteira, DadosDaCarteira } from './carteira';

export interface ServicoDeCarteiras {
  listar(): Promise<Carteira[]>;
  criar(dados: DadosDaCarteira): Promise<Carteira>;
  alterar(carteiraId: string, dados: DadosDaCarteira): Promise<Carteira>;
}
