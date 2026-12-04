import { formatarDinheiro, formatarPercentual } from '../carteiras/numeros';
import { Recomendacao, Simulacao } from './simulacao';

const LISTA_EM_PORTUGUES = new Intl.ListFormat('pt-BR', { style: 'long', type: 'conjunction' });

const DATA_E_HORA = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

export function formatarDataEHora(dataEmIso: string): string {
  return DATA_E_HORA.format(new Date(dataEmIso));
}

/** Só os ativos que recebem: é o que a pessoa precisa ouvir primeiro. */
export function resumirRecomendacao({ recomendacoes }: Simulacao): string {
  const aportes = recomendacoes
    .filter((recomendacao) => recomendacao.aporteEmCentavos > 0)
    .map(({ aporteEmCentavos, codigo }) => `${formatarDinheiro(aporteEmCentavos)} em ${codigo}`);

  return `Simulação calculada. Aporte ${LISTA_EM_PORTUGUES.format(aportes)}.`;
}

export function descreverPesos({ codigo, ...pesos }: Recomendacao): string {
  const antes = formatarPercentual(pesos.pesoAntesEmPontosBase);

  const alvo = formatarPercentual(pesos.pesoAlvoEmPontosBase);

  const depois = formatarPercentual(pesos.pesoDepoisEmPontosBase);

  return `${codigo}: antes ${antes}, alvo ${alvo}, depois ${depois}.`;
}

export function explicarAporteMinimo(centavos: number | null): string {
  if (centavos === null) {
    return 'Não há aporte que leve a carteira exatamente aos pesos alvo sem venda, porque há valor em um ativo com peso alvo zero.';
  }

  if (centavos === 0) {
    return 'A carteira já estava nos pesos alvo antes deste aporte.';
  }

  return `Para chegar exatamente aos pesos alvo sem vender, o aporte mínimo é ${formatarDinheiro(centavos)}. É só uma referência: aportes menores são aceitos.`;
}
