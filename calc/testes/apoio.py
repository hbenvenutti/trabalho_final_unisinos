from motor_de_calculo.dominio.carteira import Carteira, Posicao
from motor_de_calculo.dominio.valores import PesoAlvo, ValorEmCentavos


class RegraComAportesFixos:
    """Regra falsa dos testes: devolve os valores informados, sem calcular nada."""

    def __init__(self, *centavos):
        self._centavos = centavos

    def distribuir(self, carteira, aporte):
        return tuple(ValorEmCentavos(valor) for valor in self._centavos)


def posicao(codigo, centavos, pontos_base):
    return Posicao(codigo, ValorEmCentavos(centavos), PesoAlvo(pontos_base))


def carteira_de_exemplo():
    return Carteira((posicao("AAAA3", 6000, 5000), posicao("BBBB3", 2000, 5000)))
