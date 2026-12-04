/** Dados de conta que o provedor de identidade informa no token; a aplicação não os guarda. */
export interface ContaDoUsuario {
  readonly nomeDeUsuario?: string;
  readonly nome?: string;
  readonly email?: string;
}

export interface UsuarioAutenticado {
  readonly id: string;
  readonly conta?: ContaDoUsuario;
}
