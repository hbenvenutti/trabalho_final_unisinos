import itertools
import random

import pytest

from motor_de_calculo.dominio.carteira import Carteira
from motor_de_calculo.dominio.distribuicao import DistribuidorDeAporte
from motor_de_calculo.dominio.maior_atraso_primeiro import RegraDoMaiorAtrasoPrimeiro
from motor_de_calculo.dominio.valores import PONTOS_BASE_DO_TOTAL, ValorEmCentavos
from testes.apoio import posicao

SEMENTE = 20261130
CASOS_GERADOS = 500


def carteira(*pares):
    return Carteira(tuple(posicao(f"ATIVO{ordem}", centavos, peso) for ordem, (centavos, peso) in enumerate(pares)))


def aportes(da_carteira, centavos):
    regra = RegraDoMaiorAtrasoPrimeiro()

    return [valor.centavos for valor in regra.distribuir(da_carteira, ValorEmCentavos(centavos))]


def soma_dos_quadrados_dos_desvios(da_carteira, distribuicao):
    """Distância até o alvo em unidades inteiras: (valor final menos meta) ao quadrado."""
    total = da_carteira.valor_total().centavos + sum(distribuicao)

    return sum(
        ((item.valor_atual.centavos + recebido) * PONTOS_BASE_DO_TOTAL - item.peso_alvo.pontos_base * total) ** 2
        for item, recebido in zip(da_carteira.posicoes, distribuicao, strict=True)
    )


def gerar_carteira(sorteio, quantidade, maior_valor):
    cortes = sorted(sorteio.randint(0, PONTOS_BASE_DO_TOTAL) for _ in range(quantidade - 1))

    limites = [0, *cortes, PONTOS_BASE_DO_TOTAL]

    pesos = [fim - inicio for inicio, fim in itertools.pairwise(limites)]

    return carteira(*((sorteio.randint(0, maior_valor), peso) for peso in pesos))


def divisoes_possiveis(centavos, quantidade):
    if quantidade == 1:
        yield (centavos,)

        return

    for primeiro in range(centavos + 1):
        yield from ((primeiro, *resto) for resto in divisoes_possiveis(centavos - primeiro, quantidade - 1))


def test_exemplo_publicado_por_bartroff_2023():
    do_artigo = carteira((130_000, 2000), (155_000, 2000), (195_000, 2000), (430_000, 3500), (90_000, 500))

    assert aportes(do_artigo, 100_000) == [62_500, 37_500, 0, 0, 0]


def test_maior_atraso_recebe_primeiro_e_depois_divide_com_o_segundo():
    assert aportes(carteira((40_000, 5000), (25_000, 3000), (35_000, 2000)), 10_000) == [8_500, 1_500, 0]


def test_aporte_menor_que_a_diferenca_entre_os_atrasos_vai_inteiro_para_o_maior():
    assert aportes(carteira((40_000, 5000), (25_000, 3000), (35_000, 2000)), 5_000) == [5_000, 0, 0]


def test_ativo_acima_do_alvo_nao_recebe_nada():
    assert aportes(carteira((50_000, 4000), (50_000, 6000)), 10_000) == [0, 10_000]


def test_carteira_equilibrada_divide_na_proporcao_dos_pesos_alvo():
    assert aportes(carteira((40_000, 4000), (60_000, 6000)), 10_000) == [4_000, 6_000]


def test_carteira_sem_valor_divide_na_proporcao_dos_pesos_alvo():
    assert aportes(carteira((0, 7000), (0, 3000)), 1_000) == [700, 300]


def test_centavo_que_sobra_vai_para_a_primeira_posicao_empatada():
    assert aportes(carteira((0, 5000), (0, 5000)), 1) == [1, 0]


def test_centavos_que_sobram_vao_para_as_maiores_fracoes():
    assert aportes(carteira((0, 3333), (0, 3333), (0, 3334)), 100) == [33, 33, 34]


@pytest.mark.parametrize("centavos", [1, 2, 7, 30])
def test_nenhuma_outra_divisao_em_centavos_fica_mais_perto_do_alvo(centavos):
    sorteio = random.Random(SEMENTE + centavos)

    for _ in range(60):
        sorteada = gerar_carteira(sorteio, quantidade=3, maior_valor=60)

        menor_possivel = min(
            soma_dos_quadrados_dos_desvios(sorteada, divisao) for divisao in divisoes_possiveis(centavos, 3)
        )

        assert soma_dos_quadrados_dos_desvios(sorteada, aportes(sorteada, centavos)) == menor_possivel


@pytest.mark.parametrize(
    ("quantidade", "maior_valor"),
    [(2, 10**4), (8, 10**9), (20, 10**6), (50, 10**8), (100, 10**10), (200, 10**12)],
)
def test_em_casos_gerados_a_soma_fecha_e_nao_ha_venda(quantidade, maior_valor):
    sorteio = random.Random(SEMENTE + quantidade)

    for _ in range(CASOS_GERADOS):
        sorteada = gerar_carteira(sorteio, quantidade, maior_valor)

        aporte = sorteio.randint(1, maior_valor)

        resultado = aportes(sorteada, aporte)

        assert sum(resultado) == aporte
        assert min(resultado) >= 0


@pytest.mark.parametrize("centavos", [1, 10**15])
def test_aporte_infimo_ou_enorme_fecha_com_o_informado(centavos):
    desbalanceada = carteira((10**12, 1), (0, 9999))

    assert sum(aportes(desbalanceada, centavos)) == centavos


def test_distribuidor_aceita_a_regra():
    resultado = DistribuidorDeAporte(RegraDoMaiorAtrasoPrimeiro()).distribuir(
        carteira((50_000, 4000), (50_000, 6000)), ValorEmCentavos(25_000)
    )

    assert [item.desvio_depois_em_pontos_base for item in resultado.recomendacoes] == [0, 0]


def test_exemplo_da_tabela_1_do_texto():
    do_texto = carteira((40_000, 5000), (25_000, 3000), (35_000, 2000))

    resultado = DistribuidorDeAporte(RegraDoMaiorAtrasoPrimeiro()).distribuir(do_texto, ValorEmCentavos(10_000))

    assert [item.aporte.centavos for item in resultado.recomendacoes] == [8_500, 1_500, 0]
    assert [item.peso_depois_em_pontos_base for item in resultado.recomendacoes] == [4409, 2409, 3182]
    assert resultado.aporte_minimo_para_equilibrar == ValorEmCentavos(75_000)

    depois = [item.desvio_depois_em_pontos_base for item in resultado.recomendacoes]

    assert sum(desvio**2 for desvio in depois) < sum(desvio**2 for desvio in do_texto.desvios())
