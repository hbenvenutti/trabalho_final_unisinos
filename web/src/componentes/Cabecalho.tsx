import { Sessao } from '../autenticacao/provedorDeIdentidade';
import { usarDespacho } from '../estado/loja';
import { sair } from '../estado/sessao';
import { MenuPrincipal } from './MenuPrincipal';

export function Cabecalho({ sessao }: { sessao: Sessao | null }) {
  const despachar = usarDespacho();

  return (
    <header>
      <p className="nome-da-aplicacao">Rebalanceamento Buy and Hold</p>

      <MenuPrincipal />

      {sessao && (
        <div className="conta">
          <span>{sessao.nomeDoUsuario}</span>

          <button type="button" className="botao-no-cabecalho" onClick={() => void despachar(sair())}>
            Sair
          </button>
        </div>
      )}
    </header>
  );
}
