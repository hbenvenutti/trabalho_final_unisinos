import { DadosInvalidos } from './erros';

const CARACTERES_DE_CONTROLE = /\p{Cc}/u;

export function exigirSemCaracteresDeControle(texto: string, campo: string): void {
  if (CARACTERES_DE_CONTROLE.test(texto)) {
    throw new DadosInvalidos(`${campo} não pode ter caracteres de controle.`);
  }
}
