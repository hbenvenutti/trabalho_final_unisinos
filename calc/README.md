# calc

Motor de cálculo do rebalanceamento (Python e FastAPI). Não guarda estado nem acessa banco; só é alcançado
pela rede interna do Docker.

## Contrato

`POST /rebalanceamentos`, documentado no OpenAPI (`/docs` e `/openapi.json`). Valores em centavos e pesos em
pontos base (100% = 10000). O desvio é o peso atual menos o peso alvo. Os pesos devolvidos são arredondados
para o ponto base mais próximo, então a soma deles pode diferir de 10000.

| Resposta | Quando |
| --- | --- |
| 200 | Aporte distribuído |
| 422 | Entrada inválida; `mensagem` explica o motivo |
| 500 | A regra devolveu aportes que não fecham com o aporte informado |

## Regra de distribuição

`RegraDoMaiorAtrasoPrimeiro`, injetada em `criar_aplicacao` por `api/principal.py`. Divide o aporte sem venda,
minimizando a soma dos quadrados dos desvios (Bartroff, 2023, Teorema 1):

> BARTROFF, J. Rebalance your portfolio without selling. The College Mathematics Journal, v. 54, n. 4,
> p. 290-298, 2023. DOI: 10.1080/07468342.2023.2228671.

- O aporte vai primeiro ao ativo ao qual falta o maior valor; quando as faltas se igualam, eles dividem o resto.
- As contas usam só inteiros. Os centavos que sobram vão às maiores frações; no empate, à primeira posição.
- A soma dos quadrados dos desvios diminui, mas o desvio de um ativo isolado pode aumentar.
- A regra trabalha com valores, não com quantidades inteiras de ativos.

`aporte_minimo_para_equilibrar_em_centavos` é o menor aporte que zera os desvios sem venda, arredondado para
cima. É uma dedução deste trabalho a partir da equação (1) do artigo, e serve só como informação: aportes
menores são aceitos. É nulo quando um ativo em carteira tem peso alvo zero.

## Testes

```bash
docker compose --profile testes run --rm --build testes-calc
```
