import { CampoDoAtivo, identificarCampo, RascunhoDeAtivo } from '../../carteiras/rascunho';
import { CampoDeTexto } from './CampoDeTexto';
import { ID_DO_ERRO_DA_SOMA, ID_DO_TEXTO_DA_SOMA } from './SomaDosPesos';

interface Propriedades {
  readonly indice: number;
  readonly ativo: RascunhoDeAtivo;
  readonly erros: ReadonlyMap<string, string>;
  readonly somaInvalida: boolean;
  readonly aoMudar: (campo: CampoDoAtivo, valor: string) => void;
  /** Ausente quando este é o único ativo: a carteira precisa de ao menos um. */
  readonly aoRemover?: () => void;
}

export function CamposDoAtivo({ indice, ativo, erros, somaInvalida, aoMudar, aoRemover }: Propriedades) {
  function propriedadesDe(campo: CampoDoAtivo) {
    const id = identificarCampo(indice, campo);

    return {
      id,
      erro: erros.get(id),
      value: ativo[campo],
      aoMudar: (valor: string) => aoMudar(campo, valor),
    };
  }

  const descricoesDoPeso = [ID_DO_TEXTO_DA_SOMA, ...(somaInvalida ? [ID_DO_ERRO_DA_SOMA] : [])];

  return (
    <fieldset className="ativo">
      <legend>Ativo {indice + 1}</legend>

      <div className="campos-do-ativo">
        <CampoDeTexto {...propriedadesDe('codigo')} rotulo="Código" autoCapitalize="characters" spellCheck={false} />

        <CampoDeTexto {...propriedadesDe('valor')} rotulo="Valor atual (R$)" inputMode="decimal" />

        <CampoDeTexto
          {...propriedadesDe('peso')}
          rotulo="Peso alvo (%)"
          inputMode="decimal"
          invalido={somaInvalida}
          descricoes={descricoesDoPeso}
        />
      </div>

      {aoRemover && (
        <button type="button" className="botao-secundario" onClick={aoRemover}>
          Remover ativo {indice + 1}
        </button>
      )}
    </fieldset>
  );
}
