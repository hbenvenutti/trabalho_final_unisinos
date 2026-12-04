import { randomUUID } from 'node:crypto';

import { Ativo } from './ativo';
import { Carteira } from './carteira';
import { CalculoIndisponivel, DadosInvalidos } from './erros';

/** Identifica a regra do motor, para o histórico dizer com qual delas cada valor foi calculado. */
export const VERSAO_DO_ALGORITMO = 'maior-atraso-1';

const RECOMENDACAO_INCOERENTE = 'O cálculo devolveu uma resposta incoerente. Nada foi gravado.';

export interface AporteCalculado {
  readonly codigo: string;
  readonly aporteEmCentavos: number;
  readonly pesoAntesEmPontosBase: number;
  readonly pesoDepoisEmPontosBase: number;
}

export interface Calculo {
  readonly recomendacoes: readonly AporteCalculado[];
  /** Nulo quando não há aporte que leve a carteira aos pesos alvo sem venda. */
  readonly aporteMinimoParaEquilibrarEmCentavos: number | null;
}

// O peso alvo é guardado junto porque a carteira pode mudar depois da simulação.
export type Recomendacao = AporteCalculado & { readonly pesoAlvoEmPontosBase: number };

export interface Simulacao {
  readonly id: string;
  readonly carteiraId: string;
  readonly aporteEmCentavos: number;
  readonly aporteMinimoParaEquilibrarEmCentavos: number | null;
  readonly versaoDoAlgoritmo: string;
  readonly criadaEm: Date;
  readonly recomendacoes: readonly Recomendacao[];
}

export function exigirAporteValido(centavos: number): void {
  if (!Number.isSafeInteger(centavos) || centavos <= 0) {
    throw new DadosInvalidos('O aporte deve ser um número inteiro de centavos, maior que zero.');
  }
}

export function montarSimulacao(carteira: Carteira, aporteEmCentavos: number, calculo: Calculo): Simulacao {
  exigirMesmoTotal(calculo, aporteEmCentavos);

  return {
    id: randomUUID(),
    carteiraId: carteira.id,
    aporteEmCentavos,
    aporteMinimoParaEquilibrarEmCentavos: calculo.aporteMinimoParaEquilibrarEmCentavos,
    versaoDoAlgoritmo: VERSAO_DO_ALGORITMO,
    criadaEm: new Date(),
    recomendacoes: juntarPesosAlvo(carteira.ativos, calculo.recomendacoes),
  };
}

function exigirMesmoTotal({ recomendacoes }: Calculo, aporteEmCentavos: number): void {
  const total = recomendacoes.reduce((soma, recomendacao) => soma + recomendacao.aporteEmCentavos, 0);

  if (total !== aporteEmCentavos) {
    throw new CalculoIndisponivel(RECOMENDACAO_INCOERENTE);
  }
}

function juntarPesosAlvo(ativos: readonly Ativo[], calculados: readonly AporteCalculado[]): Recomendacao[] {
  if (calculados.length !== ativos.length) {
    throw new CalculoIndisponivel(RECOMENDACAO_INCOERENTE);
  }

  return ativos.map(({ codigo, pesoAlvoEmPontosBase }) => {
    const calculado = calculados.find((cada) => cada.codigo === codigo);

    if (!calculado) {
      throw new CalculoIndisponivel(RECOMENDACAO_INCOERENTE);
    }

    return { ...calculado, pesoAlvoEmPontosBase };
  });
}
