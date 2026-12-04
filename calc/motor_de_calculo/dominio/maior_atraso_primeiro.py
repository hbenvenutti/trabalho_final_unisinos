"""Divisão do aporte, sem venda, que minimiza a soma dos quadrados dos desvios.

Fonte: BARTROFF, J. Rebalance your portfolio without selling. The College Mathematics Journal, v. 54, n. 4,
p. 290-298, 2023, Teorema 1.

As contas usam apenas inteiros, em "centésimos de milésimo de centavo" (centavos vezes pontos base do total),
para que a soma dos aportes feche com o aporte informado sem erro de arredondamento.
"""

from __future__ import annotations

from dataclasses import dataclass

from motor_de_calculo.dominio.carteira import Carteira, Posicao
from motor_de_calculo.dominio.valores import PONTOS_BASE_DO_TOTAL, ValorEmCentavos


class RegraDoMaiorAtrasoPrimeiro:
    def distribuir(self, carteira: Carteira, aporte: ValorEmCentavos) -> tuple[ValorEmCentavos, ...]:
        novo_total = carteira.valor_total().somar(aporte)

        faltas = tuple(_calcular_falta(posicao, novo_total) for posicao in carteira.posicoes)

        parcelas = _repartir_acima_do_limite(faltas, aporte.centavos * PONTOS_BASE_DO_TOTAL)

        return _arredondar_para_centavos(parcelas, aporte)


@dataclass(frozen=True)
class _Parcelas:
    """Aporte exato de cada posição: cada numerador dividido pelo denominador comum, em centavos."""

    numeradores: tuple[int, ...]
    denominador: int


def _calcular_falta(posicao: Posicao, novo_total: ValorEmCentavos) -> int:
    """Quanto falta para a posição atingir o peso alvo no novo total (equação 1); negativo se passou dele."""
    meta = posicao.peso_alvo.em_pontos_base() * novo_total.centavos

    return meta - posicao.valor_atual.centavos * PONTOS_BASE_DO_TOTAL


def _repartir_acima_do_limite(faltas: tuple[int, ...], aporte: int) -> _Parcelas:
    """Cada posição recebe o que a sua falta excede um limite comum (equações 2 a 4)."""
    quantidade, soma = _contar_posicoes_que_recebem(faltas, aporte)

    excesso = soma - aporte

    numeradores = tuple(max(falta * quantidade - excesso, 0) for falta in faltas)

    return _Parcelas(numeradores, quantidade * PONTOS_BASE_DO_TOTAL)


def _contar_posicoes_que_recebem(faltas: tuple[int, ...], aporte: int) -> tuple[int, int]:
    """Devolve a quantidade de posições que recebem aporte e a soma das faltas delas."""
    quantidade, soma = 0, 0

    for posicao_na_ordem, falta in enumerate(sorted(faltas, reverse=True), start=1):
        if soma + falta - posicao_na_ordem * falta >= aporte:
            break

        quantidade, soma = posicao_na_ordem, soma + falta

    return quantidade, soma


def _arredondar_para_centavos(parcelas: _Parcelas, aporte: ValorEmCentavos) -> tuple[ValorEmCentavos, ...]:
    """Trunca cada parcela e entrega os centavos restantes às maiores frações; no empate, à primeira posição."""
    centavos = [numerador // parcelas.denominador for numerador in parcelas.numeradores]

    sobra = aporte.centavos - sum(centavos)

    por_maior_fracao = sorted(
        range(len(centavos)), key=lambda indice: parcelas.numeradores[indice] % parcelas.denominador, reverse=True
    )

    for indice in por_maior_fracao[:sobra]:
        centavos[indice] += 1

    return tuple(ValorEmCentavos(valor) for valor in centavos)
