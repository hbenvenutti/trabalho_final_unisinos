from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol

from motor_de_calculo.dominio.carteira import Carteira
from motor_de_calculo.dominio.erros import ErroDeRegra, ErroDeValidacao
from motor_de_calculo.dominio.valores import ValorEmCentavos


class RegraDeDistribuicao(Protocol):
    def distribuir(self, carteira: Carteira, aporte: ValorEmCentavos) -> tuple[ValorEmCentavos, ...]:
        """Devolve o aporte de cada posição, na ordem das posições da carteira."""
        ...


@dataclass(frozen=True)
class Recomendacao:
    codigo: str
    aporte: ValorEmCentavos
    peso_antes_em_pontos_base: int
    peso_depois_em_pontos_base: int
    desvio_antes_em_pontos_base: int
    desvio_depois_em_pontos_base: int


@dataclass(frozen=True)
class ResultadoDoRebalanceamento:
    aporte_total: ValorEmCentavos
    recomendacoes: tuple[Recomendacao, ...]
    aporte_minimo_para_equilibrar: ValorEmCentavos | None


def _exigir_aporte_positivo(aporte: ValorEmCentavos):
    if aporte.centavos == 0:
        raise ErroDeValidacao("O aporte deve ser maior que zero.")


class DistribuidorDeAporte:
    def __init__(self, regra: RegraDeDistribuicao):
        self._regra = regra

    def distribuir(self, carteira: Carteira, aporte: ValorEmCentavos) -> ResultadoDoRebalanceamento:
        _exigir_aporte_positivo(aporte)

        aportes = self._regra.distribuir(carteira, aporte)

        _exigir_aportes_que_fecham(carteira, aporte, aportes)

        minimo = carteira.aporte_minimo_para_equilibrar()

        return ResultadoDoRebalanceamento(aporte, _recomendar(carteira, aportes), minimo)


def _exigir_aportes_que_fecham(carteira, aporte, aportes):
    if len(aportes) != len(carteira.posicoes):
        raise ErroDeRegra("A regra não devolveu um aporte para cada ativo.")

    if sum(valor.centavos for valor in aportes) != aporte.centavos:
        raise ErroDeRegra("A soma dos aportes difere do aporte informado.")


def _recomendar(carteira: Carteira, aportes: tuple[ValorEmCentavos, ...]) -> tuple[Recomendacao, ...]:
    depois = carteira.receber(aportes)

    colunas = zip(
        (posicao.codigo for posicao in carteira.posicoes),
        aportes,
        carteira.pesos_atuais(),
        depois.pesos_atuais(),
        carteira.desvios(),
        depois.desvios(),
        strict=True,
    )

    return tuple(Recomendacao(*coluna) for coluna in colunas)
