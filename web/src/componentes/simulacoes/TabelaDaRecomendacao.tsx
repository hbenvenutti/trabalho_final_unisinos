import { formatarDinheiro, formatarPercentual } from '../../carteiras/numeros';
import { Recomendacao } from '../../simulacoes/simulacao';

const COLUNAS_NUMERICAS = ['Aportar', 'Peso antes', 'Peso alvo', 'Peso depois'];

interface Propriedades {
  readonly legenda: string;
  readonly recomendacoes: readonly Recomendacao[];
}

export function TabelaDaRecomendacao({ legenda, recomendacoes }: Propriedades) {
  return (
    // A região rola na horizontal em telas estreitas e, por isso, recebe foco do teclado.
    <div className="tabela-rolavel" role="group" aria-label={legenda} tabIndex={0}>
      <table>
        <caption className="somente-leitor">{legenda}</caption>

        <thead>
          <tr>
            <th scope="col">Ativo</th>
            {COLUNAS_NUMERICAS.map((coluna) => (
              <th key={coluna} scope="col" className="numero">
                {coluna}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {recomendacoes.map((recomendacao) => (
            <tr key={recomendacao.codigo}>
              <th scope="row">{recomendacao.codigo}</th>
              <td className="numero">{formatarDinheiro(recomendacao.aporteEmCentavos)}</td>
              <td className="numero">{formatarPercentual(recomendacao.pesoAntesEmPontosBase)}</td>
              <td className="numero">{formatarPercentual(recomendacao.pesoAlvoEmPontosBase)}</td>
              <td className="numero">{formatarPercentual(recomendacao.pesoDepoisEmPontosBase)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
