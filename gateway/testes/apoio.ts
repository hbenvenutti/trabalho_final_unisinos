import { createLocalJWKSet, exportJWK, generateKeyPair, KeyLike, SignJWT } from 'jose';

import {
  Calculo,
  DadosDoTitular,
  LimitadorDeRequisicoes,
  MotorDeCalculo,
  ProvedorDeContas,
  RepositorioDeCarteiras,
  RepositorioDeSimulacoes,
} from '../src/aplicacao/portas';
import { Ativo } from '../src/dominio/ativo';
import { Carteira } from '../src/dominio/carteira';
import { criarAplicacao } from '../src/http/aplicacao';
import { ContasExcluidasEmMemoria } from '../src/infra/contasExcluidasEmMemoria';
import { LimitadorEmMemoria } from '../src/infra/limitadorEmMemoria';
import { RepositorioDeCarteirasEmMemoria } from '../src/infra/repositorioDeCarteirasEmMemoria';
import { ValidadorDeTokenJwt } from '../src/infra/validadorDeTokenJwt';

export const EMISSOR = 'https://localhost/realms/tcc';
export const AUDIENCIA = 'gateway';
export const ORIGEM_PERMITIDA = 'https://localhost';
export const USUARIO_A = '11111111-1111-4111-8111-111111111111';
export const USUARIO_B = '22222222-2222-4222-8222-222222222222';
export const CARTEIRA_DE_B: Carteira = {
  id: 'carteira-de-b',
  usuarioId: USUARIO_B,
  nome: 'Carteira de B',
  ativos: [{ codigo: 'AAAA3', valorAtualEmCentavos: 100, pesoAlvoEmPontosBase: 10000 }],
};

const ALGORITMO = 'RS256';
const IDENTIFICADOR_DA_CHAVE = 'chave-de-teste';

export interface OpcoesDoToken {
  emissor?: string;
  audiencia?: string;
  usuario?: string | null;
  validade?: string | null;
  chave?: KeyLike;
  dadosDaConta?: Record<string, string>;
}

export class ContasFalsas implements ProvedorDeContas {
  readonly removidas: string[] = [];
  falhaAoRemover?: Error;

  async remover(usuarioId: string): Promise<void> {
    if (this.falhaAoRemover) {
      throw this.falhaAoRemover;
    }

    this.removidas.push(usuarioId);
  }
}

/** Devolve a resposta do exemplo da Tabela 1 do texto, na ordem dos ativos recebidos. */
export class MotorFalso implements MotorDeCalculo {
  readonly pedidos: { ativos: readonly Ativo[]; aporteEmCentavos: number }[] = [];
  falha?: Error;

  async calcular(ativos: readonly Ativo[], aporteEmCentavos: number): Promise<Calculo> {
    if (this.falha) {
      throw this.falha;
    }

    this.pedidos.push({ ativos, aporteEmCentavos });

    const [aportes, antes, depois] = [
      [8500, 1500, 0],
      [4000, 2500, 3500],
      [4409, 2409, 3182],
    ];

    return {
      aporteMinimoParaEquilibrarEmCentavos: 75000,
      recomendacoes: ativos.map(({ codigo }, ordem) => ({
        codigo,
        aporteEmCentavos: ativos.length === 3 ? aportes[ordem] : ordem === 0 ? aporteEmCentavos : 0,
        pesoAntesEmPontosBase: antes[ordem] ?? 0,
        pesoDepoisEmPontosBase: depois[ordem] ?? 0,
      })),
    };
  }
}

export interface OpcoesDoCenario {
  contas?: ProvedorDeContas;
  motor?: MotorDeCalculo;
  repositorioDeSimulacoes?: RepositorioDeSimulacoes;
  repositorio?: RepositorioDeCarteiras;
  dadosDoTitular?: DadosDoTitular;
  limitador?: LimitadorDeRequisicoes;
}

export async function montarCenario({
  repositorio = new RepositorioDeCarteirasEmMemoria([CARTEIRA_DE_B]),
  dadosDoTitular = new RepositorioDeCarteirasEmMemoria(),
  limitador = new LimitadorEmMemoria(1000),
  contas = new ContasFalsas(),
  motor = new MotorFalso(),
  repositorioDeSimulacoes = new RepositorioDeCarteirasEmMemoria(),
}: OpcoesDoCenario = {}) {
  const par = await generateKeyPair(ALGORITMO);
  const chavePublica = { ...(await exportJWK(par.publicKey)), kid: IDENTIFICADOR_DA_CHAVE, alg: ALGORITMO };
  const validador = new ValidadorDeTokenJwt(createLocalJWKSet({ keys: [chavePublica] }), EMISSOR, AUDIENCIA);
  const aplicacao = criarAplicacao({
    validadorDeToken: validador,
    repositorioDeCarteiras: repositorio,
    repositorioDeSimulacoes,
    motorDeCalculo: motor,
    dadosDoTitular,
    contas: { provedor: contas, excluidas: new ContasExcluidasEmMemoria() },
    limitador,
    origemPermitida: ORIGEM_PERMITIDA,
  });

  return { aplicacao, emitirToken: (opcoes: OpcoesDoToken = {}) => assinar(par.privateKey, opcoes) };
}

function assinar(chavePadrao: KeyLike, opcoes: OpcoesDoToken): Promise<string> {
  const { emissor = EMISSOR, audiencia = AUDIENCIA, usuario = USUARIO_A, validade = '5m' } = opcoes;
  const token = new SignJWT({ ...opcoes.dadosDaConta })
    .setProtectedHeader({ alg: ALGORITMO, kid: IDENTIFICADOR_DA_CHAVE })
    .setIssuer(emissor)
    .setAudience(audiencia)
    .setIssuedAt();

  if (usuario !== null) {
    token.setSubject(usuario);
  }

  if (validade !== null) {
    token.setExpirationTime(validade);
  }

  return token.sign(opcoes.chave ?? chavePadrao);
}
