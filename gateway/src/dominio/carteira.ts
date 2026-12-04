import { Ativo, montarAtivos } from './ativo';
import { AcessoNegado, DadosInvalidos } from './erros';
import { exigirSemCaracteresDeControle } from './texto';
import { UsuarioAutenticado } from './usuario';

const TAMANHO_MAXIMO_DO_NOME = 80;

export interface DadosDaCarteira {
  readonly nome: string;
  readonly ativos: readonly Ativo[];
}

export interface IdentificacaoDaCarteira {
  readonly id: string;
  readonly usuarioId: string;
}

export type Carteira = IdentificacaoDaCarteira & DadosDaCarteira;

export function montarCarteira({ id, usuarioId }: IdentificacaoDaCarteira, dados: DadosDaCarteira): Carteira {
  return { id, usuarioId, nome: normalizarNome(dados.nome), ativos: montarAtivos(dados.ativos) };
}

export function exigirDono(carteira: Carteira, usuario: UsuarioAutenticado): void {
  if (carteira.usuarioId !== usuario.id) {
    throw new AcessoNegado('Esta carteira pertence a outro usuário.');
  }
}

function normalizarNome(informado: string): string {
  const nome = informado.trim();

  if (nome.length === 0 || nome.length > TAMANHO_MAXIMO_DO_NOME) {
    throw new DadosInvalidos(`O nome da carteira deve ter de 1 a ${TAMANHO_MAXIMO_DO_NOME} caracteres.`);
  }

  exigirSemCaracteresDeControle(nome, 'O nome da carteira');

  return nome;
}
