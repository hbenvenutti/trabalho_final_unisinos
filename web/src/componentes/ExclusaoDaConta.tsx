import { useEffect, useRef, useState } from 'react';

import { usarDespacho, usarSeletor } from '../estado/loja';
import { excluirConta } from '../estado/meusDados';

export function ExclusaoDaConta() {
  const despachar = usarDespacho();
  const { excluindo, falhaDaExclusao } = usarSeletor((estado) => estado.meusDados);
  const [confirmando, setConfirmando] = useState(false);
  const [cancelou, setCancelou] = useState(false);
  const tituloDaConfirmacao = useRef<HTMLHeadingElement>(null);
  const botaoDePedir = useRef<HTMLButtonElement>(null);

  // O botão clicado some a cada passo, então o foco acompanha o que apareceu no lugar.
  useEffect(() => {
    if (confirmando) {
      tituloDaConfirmacao.current?.focus();
      return;
    }

    if (cancelou) {
      botaoDePedir.current?.focus();
    }
  }, [confirmando, cancelou]);

  function cancelar() {
    if (excluindo) {
      return;
    }

    setCancelou(true);
    setConfirmando(false);
  }

  return (
    <>
      <h2>Excluir a conta</h2>

      <p>Apaga a sua conta e as suas carteiras. O registro das operações é mantido sem identificar você.</p>

      {!confirmando && (
        <button ref={botaoDePedir} type="button" className="botao-secundario" onClick={() => setConfirmando(true)}>
          Excluir minha conta
        </button>
      )}

      {confirmando && (
        <div className="confirmacao">
          <h3 ref={tituloDaConfirmacao} tabIndex={-1}>
            Confirmar a exclusão
          </h3>

          <p>Não é possível desfazer. Se quiser uma cópia dos seus dados, baixe o arquivo antes.</p>

          {falhaDaExclusao && (
            <p role="alert" className="falha">
              {falhaDaExclusao}
            </p>
          )}

          <div className="acoes">
            <button
              type="button"
              className="botao-de-perigo"
              aria-disabled={excluindo}
              onClick={() => void despachar(excluirConta())}
            >
              Sim, excluir definitivamente
            </button>

            <button type="button" className="botao-secundario" aria-disabled={excluindo} onClick={cancelar}>
              Cancelar
            </button>
          </div>
        </div>
      )}
    </>
  );
}
