import { useId } from 'react';

import { formatarPercentual, PONTOS_BASE_POR_CENTO } from '../../carteiras/numeros';
import { Recomendacao } from '../../simulacoes/simulacao';
import { descreverPesos } from '../../simulacoes/textos';

// A ordem das séries é fixa: cada uma mantém a mesma cor em qualquer carteira.
const SERIES = [
  { nome: 'Antes', classe: 'barra-antes', peso: (r: Recomendacao) => r.pesoAntesEmPontosBase },
  { nome: 'Alvo', classe: 'barra-alvo', peso: (r: Recomendacao) => r.pesoAlvoEmPontosBase },
  { nome: 'Depois', classe: 'barra-depois', peso: (r: Recomendacao) => r.pesoDepoisEmPontosBase },
];

export function GraficoDePesos({ recomendacoes }: { recomendacoes: readonly Recomendacao[] }) {
  const idDaDescricao = useId();

  return (
    <figure className="grafico">
      <div role="img" aria-label="Peso de cada ativo: antes, alvo e depois do aporte" aria-describedby={idDaDescricao}>
        {recomendacoes.map((recomendacao) => (
          <BarrasDoAtivo key={recomendacao.codigo} recomendacao={recomendacao} />
        ))}
      </div>

      <p id={idDaDescricao} className="somente-leitor">
        {recomendacoes.map(descreverPesos).join(' ')}
      </p>

      <figcaption>Os mesmos números estão na tabela da recomendação.</figcaption>
    </figure>
  );
}

// Cada barra leva o nome da série e o valor escritos, para a cor não ser a única pista.
function BarrasDoAtivo({ recomendacao }: { recomendacao: Recomendacao }) {
  return (
    <div className="barras-do-ativo">
      <strong>{recomendacao.codigo}</strong>

      {SERIES.map(({ nome, classe, peso }) => (
        <div key={nome} className="linha-do-grafico">
          <span>{nome}</span>

          {/* A largura vai como atributo do SVG, sem estilo embutido, por causa da Content-Security-Policy. */}
          <svg className="trilho" aria-hidden="true" focusable="false">
            <rect className={classe} height="100%" rx="4" width={`${peso(recomendacao) / PONTOS_BASE_POR_CENTO}%`} />
          </svg>

          <span className="numero">{formatarPercentual(peso(recomendacao))}</span>
        </div>
      ))}
    </div>
  );
}
