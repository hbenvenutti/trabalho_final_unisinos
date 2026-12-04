import pytest

from motor_de_calculo.dominio.carteira import Carteira
from motor_de_calculo.dominio.distribuicao import DistribuidorDeAporte
from motor_de_calculo.dominio.maior_atraso_primeiro import RegraDoMaiorAtrasoPrimeiro
from motor_de_calculo.dominio.valores import ValorEmCentavos
from testes.apoio import posicao


def carteira(*pares):
    return Carteira(tuple(posicao(f"ATIVO{ordem}", centavos, peso) for ordem, (centavos, peso) in enumerate(pares)))


@pytest.mark.parametrize(
    ("pares", "minimo"),
    [
        (((40_000, 5000), (25_000, 3000), (35_000, 2000)), 75_000),
        (((50_000, 4000), (50_000, 6000)), 25_000),
        (((40_000, 4000), (60_000, 6000)), 0),
        (((0, 5000), (0, 5000)), 0),
        (((100, 3000), (0, 7000)), 234),
        (((100, 10000), (0, 0)), 0),
    ],
)
def test_menor_aporte_que_leva_a_carteira_ao_alvo_sem_venda(pares, minimo):
    assert carteira(*pares).aporte_minimo_para_equilibrar() == ValorEmCentavos(minimo)


def test_ativo_em_carteira_com_peso_alvo_zero_nao_tem_aporte_que_equilibre():
    assert carteira((100, 10000), (1, 0)).aporte_minimo_para_equilibrar() is None


def test_com_o_aporte_minimo_os_desvios_zeram():
    da_carteira = carteira((40_000, 5000), (25_000, 3000), (35_000, 2000))

    resultado = DistribuidorDeAporte(RegraDoMaiorAtrasoPrimeiro()).distribuir(
        da_carteira, da_carteira.aporte_minimo_para_equilibrar()
    )

    assert [item.aporte.centavos for item in resultado.recomendacoes] == [47_500, 27_500, 0]
    assert [item.desvio_depois_em_pontos_base for item in resultado.recomendacoes] == [0, 0, 0]


def test_resultado_informa_o_aporte_minimo_mesmo_com_aporte_menor():
    resultado = DistribuidorDeAporte(RegraDoMaiorAtrasoPrimeiro()).distribuir(
        carteira((50_000, 4000), (50_000, 6000)), ValorEmCentavos(100)
    )

    assert resultado.aporte_minimo_para_equilibrar == ValorEmCentavos(25_000)
