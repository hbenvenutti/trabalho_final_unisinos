import { PONTOS_BASE_DO_TOTAL } from './carteira';

// O ponto só separa milhares, para "1234.56" não ser lido como outro valor.
const FORMATO_DE_DINHEIRO = /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/;
const FORMATO_DE_PERCENTUAL = /^(\d{1,3})(?:,(\d{1,2}))?$/;
export const PONTOS_BASE_POR_CENTO = 100;
const INICIO_DE_CADA_MILHAR = /\B(?=(\d{3})+(?!\d))/g;

export function lerDinheiro(texto: string): number | null {
  return lerEmCentesimos(texto, FORMATO_DE_DINHEIRO);
}

export function lerPercentual(texto: string): number | null {
  const pontosBase = lerEmCentesimos(texto, FORMATO_DE_PERCENTUAL);

  if (pontosBase === null || pontosBase > PONTOS_BASE_DO_TOTAL) {
    return null;
  }

  return pontosBase;
}

export function formatarCentesimos(centesimos: number): string {
  const inteiros = String(Math.trunc(centesimos / 100)).replace(INICIO_DE_CADA_MILHAR, '.');

  const fracao = String(centesimos % 100).padStart(2, '0');

  return `${inteiros},${fracao}`;
}

export function formatarDinheiro(centavos: number): string {
  return `R$\u00A0${formatarCentesimos(centavos)}`;
}

export function formatarPercentual(pontosBase: number): string {
  return `${formatarCentesimos(pontosBase)}%`;
}

// A conta é feita com inteiros, sem passar por número de ponto flutuante.
function lerEmCentesimos(texto: string, formato: RegExp): number | null {
  const partes = formato.exec(texto.trim());

  if (!partes) {
    return null;
  }

  const [, inteiros, fracao = ''] = partes;

  const centesimos = Number(`${inteiros.replaceAll('.', '')}${fracao.padEnd(2, '0')}`);

  return Number.isSafeInteger(centesimos) ? centesimos : null;
}
