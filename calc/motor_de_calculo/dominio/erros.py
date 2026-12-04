class ErroDeValidacao(Exception):
    """A entrada informada viola uma restrição do domínio."""


class ErroDeRegra(Exception):
    """A regra de distribuição devolveu aportes que não fecham com o aporte informado."""
