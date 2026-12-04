export interface Sessao {
  readonly nomeDoUsuario: string;
}

/** Os tokens ficam com o provedor; a interface e o estado conhecem só os dados de exibição. */
export interface ProvedorDeIdentidade {
  recuperarSessao(): Promise<Sessao | null>;
  entrar(): Promise<void>;
  sair(): Promise<void>;
  /** Esquece os tokens sem passar pelo provedor, para quando a conta já não existe nele. */
  descartarSessao(): Promise<void>;
  aoEncerrarSessao(aviso: () => void): void;
}
