import { FormEvent, useState } from 'react';

import { lerDinheiro } from '../../carteiras/numeros';
import { usarDespacho, usarSeletor } from '../../estado/loja';
import { simularAporte } from '../../estado/simulacoes';
import { CampoDeTexto } from '../carteiras/CampoDeTexto';

const ID_DO_CAMPO = 'aporte';
const ERRO_DO_APORTE = 'Informe um valor maior que zero, como 1.234,56.';

export function FormularioDeAporte({ carteiraId }: { carteiraId: string }) {
  const despachar = usarDespacho();
  const calculando = usarSeletor((estado) => estado.simulacoes.calculando);
  const [texto, setTexto] = useState('');
  const [erro, setErro] = useState<string>();

  function enviar(evento: FormEvent) {
    evento.preventDefault();

    const aporteEmCentavos = lerDinheiro(texto);

    if (!aporteEmCentavos) {
      setErro(ERRO_DO_APORTE);
      document.getElementById(ID_DO_CAMPO)?.focus();

      return;
    }

    setErro(undefined);

    void despachar(simularAporte({ carteiraId, aporteEmCentavos }));
  }

  return (
    <form noValidate className="formulario-de-aporte" onSubmit={enviar}>
      <CampoDeTexto
        id={ID_DO_CAMPO}
        rotulo="Aporte (R$)"
        inputMode="decimal"
        value={texto}
        erro={erro}
        aoMudar={setTexto}
      />

      {/* Continua focalizável durante o cálculo; o envio repetido é barrado no estado. */}
      <button type="submit" className="botao-principal" aria-disabled={calculando || undefined}>
        Calcular
      </button>
    </form>
  );
}
