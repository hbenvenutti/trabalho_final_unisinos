from decimal import Decimal

import pytest

from motor_de_calculo.dominio.erros import ErroDeValidacao
from motor_de_calculo.dominio.valores import PesoAlvo, ValorEmCentavos


def test_valor_negativo_e_recusado():
    with pytest.raises(ErroDeValidacao, match="não pode ser negativo"):
        ValorEmCentavos(-1)


def test_soma_de_valores():
    assert ValorEmCentavos(10).somar(ValorEmCentavos(5)) == ValorEmCentavos(15)


def test_proporcao_sobre_o_total():
    assert ValorEmCentavos(25).proporcao(ValorEmCentavos(100)) == Decimal("0.25")


def test_proporcao_sobre_total_zero_e_zero():
    assert ValorEmCentavos(0).proporcao(ValorEmCentavos(0)) == Decimal(0)


@pytest.mark.parametrize("pontos_base", [-1, 10_001])
def test_peso_fora_do_intervalo_e_recusado(pontos_base):
    with pytest.raises(ErroDeValidacao, match="entre 0% e 100%"):
        PesoAlvo(pontos_base)
