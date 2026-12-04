export class NaoAutenticado extends Error {}

export class AcessoNegado extends Error {}

export class RecursoNaoEncontrado extends Error {}

export class IdentidadeIndisponivel extends Error {}

export class CalculoIndisponivel extends Error {}

export class DadosInvalidos extends Error {}

export class LimitadorIndisponivel extends Error {}

export class LimiteExcedido extends Error {
  constructor(readonly segundosParaLiberar: number) {
    super(`Limite de requisições excedido. Tente de novo em ${segundosParaLiberar} segundos.`);
  }
}
