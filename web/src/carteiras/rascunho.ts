import {
  Ativo,
  Carteira,
  DadosDaCarteira,
  PONTOS_BASE_DO_TOTAL,
  TAMANHO_MAXIMO_DO_CODIGO,
  TAMANHO_MAXIMO_DO_NOME,
} from './carteira';
import { formatarCentesimos, formatarPercentual, lerDinheiro, lerPercentual } from './numeros';

export const CAMPO_DO_NOME = 'nome';
export const CAMPO_DA_SOMA = 'soma-dos-pesos';

export type CampoDoAtivo = 'codigo' | 'valor' | 'peso';

/** O que está digitado no formulário, ainda como texto. */
export interface RascunhoDeAtivo {
  readonly chave: number;
  readonly codigo: string;
  readonly valor: string;
  readonly peso: string;
}

export interface Rascunho {
  readonly nome: string;
  readonly ativos: readonly RascunhoDeAtivo[];
}

export interface ErroDeCampo {
  readonly campo: string;
  readonly mensagem: string;
}

export interface Conferencia {
  readonly erros: readonly ErroDeCampo[];
  readonly dados: DadosDaCarteira | null;
}

export function criarRascunho(carteira?: Carteira): Rascunho {
  if (!carteira) {
    return { nome: '', ativos: [criarAtivoEmBranco(1)] };
  }

  return { nome: carteira.nome, ativos: carteira.ativos.map(paraRascunho) };
}

export function criarAtivoEmBranco(chave: number): RascunhoDeAtivo {
  return { chave, codigo: '', valor: '', peso: '' };
}

export function identificarCampo(indice: number, campo: CampoDoAtivo): string {
  return `ativo-${indice + 1}-${campo}`;
}

export function somarPesos(ativos: readonly RascunhoDeAtivo[]): number {
  return ativos.reduce((total, ativo) => total + (lerPercentual(ativo.peso) ?? 0), 0);
}

export function conferirRascunho(rascunho: Rascunho): Conferencia {
  const erros = [
    ...conferirNome(rascunho.nome),
    ...rascunho.ativos.flatMap((_ativo, indice) => conferirAtivo(rascunho.ativos, indice)),
    ...conferirSoma(rascunho.ativos),
  ];

  if (erros.length > 0) {
    return { erros, dados: null };
  }

  return { erros, dados: { nome: rascunho.nome.trim(), ativos: rascunho.ativos.map(paraAtivo) } };
}

function paraRascunho(ativo: Ativo, indice: number): RascunhoDeAtivo {
  return {
    chave: indice + 1,
    codigo: ativo.codigo,
    valor: formatarCentesimos(ativo.valorAtualEmCentavos),
    peso: formatarCentesimos(ativo.pesoAlvoEmPontosBase),
  };
}

// Só é chamada depois da conferência, quando os números já são legíveis.
function paraAtivo(rascunho: RascunhoDeAtivo): Ativo {
  return {
    codigo: normalizarCodigo(rascunho.codigo),
    valorAtualEmCentavos: lerDinheiro(rascunho.valor)!,
    pesoAlvoEmPontosBase: lerPercentual(rascunho.peso)!,
  };
}

function normalizarCodigo(codigo: string): string {
  return codigo.trim().toUpperCase();
}

function conferirNome(nome: string): ErroDeCampo[] {
  if (cabe(nome.trim(), TAMANHO_MAXIMO_DO_NOME)) {
    return [];
  }

  return [{ campo: CAMPO_DO_NOME, mensagem: `Informe um nome com até ${TAMANHO_MAXIMO_DO_NOME} caracteres.` }];
}

function cabe(texto: string, tamanhoMaximo: number): boolean {
  return texto.length > 0 && texto.length <= tamanhoMaximo;
}

function conferirAtivo(ativos: readonly RascunhoDeAtivo[], indice: number): ErroDeCampo[] {
  const ativo = ativos[indice];

  const mensagens: Record<CampoDoAtivo, string | null> = {
    codigo: conferirCodigo(ativos, indice),
    valor: lerDinheiro(ativo.valor) === null ? 'Informe o valor com vírgula nos centavos, como 1.234,56.' : null,
    peso: lerPercentual(ativo.peso) === null ? 'Informe um peso de 0 a 100, como 33,33.' : null,
  };

  return Object.entries(mensagens).flatMap(([campo, mensagem]) =>
    mensagem ? [{ campo: identificarCampo(indice, campo as CampoDoAtivo), mensagem }] : [],
  );
}

function conferirCodigo(ativos: readonly RascunhoDeAtivo[], indice: number): string | null {
  const codigo = normalizarCodigo(ativos[indice].codigo);

  if (!cabe(codigo, TAMANHO_MAXIMO_DO_CODIGO)) {
    return `Informe um código com até ${TAMANHO_MAXIMO_DO_CODIGO} caracteres.`;
  }

  const primeiro = ativos.findIndex((outro) => normalizarCodigo(outro.codigo) === codigo);

  return primeiro < indice ? `O código ${codigo} já foi informado no ativo ${primeiro + 1}.` : null;
}

// A soma só é cobrada quando cada peso é legível; antes disso o erro está no próprio campo.
function conferirSoma(ativos: readonly RascunhoDeAtivo[]): ErroDeCampo[] {
  const soma = somarPesos(ativos);

  if (soma === PONTOS_BASE_DO_TOTAL || ativos.some((ativo) => lerPercentual(ativo.peso) === null)) {
    return [];
  }

  const mensagem = `Os pesos alvo devem somar 100%; a soma atual é ${formatarPercentual(soma)}.`;

  return [{ campo: CAMPO_DA_SOMA, mensagem }];
}
