/** Separada do provedor de identidade: só quem chama a API precisa do access token. */
export interface FonteDeToken {
  obterToken(): Promise<string | null>;
}
