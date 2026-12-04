import { formatarDinheiro } from '../../carteiras/numeros';
import { Simulacao } from '../../simulacoes/simulacao';
import { explicarAporteMinimo } from '../../simulacoes/textos';
import { GraficoDePesos } from './GraficoDePesos';
import { TabelaDaRecomendacao } from './TabelaDaRecomendacao';

export function ResultadoDaSimulacao({ simulacao }: { simulacao: Simulacao }) {
  const aporte = formatarDinheiro(simulacao.aporteEmCentavos);

  return (
    <section className="resultado" aria-labelledby="titulo-do-resultado">
      <h2 id="titulo-do-resultado">Recomendação para um aporte de {aporte}</h2>

      <TabelaDaRecomendacao legenda={`Recomendação para o aporte de ${aporte}`} recomendacoes={simulacao.recomendacoes} />

      <p>{explicarAporteMinimo(simulacao.aporteMinimoParaEquilibrarEmCentavos)}</p>

      <p>
        A divisão aproxima a carteira como um todo dos pesos alvo, mas o desvio de um ativo sozinho pode aumentar. A
        conta usa valores em dinheiro, e não quantidades inteiras de ativos.
      </p>

      <GraficoDePesos recomendacoes={simulacao.recomendacoes} />
    </section>
  );
}
