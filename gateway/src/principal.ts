import { createRemoteJWKSet } from 'jose';
import { Pool } from 'pg';
import { createClient } from 'redis';

import { encerrarComErro, lerVariavel } from './ambiente';
import { criarAplicacao } from './http/aplicacao';
import { ContasExcluidasNoRedis } from './infra/contasExcluidasNoRedis';
import { ContasNoKeycloak } from './infra/contasNoKeycloak';
import { DadosDoTitularNoPostgres } from './infra/dadosDoTitularNoPostgres';
import { LimitadorNoRedis } from './infra/limitadorNoRedis';
import { MotorDeCalculoHttp } from './infra/motorDeCalculoHttp';
import { RepositorioDeCarteirasNoPostgres } from './infra/repositorioDeCarteirasNoPostgres';
import { RepositorioDeSimulacoesNoPostgres } from './infra/repositorioDeSimulacoesNoPostgres';
import { ValidadorDeTokenJwt } from './infra/validadorDeTokenJwt';

const PORTA = 3000;
const JANELA_DO_LIMITE_EM_SEGUNDOS = 60;
// Os 15 minutos de vida do access token, com um minuto de folga.
const PRAZO_DAS_CONTAS_EXCLUIDAS_EM_SEGUNDOS = 16 * 60;

async function iniciar(): Promise<void> {
  const chaves = createRemoteJWKSet(new URL(lerVariavel('OIDC_ENDERECO_DAS_CHAVES')));

  // A conexão vem das variáveis PGHOST, PGUSER, PGPASSWORD e PGDATABASE.
  const banco = new Pool();

  // Sem fila de espera, o comando falha na hora quando o Redis está fora, em vez de segurar a requisição.
  const redis = createClient({
    url: lerVariavel('REDIS_ENDERECO'),
    password: lerVariavel('REDIS_SENHA'),
    disableOfflineQueue: true,
  });

  redis.on('error', (erro) => console.error('Redis:', erro.message));

  await redis.connect();

  const aplicacao = criarAplicacao({
    validadorDeToken: new ValidadorDeTokenJwt(chaves, lerVariavel('OIDC_EMISSOR'), lerVariavel('OIDC_AUDIENCIA')),
    repositorioDeCarteiras: new RepositorioDeCarteirasNoPostgres(banco),
    repositorioDeSimulacoes: new RepositorioDeSimulacoesNoPostgres(banco),
    motorDeCalculo: new MotorDeCalculoHttp(lerVariavel('CALCULO_ENDERECO')),
    dadosDoTitular: new DadosDoTitularNoPostgres(banco),
    limitador: new LimitadorNoRedis(redis, {
      maximo: Number(lerVariavel('LIMITE_DE_REQUISICOES_POR_MINUTO')),
      janelaEmSegundos: JANELA_DO_LIMITE_EM_SEGUNDOS,
    }),
    origemPermitida: lerVariavel('ORIGEM_PERMITIDA'),
    contas: {
      provedor: new ContasNoKeycloak({
        endereco: lerVariavel('KEYCLOAK_ENDERECO_INTERNO'),
        realm: lerVariavel('KEYCLOAK_REALM'),
        cliente: lerVariavel('OIDC_AUDIENCIA'),
        segredo: lerVariavel('GATEWAY_SEGREDO_CLIENTE'),
      }),
      excluidas: new ContasExcluidasNoRedis(redis, PRAZO_DAS_CONTAS_EXCLUIDAS_EM_SEGUNDOS),
    },
  });

  const servidor = aplicacao.listen(PORTA);

  process.on('SIGTERM', () => servidor.close(() => void Promise.all([banco.end(), redis.close()])));
}

iniciar().catch(encerrarComErro);
