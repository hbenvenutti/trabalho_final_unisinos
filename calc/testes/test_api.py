import pytest
from fastapi.testclient import TestClient

from motor_de_calculo.api.aplicacao import criar_aplicacao
from motor_de_calculo.api.principal import aplicacao as aplicacao_publicada
from testes.apoio import RegraComAportesFixos

ROTA = "/rebalanceamentos"


def pedido(aporte=2000, valor=6000, peso=5000):
    return {
        "aporte_em_centavos": aporte,
        "posicoes": [
            {"codigo": "AAAA3", "valor_atual_em_centavos": valor, "peso_alvo_em_pontos_base": peso},
            {"codigo": "BBBB3", "valor_atual_em_centavos": 2000, "peso_alvo_em_pontos_base": 5000},
        ],
    }


def cliente(regra=None):
    return TestClient(criar_aplicacao(regra or RegraComAportesFixos(0, 2000)))


def test_devolve_recomendacao_por_ativo():
    resposta = cliente(RegraComAportesFixos(0, 2000)).post(ROTA, json=pedido())

    assert resposta.status_code == 200
    assert resposta.json()["aporte_total_em_centavos"] == 2000
    assert resposta.json()["aporte_minimo_para_equilibrar_em_centavos"] == 4000
    assert resposta.json()["recomendacoes"][1] == {
        "codigo": "BBBB3",
        "aporte_em_centavos": 2000,
        "peso_antes_em_pontos_base": 2500,
        "peso_depois_em_pontos_base": 4000,
        "desvio_antes_em_pontos_base": -2500,
        "desvio_depois_em_pontos_base": -1000,
    }


@pytest.mark.parametrize(
    ("corpo", "trecho"),
    [
        (pedido(peso=4000), "somar 100%"),
        (pedido(valor=-1), "não pode ser negativo"),
        (pedido(aporte=0), "maior que zero"),
        (pedido(aporte=-10), "não pode ser negativo"),
        (pedido(aporte=10.5), "aporte_em_centavos"),
        (pedido(aporte="100"), "aporte_em_centavos"),
        ({"posicoes": []}, "aporte_em_centavos"),
    ],
)
def test_entrada_invalida_retorna_422_com_mensagem_clara(corpo, trecho):
    resposta = cliente(RegraComAportesFixos(0, 2000)).post(ROTA, json=corpo)

    assert resposta.status_code == 422
    assert trecho in resposta.json()["mensagem"]


def test_servico_publicado_usa_a_regra_do_maior_atraso_primeiro():
    resposta = TestClient(aplicacao_publicada).post(ROTA, json=pedido())

    assert resposta.status_code == 200
    assert [item["aporte_em_centavos"] for item in resposta.json()["recomendacoes"]] == [0, 2000]


def test_ativo_com_peso_alvo_zero_devolve_aporte_minimo_nulo():
    corpo = {
        "aporte_em_centavos": 2000,
        "posicoes": [
            {"codigo": "AAAA3", "valor_atual_em_centavos": 6000, "peso_alvo_em_pontos_base": 0},
            {"codigo": "BBBB3", "valor_atual_em_centavos": 2000, "peso_alvo_em_pontos_base": 10000},
        ],
    }

    resposta = TestClient(aplicacao_publicada).post(ROTA, json=corpo)

    assert resposta.json()["aporte_minimo_para_equilibrar_em_centavos"] is None


def test_contrato_publicado_no_openapi():
    documento = cliente().get("/openapi.json").json()

    assert {"200", "422"} <= set(documento["paths"][ROTA]["post"]["responses"])
    assert "501" not in documento["paths"][ROTA]["post"]["responses"]
    assert cliente().get("/docs").status_code == 200


def test_saude():
    assert cliente().get("/saude").status_code == 200
