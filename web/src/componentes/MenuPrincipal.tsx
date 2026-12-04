import { usarDespacho, usarSeletor } from '../estado/loja';
import { Pagina, paginaAberta } from '../estado/navegacao';

interface Item {
  readonly pagina: Pagina;
  readonly rotulo: string;
  readonly exigeSessao?: boolean;
}

const ITENS: readonly Item[] = [
  { pagina: 'inicio', rotulo: 'Início' },
  { pagina: 'metodologia', rotulo: 'Metodologia e riscos' },
  { pagina: 'meusDados', rotulo: 'Meus dados', exigeSessao: true },
];

export function MenuPrincipal() {
  const despachar = usarDespacho();
  const paginaAtual = usarSeletor((estado) => estado.navegacao.pagina);
  const temSessao = usarSeletor((estado) => estado.sessao.sessao !== null);
  const itens = ITENS.filter((item) => temSessao || !item.exigeSessao);

  return (
    <nav aria-label="Principal" className="menu-principal">
      {itens.map(({ pagina, rotulo }) => (
        <button
          key={pagina}
          type="button"
          className="botao-no-cabecalho"
          aria-current={pagina === paginaAtual ? 'page' : undefined}
          onClick={() => despachar(paginaAberta(pagina))}
        >
          {rotulo}
        </button>
      ))}
    </nav>
  );
}
