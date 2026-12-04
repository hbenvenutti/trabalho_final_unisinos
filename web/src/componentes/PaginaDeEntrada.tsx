import { usarDespacho } from '../estado/loja';
import { entrar } from '../estado/sessao';

export function PaginaDeEntrada({ verificando }: { verificando: boolean }) {
  const despachar = usarDespacho();

  return (
    <>
      <h1>Rebalanceie sua carteira com novos aportes</h1>

      <p>
        Uma aplicação para quem investe com a estratégia Buy and Hold: aproximar a carteira dos pesos alvo
        direcionando o próximo aporte, sem vender ativos.
      </p>

      {!verificando && (
        <>
          <p>Para entrar, você vai precisar do usuário, da senha e do código do aplicativo autenticador.</p>

          <button type="button" className="botao-principal" onClick={() => void despachar(entrar())}>
            Entrar
          </button>
        </>
      )}
    </>
  );
}
