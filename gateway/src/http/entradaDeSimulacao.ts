import { z } from 'zod';

import { DadosInvalidos } from '../dominio/erros';

/** Confere só o formato; as regras do aporte ficam no domínio. */
const formato = z.object({ aporteEmCentavos: z.number() });

export function lerAporte(corpo: unknown): number {
  const leitura = formato.safeParse(corpo ?? {});

  if (!leitura.success) {
    throw new DadosInvalidos('Campos ausentes ou com formato inválido: aporteEmCentavos.');
  }

  return leitura.data.aporteEmCentavos;
}
