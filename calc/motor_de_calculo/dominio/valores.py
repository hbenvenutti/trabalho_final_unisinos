from __future__ import annotations

from dataclasses import dataclass
from decimal import ROUND_HALF_UP, Decimal

from motor_de_calculo.dominio.erros import ErroDeValidacao

PONTOS_BASE_DO_TOTAL = 10_000


@dataclass(frozen=True)
class ValorEmCentavos:
    centavos: int

    def __post_init__(self):
        if self.centavos < 0:
            raise ErroDeValidacao("Um valor em centavos não pode ser negativo.")

    def somar(self, outro: ValorEmCentavos) -> ValorEmCentavos:
        return ValorEmCentavos(self.centavos + outro.centavos)

    def proporcao(self, total: ValorEmCentavos) -> Decimal:
        if total.centavos == 0:
            return Decimal(0)

        return Decimal(self.centavos) / Decimal(total.centavos)


@dataclass(frozen=True)
class PesoAlvo:
    pontos_base: int

    def __post_init__(self):
        if not 0 <= self.pontos_base <= PONTOS_BASE_DO_TOTAL:
            raise ErroDeValidacao("Cada peso alvo deve estar entre 0% e 100% (0 a 10000 pontos base).")

    def em_pontos_base(self) -> int:
        return self.pontos_base


def converter_para_pontos_base(proporcao: Decimal) -> int:
    pontos = proporcao * PONTOS_BASE_DO_TOTAL

    return int(pontos.quantize(Decimal(1), rounding=ROUND_HALF_UP))
