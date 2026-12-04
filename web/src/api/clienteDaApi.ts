import { FonteDeToken } from '../autenticacao/fonteDeToken';

const NAO_AUTENTICADO = 401;

const SESSAO_INVALIDA = 'Sua sessão não é mais válida. Saia e entre novamente.';
const SEM_CONEXAO = 'Não foi possível falar com o serviço. Confira a conexão.';
const RESPOSTA_INESPERADA = 'O serviço não respondeu como esperado. Tente de novo em instantes.';

export type Buscar = (rota: string, opcoes: RequestInit) => Promise<Response>;

export class ClienteDaApi {
  constructor(
    private readonly buscar: Buscar,
    private readonly tokens: FonteDeToken,
  ) {}

  async pedir<Resultado>(metodo: string, rota: string, dados?: object): Promise<Resultado> {
    const resposta = await this.chamar(metodo, rota, dados);

    const corpo = await lerCorpo(resposta);

    if (corpo === null) {
      throw new Error(RESPOSTA_INESPERADA);
    }

    return corpo as Resultado;
  }

  /** Para os pedidos cuja resposta de sucesso não tem corpo. */
  async enviar(metodo: string, rota: string): Promise<void> {
    await this.chamar(metodo, rota);
  }

  private async chamar(metodo: string, rota: string, dados?: object): Promise<Response> {
    const opcoes = await this.montarOpcoes(metodo, dados);

    const resposta = await this.buscar(rota, opcoes).catch(() => {
      throw new Error(SEM_CONEXAO);
    });

    if (!resposta.ok) {
      throw new Error(explicarFalha(resposta.status, await lerCorpo(resposta)));
    }

    return resposta;
  }

  private async montarOpcoes(metodo: string, dados?: object): Promise<RequestInit> {
    const token = await this.tokens.obterToken();

    if (!token) {
      throw new Error(SESSAO_INVALIDA);
    }

    const autorizacao = { Authorization: `Bearer ${token}` };

    if (!dados) {
      return { method: metodo, headers: autorizacao };
    }

    const cabecalhos = { ...autorizacao, 'Content-Type': 'application/json' };

    return { method: metodo, headers: cabecalhos, body: JSON.stringify(dados) };
  }
}

function lerCorpo(resposta: Response): Promise<unknown> {
  return resposta.json().catch(() => null);
}

/** As mensagens do gateway para erros do pedido já são escritas para o usuário. */
function explicarFalha(situacao: number, corpo: unknown): string {
  if (situacao === NAO_AUTENTICADO) {
    return SESSAO_INVALIDA;
  }

  const { mensagem } = (corpo ?? {}) as { mensagem?: string };

  if (situacao >= 500 || !mensagem) {
    return RESPOSTA_INESPERADA;
  }

  return mensagem;
}
