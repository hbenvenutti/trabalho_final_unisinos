from __future__ import annotations

from dataclasses import dataclass
from functools import reduce

from motor_de_calculo.dominio.erros import ErroDeValidacao
from motor_de_calculo.dominio.valores import (
    PONTOS_BASE_DO_TOTAL,
    PesoAlvo,
    ValorEmCentavos,
    converter_para_pontos_base,
)


@dataclass(frozen=True)
class Posicao:
    codigo: str
    valor_atual: ValorEmCentavos
    peso_alvo: PesoAlvo

    def receber(self, aporte: ValorEmCentavos) -> Posicao:
        return Posicao(self.codigo, self.valor_atual.somar(aporte), self.peso_alvo)

    def nunca_atinge_o_alvo_sem_venda(self) -> bool:
        return self.peso_alvo.em_pontos_base() == 0 and self.valor_atual.centavos > 0

    def total_em_que_deixa_de_exceder_o_alvo(self) -> ValorEmCentavos:
        """Menor valor total da carteira, em centavos inteiros, em que o valor atual cabe no peso alvo."""
        if self.valor_atual.centavos == 0:
            return ValorEmCentavos(0)

        valor = self.valor_atual.centavos * PONTOS_BASE_DO_TOTAL

        # Divisão inteira arredondada para cima.
        return ValorEmCentavos(-(-valor // self.peso_alvo.em_pontos_base()))


@dataclass(frozen=True)
class Carteira:
    posicoes: tuple[Posicao, ...]

    def __post_init__(self):
        self._exigir_ativos()

        self._exigir_codigos_unicos()

        self._exigir_pesos_completos()

    def valor_total(self) -> ValorEmCentavos:
        valores = (posicao.valor_atual for posicao in self.posicoes)

        return reduce(ValorEmCentavos.somar, valores, ValorEmCentavos(0))

    def pesos_atuais(self) -> tuple[int, ...]:
        """Peso de cada posição em pontos base, na ordem das posições."""
        total = self.valor_total()

        return tuple(converter_para_pontos_base(posicao.valor_atual.proporcao(total)) for posicao in self.posicoes)

    def desvios(self) -> tuple[int, ...]:
        """Peso atual menos peso alvo de cada posição, em pontos base."""
        pares = zip(self.posicoes, self.pesos_atuais(), strict=True)

        return tuple(peso_atual - posicao.peso_alvo.em_pontos_base() for posicao, peso_atual in pares)

    def aporte_minimo_para_equilibrar(self) -> ValorEmCentavos | None:
        """Menor aporte que leva cada ativo ao peso alvo sem venda; não existe se um ativo em carteira tem alvo zero.

        Dedução deste trabalho a partir da equação (1) de Bartroff (2023): nenhuma meta pode ficar abaixo do
        valor atual.
        """
        if any(posicao.nunca_atinge_o_alvo_sem_venda() for posicao in self.posicoes):
            return None

        totais = (posicao.total_em_que_deixa_de_exceder_o_alvo() for posicao in self.posicoes)

        menor_total = max(totais, key=lambda total: total.centavos)

        return ValorEmCentavos(menor_total.centavos - self.valor_total().centavos)

    def receber(self, aportes: tuple[ValorEmCentavos, ...]) -> Carteira:
        pares = zip(self.posicoes, aportes, strict=True)

        return Carteira(tuple(posicao.receber(aporte) for posicao, aporte in pares))

    def _exigir_ativos(self):
        if not self.posicoes:
            raise ErroDeValidacao("A carteira precisa ter ao menos um ativo.")

    def _exigir_codigos_unicos(self):
        codigos = [posicao.codigo for posicao in self.posicoes]

        if len(set(codigos)) != len(codigos):
            raise ErroDeValidacao("Há código de ativo repetido na carteira.")

    def _exigir_pesos_completos(self):
        soma = sum(posicao.peso_alvo.em_pontos_base() for posicao in self.posicoes)

        if soma != PONTOS_BASE_DO_TOTAL:
            raise ErroDeValidacao(f"Os pesos alvo devem somar 100% (10000 pontos base); a soma informada é {soma}.")
