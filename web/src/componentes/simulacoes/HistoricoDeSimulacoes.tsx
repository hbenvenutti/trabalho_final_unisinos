import { useRef } from 'react';

import { formatarDinheiro } from '../../carteiras/numeros';
import { usarDespacho, usarSeletor } from '../../estado/loja';
import { carregarHistorico } from '../../estado/simulacoes';
import { Simulacao } from '../../simulacoes/simulacao';
import { formatarDataEHora } from '../../simulacoes/textos';
import { TabelaDaRecomendacao } from './TabelaDaRecomendacao';

const ID_DO_TITULO = 'titulo-do-historico';

export function HistoricoDeSimulacoes({ carteiraId }: { carteiraId: string }) {
  const despachar = usarDespacho();
  const { situacaoDoHistorico, historico, falhaDoHistorico } = usarSeletor((estado) => estado.simulacoes);
  const titulo = useRef<HTMLHeadingElement>(null);

  function tentarDeNovo() {
    // O botão some durante a nova tentativa, então o foco vai antes para o título.
    titulo.current?.focus();

    void despachar(carregarHistorico(carteiraId));
  }

  return (
    <section className="historico">
      <h2 id={ID_DO_TITULO} ref={titulo} tabIndex={-1}>
        Histórico de simulações
      </h2>

      {situacaoDoHistorico === 'carregando' && <p>Carregando o histórico…</p>}

      {situacaoDoHistorico === 'falha' && (
        <>
          <p role="alert" className="falha">
            {falhaDoHistorico}
          </p>

          <button type="button" className="botao-secundario" onClick={tentarDeNovo}>
            Tentar carregar o histórico de novo
          </button>
        </>
      )}

      {situacaoDoHistorico === 'pronta' && historico.length === 0 && (
        <p>Você ainda não simulou um aporte nesta carteira.</p>
      )}

      {historico.length > 0 && (
        <ol aria-labelledby={ID_DO_TITULO}>
          {historico.map((simulacao) => (
            <ItemDoHistorico key={simulacao.id} simulacao={simulacao} />
          ))}
        </ol>
      )}
    </section>
  );
}

function ItemDoHistorico({ simulacao }: { simulacao: Simulacao }) {
  const data = formatarDataEHora(simulacao.criadaEm);

  const aporte = formatarDinheiro(simulacao.aporteEmCentavos);

  return (
    <li>
      {/* O elemento nativo já abre e fecha pelo teclado e informa o estado ao leitor de tela. */}
      <details>
        <summary>
          {data}: Aporte de {aporte}
        </summary>

        <TabelaDaRecomendacao legenda={`Simulação de ${data}, aporte de ${aporte}`} recomendacoes={simulacao.recomendacoes} />
      </details>
    </li>
  );
}
