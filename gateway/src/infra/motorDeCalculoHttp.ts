import { z } from 'zod';

import { MotorDeCalculo } from '../aplicacao/portas';
import { Ativo } from '../dominio/ativo';
import { CalculoIndisponivel, DadosInvalidos } from '../dominio/erros';
import { Calculo } from '../dominio/simulacao';

const ENTRADA_RECUSADA = 422;
const PRAZO_EM_MS = 5000;

const FALHA = 'O cálculo não está disponível agora. Nada foi gravado; tente de novo em instantes.';

export type Chamar = (endereco: string, pedido: RequestInit) => Promise<Response>;

const inteiro = z.number().int();

const respostaDoMotor = z.object({
  aporte_minimo_para_equilibrar_em_centavos: inteiro.nonnegative().nullable(),
  recomendacoes: z.array(
    z.object({
      codigo: z.string(),
      aporte_em_centavos: inteiro.nonnegative(),
      peso_antes_em_pontos_base: inteiro.nonnegative(),
      peso_depois_em_pontos_base: inteiro.nonnegative(),
    }),
  ),
});

export class MotorDeCalculoHttp implements MotorDeCalculo {
  constructor(
    private readonly endereco: string,
    private readonly chamar: Chamar = fetch,
  ) {}

  async calcular(ativos: readonly Ativo[], aporteEmCentavos: number): Promise<Calculo> {
    const resposta = await this.pedir(montarPedido(ativos, aporteEmCentavos));

    const corpo: unknown = await resposta.json().catch(() => null);

    if (resposta.status === ENTRADA_RECUSADA) {
      throw new DadosInvalidos((corpo as { mensagem?: string } | null)?.mensagem ?? FALHA);
    }

    if (!resposta.ok) {
      throw falhar(`resposta ${resposta.status}`);
    }

    return traduzir(corpo);
  }

  private async pedir(pedido: object): Promise<Response> {
    try {
      return await this.chamar(`${this.endereco}/rebalanceamentos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pedido),
        signal: AbortSignal.timeout(PRAZO_EM_MS),
      });
    } catch (erro) {
      throw falhar(erro);
    }
  }
}

function montarPedido(ativos: readonly Ativo[], aporteEmCentavos: number) {
  return {
    aporte_em_centavos: aporteEmCentavos,
    posicoes: ativos.map((ativo) => ({
      codigo: ativo.codigo,
      valor_atual_em_centavos: ativo.valorAtualEmCentavos,
      peso_alvo_em_pontos_base: ativo.pesoAlvoEmPontosBase,
    })),
  };
}

function traduzir(corpo: unknown): Calculo {
  const leitura = respostaDoMotor.safeParse(corpo);

  if (!leitura.success) {
    throw falhar(leitura.error);
  }

  return {
    aporteMinimoParaEquilibrarEmCentavos: leitura.data.aporte_minimo_para_equilibrar_em_centavos,
    recomendacoes: leitura.data.recomendacoes.map((recomendacao) => ({
      codigo: recomendacao.codigo,
      aporteEmCentavos: recomendacao.aporte_em_centavos,
      pesoAntesEmPontosBase: recomendacao.peso_antes_em_pontos_base,
      pesoDepoisEmPontosBase: recomendacao.peso_depois_em_pontos_base,
    })),
  };
}

// O motivo vai para o log; a pessoa recebe só a mensagem.
function falhar(motivo: unknown): CalculoIndisponivel {
  console.error('Motor de cálculo:', motivo);

  return new CalculoIndisponivel(FALHA);
}
