from __future__ import annotations

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from motor_de_calculo.api.contratos import Erro, PedidoDeRebalanceamento, RespostaDeRebalanceamento
from motor_de_calculo.dominio.distribuicao import DistribuidorDeAporte, RegraDeDistribuicao
from motor_de_calculo.dominio.erros import ErroDeRegra, ErroDeValidacao

ENTRADA_INVALIDA = 422
ERRO_INTERNO = 500


def responder_erro(situacao: int, mensagem: str) -> JSONResponse:
    return JSONResponse(status_code=situacao, content=Erro(mensagem=mensagem).model_dump())


def tratar_entrada_invalida(_: Request, erro: ErroDeValidacao) -> JSONResponse:
    return responder_erro(ENTRADA_INVALIDA, str(erro))


def tratar_formato_invalido(_: Request, erro: RequestValidationError) -> JSONResponse:
    campos = sorted({".".join(str(parte) for parte in item["loc"][1:]) or "corpo" for item in erro.errors()})

    return responder_erro(ENTRADA_INVALIDA, f"Campos ausentes ou com formato inválido: {', '.join(campos)}.")


def tratar_erro_da_regra(_: Request, erro: ErroDeRegra) -> JSONResponse:
    return responder_erro(ERRO_INTERNO, str(erro))


def criar_aplicacao(regra: RegraDeDistribuicao) -> FastAPI:
    aplicacao = FastAPI(title="Motor de cálculo do rebalanceamento", version="0.1.0")

    aplicacao.add_exception_handler(ErroDeValidacao, tratar_entrada_invalida)

    aplicacao.add_exception_handler(RequestValidationError, tratar_formato_invalido)

    aplicacao.add_exception_handler(ErroDeRegra, tratar_erro_da_regra)

    @aplicacao.get("/saude")
    def verificar_saude():
        return {"situacao": "ok"}

    @aplicacao.post(
        "/rebalanceamentos",
        response_model=RespostaDeRebalanceamento,
        responses={ENTRADA_INVALIDA: {"model": Erro, "description": "Entrada inválida"}},
        summary="Calcula quanto aportar em cada ativo, sem venda",
    )
    def rebalancear(pedido: PedidoDeRebalanceamento):
        carteira = pedido.montar_carteira()

        aporte = pedido.montar_aporte()

        resultado = DistribuidorDeAporte(regra).distribuir(carteira, aporte)

        return RespostaDeRebalanceamento.a_partir_de(resultado)

    return aplicacao
