export interface Ativo {
  readonly codigo: string;
  readonly valorAtualEmCentavos: number;
  readonly pesoAlvoEmPontosBase: number;
}

export interface DadosDaCarteira {
  readonly nome: string;
  readonly ativos: Ativo[];
}

export interface Carteira extends DadosDaCarteira {
  readonly id: string;
}

// Os mesmos limites do gateway, que continua sendo quem decide se os dados são aceitos.
export const TAMANHO_MAXIMO_DO_NOME = 80;
export const TAMANHO_MAXIMO_DO_CODIGO = 12;
export const PONTOS_BASE_DO_TOTAL = 10_000;
