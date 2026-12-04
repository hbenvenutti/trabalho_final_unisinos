import pytest

from motor_de_calculo.dominio.carteira import Carteira
from motor_de_calculo.dominio.distribuicao import DistribuidorDeAporte
from motor_de_calculo.dominio.erros import ErroDeRegra, ErroDeValidacao
from motor_de_calculo.dominio.valores import ValorEmCentavos
from testes.apoio import RegraComAportesFixos, carteira_de_exemplo, posicao


def distribuir(regra, centavos=2000):
    return DistribuidorDeAporte(regra).distribuir(carteira_de_exemplo(), ValorEmCentavos(centavos))


def test_carteira_vazia_e_recusada():
    with pytest.raises(ErroDeValidacao, match="ao menos um ativo"):
        Carteira(())


@pytest.mark.parametrize("pontos_base", [4999, 5001])
def test_pesos_que_nao_somam_cem_por_cento_sao_recusados(pontos_base):
    with pytest.raises(ErroDeValidacao, match="somar 100%"):
        Carteira((posicao("AAAA3", 1, 5000), posicao("BBBB3", 1, pontos_base)))


def test_codigos_repetidos_sao_recusados():
    with pytest.raises(ErroDeValidacao, match="repetido"):
        Carteira((posicao("AAAA3", 1, 5000), posicao("AAAA3", 1, 5000)))


def test_aporte_zero_e_recusado():
    with pytest.raises(ErroDeValidacao, match="maior que zero"):
        distribuir(RegraComAportesFixos(0, 0), centavos=0)


def test_resultado_traz_pesos_e_desvios_antes_e_depois():
    primeira, segunda = distribuir(RegraComAportesFixos(0, 2000)).recomendacoes

    assert (primeira.peso_antes_em_pontos_base, primeira.peso_depois_em_pontos_base) == (7500, 6000)
    assert (primeira.desvio_antes_em_pontos_base, primeira.desvio_depois_em_pontos_base) == (2500, 1000)
    assert (segunda.aporte, segunda.desvio_depois_em_pontos_base) == (ValorEmCentavos(2000), -1000)


@pytest.mark.parametrize("centavos", [(0, 1999), (1, 2000), (2000,)])
def test_regra_que_nao_fecha_o_aporte_e_recusada(centavos):
    with pytest.raises(ErroDeRegra):
        distribuir(RegraComAportesFixos(*centavos))
