import { Carteira } from '../../carteiras/carteira';
import { formatarDinheiro, formatarPercentual } from '../../carteiras/numeros';

export function TabelaDeAtivos({ carteira }: { carteira: Carteira }) {
  return (
    <table>
      <caption className="somente-leitor">Ativos de {carteira.nome}</caption>

      <thead>
        <tr>
          <th scope="col">Ativo</th>
          <th scope="col" className="numero">
            Valor atual
          </th>
          <th scope="col" className="numero">
            Peso alvo
          </th>
        </tr>
      </thead>

      <tbody>
        {carteira.ativos.map((ativo) => (
          <tr key={ativo.codigo}>
            <th scope="row">{ativo.codigo}</th>
            <td className="numero">{formatarDinheiro(ativo.valorAtualEmCentavos)}</td>
            <td className="numero">{formatarPercentual(ativo.pesoAlvoEmPontosBase)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
