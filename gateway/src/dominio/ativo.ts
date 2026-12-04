import { DadosInvalidos } from './erros';
import { exigirSemCaracteresDeControle } from './texto';

const TAMANHO_MAXIMO_DO_CODIGO = 12;
const PONTOS_BASE_DO_TOTAL = 10_000;

export interface Ativo {
  readonly codigo: string;
  readonly valorAtualEmCentavos: number;
  readonly pesoAlvoEmPontosBase: number;
}

export function montarAtivos(informados: readonly Ativo[]): Ativo[] {
  if (informados.length === 0) {
    throw new DadosInvalidos('A carteira precisa ter ao menos um ativo.');
  }

  const ativos = informados.map(montarAtivo);

  exigirCodigosUnicos(ativos);

  exigirPesosCompletos(ativos);

  return ativos;
}

function montarAtivo(informado: Ativo): Ativo {
  const codigo = informado.codigo.trim().toUpperCase();

  if (codigo.length === 0 || codigo.length > TAMANHO_MAXIMO_DO_CODIGO) {
    throw new DadosInvalidos(`O código do ativo deve ter de 1 a ${TAMANHO_MAXIMO_DO_CODIGO} caracteres.`);
  }

  exigirSemCaracteresDeControle(codigo, 'O código do ativo');

  exigirValorValido(informado.valorAtualEmCentavos, codigo);

  exigirPesoValido(informado.pesoAlvoEmPontosBase, codigo);

  return { ...informado, codigo };
}

function exigirValorValido(centavos: number, codigo: string): void {
  if (!Number.isSafeInteger(centavos) || centavos < 0) {
    throw new DadosInvalidos(`O valor atual de ${codigo} deve ser um número inteiro de centavos, sem sinal negativo.`);
  }
}

function exigirPesoValido(pontosBase: number, codigo: string): void {
  if (!Number.isInteger(pontosBase) || pontosBase < 0 || pontosBase > PONTOS_BASE_DO_TOTAL) {
    throw new DadosInvalidos(`O peso alvo de ${codigo} deve estar entre 0% e 100%, em pontos base inteiros.`);
  }
}

function exigirCodigosUnicos(ativos: readonly Ativo[]): void {
  const codigos = new Set(ativos.map((ativo) => ativo.codigo));

  if (codigos.size !== ativos.length) {
    throw new DadosInvalidos('Há código de ativo repetido na carteira.');
  }
}

function exigirPesosCompletos(ativos: readonly Ativo[]): void {
  const soma = ativos.reduce((total, ativo) => total + ativo.pesoAlvoEmPontosBase, 0);

  if (soma !== PONTOS_BASE_DO_TOTAL) {
    throw new DadosInvalidos(`Os pesos alvo devem somar 100%; a soma informada é ${formatarPercentual(soma)}.`);
  }
}

function formatarPercentual(pontosBase: number): string {
  return `${(pontosBase / 100).toFixed(2).replace('.', ',')}%`;
}
