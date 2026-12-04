import { ProvedorDeContas } from '../aplicacao/portas';
import { IdentidadeIndisponivel } from '../dominio/erros';

const NAO_ENCONTRADO = 404;
const PRAZO_EM_MS = 5000;

const FALHA = 'Não foi possível remover a conta agora. Nada foi apagado; tente de novo em instantes.';

export type Chamar = (endereco: string, pedido: RequestInit) => Promise<Response>;

export interface ConfiguracaoDoKeycloak {
  readonly endereco: string;
  readonly realm: string;
  readonly cliente: string;
  readonly segredo: string;
}

/** Usa a conta de serviço do gateway, que no realm tem só o papel de gerenciar usuários. */
export class ContasNoKeycloak implements ProvedorDeContas {
  constructor(
    private readonly configuracao: ConfiguracaoDoKeycloak,
    private readonly chamar: Chamar = fetch,
  ) {}

  async remover(usuarioId: string): Promise<void> {
    const token = await this.obterTokenDeServico();

    const { endereco, realm } = this.configuracao;

    const resposta = await this.pedir(`${endereco}/admin/realms/${realm}/users/${encodeURIComponent(usuarioId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });

    // Quem já não existe está removido; assim uma exclusão interrompida pode ser repetida.
    if (!resposta.ok && resposta.status !== NAO_ENCONTRADO) {
      throw falhar(`remoção recusada com ${resposta.status}`);
    }
  }

  private async obterTokenDeServico(): Promise<string> {
    const { endereco, realm, cliente, segredo } = this.configuracao;

    const resposta = await this.pedir(`${endereco}/realms/${realm}/protocol/openid-connect/token`, {
      method: 'POST',
      body: new URLSearchParams({ grant_type: 'client_credentials', client_id: cliente, client_secret: segredo }),
    });

    if (!resposta.ok) {
      throw falhar(`token de serviço recusado com ${resposta.status}`);
    }

    const { access_token: token } = (await resposta.json()) as { access_token?: string };

    if (!token) {
      throw falhar('resposta sem token de serviço');
    }

    return token;
  }

  private async pedir(endereco: string, pedido: RequestInit): Promise<Response> {
    try {
      return await this.chamar(endereco, { ...pedido, signal: AbortSignal.timeout(PRAZO_EM_MS) });
    } catch (erro) {
      throw falhar(erro);
    }
  }
}

// O motivo vai para o log; a pessoa recebe só a mensagem.
function falhar(motivo: unknown): IdentidadeIndisponivel {
  console.error('Keycloak:', motivo);

  return new IdentidadeIndisponivel(FALHA);
}
