import type { User, UserManager } from 'oidc-client-ts';

import { FonteDeToken } from './fonteDeToken';
import { ProvedorDeIdentidade, Sessao } from './provedorDeIdentidade';

export type GerenciadorOidc = Pick<
  UserManager,
  'getUser' | 'signinRedirect' | 'signinRedirectCallback' | 'signinSilent' | 'signoutRedirect' | 'removeUser' | 'events'
>;

export interface Endereco {
  readonly consulta: string;
  limpar(): void;
}

export class ProvedorOidc implements ProvedorDeIdentidade, FonteDeToken {
  constructor(
    private readonly gerenciador: GerenciadorOidc,
    private readonly endereco: Endereco,
  ) {}

  async recuperarSessao(): Promise<Sessao | null> {
    if (ehRetornoDoLogin(this.endereco.consulta)) {
      return this.concluirLogin();
    }

    const usuario = await this.gerenciador.getUser();

    if (!usuario) {
      return null;
    }

    if (usuario.expired) {
      return this.renovar();
    }

    return montarSessao(usuario);
  }

  async obterToken(): Promise<string | null> {
    const usuario = await this.gerenciador.getUser();

    if (!usuario || usuario.expired) {
      return null;
    }

    return usuario.access_token;
  }

  entrar(): Promise<void> {
    return this.gerenciador.signinRedirect();
  }

  sair(): Promise<void> {
    return this.gerenciador.signoutRedirect();
  }

  descartarSessao(): Promise<void> {
    return this.gerenciador.removeUser();
  }

  // Enquanto a renovação automática funciona, o access token não chega a expirar.
  aoEncerrarSessao(aviso: () => void): void {
    this.gerenciador.events.addAccessTokenExpired(() => {
      void this.gerenciador.removeUser();

      aviso();
    });
  }

  private async concluirLogin(): Promise<Sessao> {
    try {
      return montarSessao(await this.gerenciador.signinRedirectCallback());
    } finally {
      this.endereco.limpar();
    }
  }

  private async renovar(): Promise<Sessao | null> {
    const renovado = await this.gerenciador.signinSilent().catch(() => null);

    if (!renovado) {
      await this.gerenciador.removeUser();

      return null;
    }

    return montarSessao(renovado);
  }
}

function ehRetornoDoLogin(consulta: string): boolean {
  const parametros = new URLSearchParams(consulta);

  return parametros.has('state') && (parametros.has('code') || parametros.has('error'));
}

function montarSessao({ profile }: User): Sessao {
  return { nomeDoUsuario: profile.name ?? profile.preferred_username ?? 'Investidor' };
}
