import { z } from 'zod';

import { DadosDaCarteira } from '../dominio/carteira';
import { DadosInvalidos } from '../dominio/erros';

/** Confere só o formato; as regras de negócio ficam no domínio. */
const formato = z.object({
  nome: z.string(),
  ativos: z.array(
    z.object({
      codigo: z.string(),
      valorAtualEmCentavos: z.number(),
      pesoAlvoEmPontosBase: z.number(),
    }),
  ),
});

export function lerDadosDaCarteira(corpo: unknown): DadosDaCarteira {
  const leitura = formato.safeParse(corpo ?? {});

  if (!leitura.success) {
    const campos = new Set(leitura.error.issues.map((problema) => problema.path.join('.') || 'corpo'));

    throw new DadosInvalidos(`Campos ausentes ou com formato inválido: ${[...campos].join(', ')}.`);
  }

  return leitura.data;
}
