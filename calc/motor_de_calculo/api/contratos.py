from __future__ import annotations

from pydantic import BaseModel, Field, StrictInt, StrictStr

from motor_de_calculo.dominio.carteira import Carteira, Posicao
from motor_de_calculo.dominio.distribuicao import Recomendacao, ResultadoDoRebalanceamento
from motor_de_calculo.dominio.valores import PesoAlvo, ValorEmCentavos


class PosicaoInformada(BaseModel):
    codigo: StrictStr = Field(min_length=1, description="Código do ativo, sem repetição na carteira.")
    valor_atual_em_centavos: StrictInt = Field(description="Valor atual investido no ativo; não pode ser negativo.")
    peso_alvo_em_pontos_base: StrictInt = Field(description="Peso alvo de 0 a 10000; a soma da carteira é 10000.")

    def converter(self) -> Posicao:
        valor = ValorEmCentavos(self.valor_atual_em_centavos)

        return Posicao(self.codigo, valor, PesoAlvo(self.peso_alvo_em_pontos_base))


class PedidoDeRebalanceamento(BaseModel):
    aporte_em_centavos: StrictInt = Field(description="Valor a aportar; deve ser maior que zero.")
    posicoes: list[PosicaoInformada]

    def montar_carteira(self) -> Carteira:
        return Carteira(tuple(posicao.converter() for posicao in self.posicoes))

    def montar_aporte(self) -> ValorEmCentavos:
        return ValorEmCentavos(self.aporte_em_centavos)


class RecomendacaoDevolvida(BaseModel):
    codigo: str
    aporte_em_centavos: int
    peso_antes_em_pontos_base: int
    peso_depois_em_pontos_base: int
    desvio_antes_em_pontos_base: int = Field(description="Peso atual menos peso alvo, antes do aporte.")
    desvio_depois_em_pontos_base: int = Field(description="Peso atual menos peso alvo, depois do aporte.")

    @classmethod
    def a_partir_de(cls, recomendacao: Recomendacao) -> RecomendacaoDevolvida:
        return cls(
            codigo=recomendacao.codigo,
            aporte_em_centavos=recomendacao.aporte.centavos,
            peso_antes_em_pontos_base=recomendacao.peso_antes_em_pontos_base,
            peso_depois_em_pontos_base=recomendacao.peso_depois_em_pontos_base,
            desvio_antes_em_pontos_base=recomendacao.desvio_antes_em_pontos_base,
            desvio_depois_em_pontos_base=recomendacao.desvio_depois_em_pontos_base,
        )


class RespostaDeRebalanceamento(BaseModel):
    aporte_total_em_centavos: int
    recomendacoes: list[RecomendacaoDevolvida]
    aporte_minimo_para_equilibrar_em_centavos: int | None = Field(
        description="Apenas informativo: aportes menores são aceitos. Nulo se um ativo em carteira tem peso alvo zero."
    )

    @classmethod
    def a_partir_de(cls, resultado: ResultadoDoRebalanceamento) -> RespostaDeRebalanceamento:
        recomendacoes = [RecomendacaoDevolvida.a_partir_de(item) for item in resultado.recomendacoes]

        minimo = resultado.aporte_minimo_para_equilibrar

        return cls(
            aporte_total_em_centavos=resultado.aporte_total.centavos,
            recomendacoes=recomendacoes,
            aporte_minimo_para_equilibrar_em_centavos=None if minimo is None else minimo.centavos,
        )


class Erro(BaseModel):
    mensagem: str
