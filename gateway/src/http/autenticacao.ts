import { RequestHandler, Response } from 'express';

import { ValidadorDeToken } from '../aplicacao/portas';
import { NaoAutenticado } from '../dominio/erros';
import { UsuarioAutenticado } from '../dominio/usuario';

const FORMATO_DO_CABECALHO = /^Bearer ([^\s]+)$/i;

export function exigirAutenticacao(validador: ValidadorDeToken): RequestHandler {
  return async (requisicao, resposta, prosseguir) => {
    const token = extrairToken(requisicao.headers.authorization);

    resposta.locals.usuario = await validador.validar(token);

    prosseguir();
  };
}

export function usuarioDa(resposta: Response): UsuarioAutenticado {
  return resposta.locals.usuario as UsuarioAutenticado;
}

function extrairToken(cabecalho: string | undefined): string {
  const encontrado = FORMATO_DO_CABECALHO.exec(cabecalho ?? '');

  if (!encontrado) {
    throw new NaoAutenticado('Informe o token de acesso.');
  }

  return encontrado[1];
}
