import { errors, JWTPayload, JWTVerifyGetKey, jwtVerify } from 'jose';

import { ValidadorDeToken } from '../aplicacao/portas';
import { IdentidadeIndisponivel, NaoAutenticado } from '../dominio/erros';
import { ContaDoUsuario, UsuarioAutenticado } from '../dominio/usuario';

const ALGORITMOS_ACEITOS = ['RS256'];

const FALHAS_DO_TOKEN = [
  errors.JOSEAlgNotAllowed,
  errors.JOSENotSupported,
  errors.JWKSNoMatchingKey,
  errors.JWSInvalid,
  errors.JWSSignatureVerificationFailed,
  errors.JWTClaimValidationFailed,
  errors.JWTExpired,
  errors.JWTInvalid,
];

export class ValidadorDeTokenJwt implements ValidadorDeToken {
  constructor(
    private readonly chaves: JWTVerifyGetKey,
    private readonly emissor: string,
    private readonly audiencia: string,
  ) {}

  async validar(token: string): Promise<UsuarioAutenticado> {
    try {
      const { payload } = await jwtVerify(token, this.chaves, {
        issuer: this.emissor,
        audience: this.audiencia,
        algorithms: ALGORITMOS_ACEITOS,
        requiredClaims: ['sub', 'exp'],
      });

      return { id: String(payload.sub), conta: lerConta(payload) };
    } catch (erro) {
      throw traduzirFalha(erro);
    }
  }
}

function lerConta(declaracoes: JWTPayload): ContaDoUsuario {
  return {
    nomeDeUsuario: lerTexto(declaracoes.preferred_username),
    nome: lerTexto(declaracoes.name),
    email: lerTexto(declaracoes.email),
  };
}

function lerTexto(valor: unknown): string | undefined {
  return typeof valor === 'string' ? valor : undefined;
}

function traduzirFalha(erro: unknown): Error {
  const tokenRecusado = FALHAS_DO_TOKEN.some((tipo) => erro instanceof tipo);

  if (tokenRecusado) {
    return new NaoAutenticado('Token inválido ou expirado.');
  }

  return new IdentidadeIndisponivel('Não foi possível validar o token agora.', { cause: erro });
}
