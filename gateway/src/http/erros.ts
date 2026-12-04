import { ErrorRequestHandler, Response } from 'express';

import {
  AcessoNegado,
  CalculoIndisponivel,
  DadosInvalidos,
  IdentidadeIndisponivel,
  LimitadorIndisponivel,
  LimiteExcedido,
  NaoAutenticado,
  RecursoNaoEncontrado,
} from '../dominio/erros';

const ERRO_INTERNO = 500;

const SITUACOES: [new (...argumentos: never[]) => Error, number][] = [
  [DadosInvalidos, 400],
  [NaoAutenticado, 401],
  [AcessoNegado, 403],
  [RecursoNaoEncontrado, 404],
  [LimiteExcedido, 429],
  [IdentidadeIndisponivel, 503],
  [LimitadorIndisponivel, 503],
  [CalculoIndisponivel, 503],
];

const FALHAS_DE_LEITURA_DO_CORPO: Record<string, string> = {
  'entity.parse.failed': 'O corpo da requisição não é um JSON válido.',
  'entity.too.large': 'O corpo da requisição é grande demais.',
};

export const responderErro: ErrorRequestHandler = (erro, _requisicao, resposta, _prosseguir) => {
  if (ehFalhaDeLeituraDoCorpo(erro)) {
    const mensagem = FALHAS_DE_LEITURA_DO_CORPO[erro.type] ?? 'Não foi possível ler o corpo da requisição.';

    resposta.status(erro.status).json({ mensagem });

    return;
  }

  const conhecido = SITUACOES.find(([tipo]) => erro instanceof tipo);

  if (!conhecido) {
    console.error(erro);

    resposta.status(ERRO_INTERNO).json({ mensagem: 'Erro interno.' });

    return;
  }

  acrescentarCabecalhos(resposta, erro);

  resposta.status(conhecido[1]).json({ mensagem: (erro as Error).message });
};

function ehFalhaDeLeituraDoCorpo(erro: unknown): erro is { type: string; status: number } {
  const { type, status } = (erro ?? {}) as { type?: unknown; status?: unknown };

  return typeof type === 'string' && typeof status === 'number' && status >= 400 && status < ERRO_INTERNO;
}

function acrescentarCabecalhos(resposta: Response, erro: unknown): void {
  if (erro instanceof NaoAutenticado) {
    resposta.set('WWW-Authenticate', 'Bearer');
  }

  if (erro instanceof LimiteExcedido) {
    resposta.set('Retry-After', String(erro.segundosParaLiberar));
  }
}
