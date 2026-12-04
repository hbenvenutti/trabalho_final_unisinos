import { formatarPercentual } from '../../carteiras/numeros';
import { RascunhoDeAtivo, somarPesos } from '../../carteiras/rascunho';

export const ID_DO_TEXTO_DA_SOMA = 'texto-da-soma';
export const ID_DO_ERRO_DA_SOMA = 'erro-da-soma';

interface Propriedades {
  readonly ativos: readonly RascunhoDeAtivo[];
  readonly erro?: string;
}

export function SomaDosPesos({ ativos, erro }: Propriedades) {
  return (
    <>
      <p id={ID_DO_TEXTO_DA_SOMA}>Soma dos pesos alvo: {formatarPercentual(somarPesos(ativos))}</p>

      {erro && (
        <p id={ID_DO_ERRO_DA_SOMA} className="erro-do-campo">
          {erro}
        </p>
      )}
    </>
  );
}
