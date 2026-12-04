import { AvisoDeRisco } from './AvisoDeRisco';
import { TituloDaPagina } from './TituloDaPagina';

export function PaginaDeMetodologia() {
  return (
    <>
      <TituloDaPagina>Metodologia e riscos</TituloDaPagina>

      <AvisoDeRisco />

      <h2>O que o cálculo busca</h2>

      <p>
        Na estratégia Buy and Hold, a ideia é aproximar a carteira dos pesos alvo sem vender ativos, usando somente
        dinheiro novo, de aportes e dividendos. O aporte deve ser dividido respeitando três condições:
      </p>

      <ul>
        <li>A soma dos valores recomendados é igual ao aporte informado.</li>
        <li>A nova proporção da carteira se aproxima dos pesos alvo.</li>
        <li>Nenhum valor recomendado é negativo.</li>
      </ul>

      <h2>Como os números são calculados</h2>

      <ul>
        <li>Os valores em dinheiro são tratados em centavos inteiros.</li>
        <li>Os pesos alvo precisam somar 100% e o aporte precisa ser maior que zero.</li>
        <li>O peso atual de um ativo é o valor atual dele dividido pelo valor total da carteira.</li>
        <li>O desvio de um ativo é o peso atual menos o peso alvo.</li>
        <li>
          Os pesos são arredondados para duas casas do percentual, por isso a soma deles pode ficar um pouco diferente
          de 100%.
        </li>
      </ul>

      <h2>Regra de distribuição</h2>

      <p>
        O aporte vai primeiro para o ativo ao qual falta o maior valor para chegar ao peso alvo, já contando o dinheiro
        novo. Quando os valores que faltam se igualam, esses ativos passam a dividir o restante. Quem está acima do alvo
        não recebe, e nada é vendido.
      </p>

      <p>
        Essa divisão é a que deixa menor a soma dos quadrados dos desvios. Isso vale para a carteira como um todo: o
        desvio de um ativo sozinho pode aumentar. A conta trabalha com valores em dinheiro, e não com quantidades
        inteiras de ativos.
      </p>

      <p>
        Fonte: BARTROFF, J. Rebalance your portfolio without selling. <cite>The College Mathematics Journal</cite>, v.
        54, n. 4, p. 290-298, 2023.
      </p>

      <p>Para simular, use o botão “Simular aporte” de uma carteira na tela inicial.</p>
    </>
  );
}
