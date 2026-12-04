export interface Recomendacao {
  readonly codigo: string;
  readonly aporteEmCentavos: number;
  readonly pesoAlvoEmPontosBase: number;
  readonly pesoAntesEmPontosBase: number;
  readonly pesoDepoisEmPontosBase: number;
}

export interface Simulacao {
  readonly id: string;
  readonly carteiraId: string;
  readonly aporteEmCentavos: number;
  /** Nulo quando não há aporte que leve a carteira aos pesos alvo sem venda. */
  readonly aporteMinimoParaEquilibrarEmCentavos: number | null;
  readonly criadaEm: string;
  readonly recomendacoes: Recomendacao[];
}
