import { Pool, PoolClient } from 'pg';

import { RepositorioDeSimulacoes } from '../aplicacao/portas';
import { EventoDeAuditoria } from '../dominio/auditoria';
import { RecursoNaoEncontrado } from '../dominio/erros';
import { Recomendacao, Simulacao } from '../dominio/simulacao';
import { gravarEventoDeAuditoria } from './auditoriaNoPostgres';
import { executarEmTransacao } from './transacao';

const CHAVE_ESTRANGEIRA_VIOLADA = '23503';

const SELECIONAR_SIMULACOES = `
  SELECT s.id, s.carteira_id, s.aporte_centavos, s.aporte_minimo_centavos, s.versao_algoritmo, s.criada_em,
         json_agg(json_build_object(
           'codigo', r.codigo_ativo,
           'aporteEmCentavos', r.aporte_centavos,
           'pesoAlvoEmPontosBase', r.peso_alvo_pontos_base,
           'pesoAntesEmPontosBase', r.peso_antes_pontos_base,
           'pesoDepoisEmPontosBase', r.peso_depois_pontos_base
         ) ORDER BY r.posicao) AS recomendacoes
    FROM simulacao s
    JOIN recomendacao r ON r.simulacao_id = s.id`;

interface Linha {
  id: string;
  carteira_id: string;
  aporte_centavos: string;
  aporte_minimo_centavos: string | null;
  versao_algoritmo: string;
  criada_em: Date;
  recomendacoes: Recomendacao[];
}

export class RepositorioDeSimulacoesNoPostgres implements RepositorioDeSimulacoes {
  constructor(private readonly banco: Pool) {}

  async registrar(simulacao: Simulacao, evento: EventoDeAuditoria): Promise<void> {
    try {
      await executarEmTransacao(this.banco, async (conexao) => {
        await inserirSimulacao(conexao, simulacao);

        await inserirRecomendacoes(conexao, simulacao);

        await gravarEventoDeAuditoria(conexao, evento);
      });
    } catch (erro) {
      throw traduzirFalha(erro);
    }
  }

  async listarDaCarteira(carteiraId: string): Promise<Simulacao[]> {
    const { rows } = await this.banco.query<Linha>(
      `${SELECIONAR_SIMULACOES} WHERE s.carteira_id = $1 GROUP BY s.id ORDER BY s.criada_em DESC, s.id`,
      [carteiraId],
    );

    return rows.map(converter);
  }
}

/** Para a exportação, que roda na transação em curso: da mais antiga para a mais recente. */
export async function lerSimulacoesDoUsuario(conexao: PoolClient, usuarioId: string): Promise<Simulacao[]> {
  const { rows } = await conexao.query<Linha>(
    `${SELECIONAR_SIMULACOES}
       JOIN carteira c ON c.id = s.carteira_id
      WHERE c.usuario_id = $1
      GROUP BY s.id
      ORDER BY s.criada_em, s.id`,
    [usuarioId],
  );

  return rows.map(converter);
}

async function inserirSimulacao(conexao: PoolClient, simulacao: Simulacao): Promise<void> {
  await conexao.query(
    `INSERT INTO simulacao (id, carteira_id, aporte_centavos, aporte_minimo_centavos, versao_algoritmo, criada_em)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      simulacao.id,
      simulacao.carteiraId,
      simulacao.aporteEmCentavos,
      simulacao.aporteMinimoParaEquilibrarEmCentavos,
      simulacao.versaoDoAlgoritmo,
      simulacao.criadaEm,
    ],
  );
}

async function inserirRecomendacoes(conexao: PoolClient, { id, recomendacoes }: Simulacao): Promise<void> {
  for (const [posicao, recomendacao] of recomendacoes.entries()) {
    await conexao.query(
      `INSERT INTO recomendacao (simulacao_id, posicao, codigo_ativo, aporte_centavos, peso_alvo_pontos_base,
                                 peso_antes_pontos_base, peso_depois_pontos_base)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        id,
        posicao,
        recomendacao.codigo,
        recomendacao.aporteEmCentavos,
        recomendacao.pesoAlvoEmPontosBase,
        recomendacao.pesoAntesEmPontosBase,
        recomendacao.pesoDepoisEmPontosBase,
      ],
    );
  }
}

// A carteira pode ser excluída enquanto o motor calcula.
function traduzirFalha(erro: unknown): unknown {
  if ((erro as { code?: string }).code === CHAVE_ESTRANGEIRA_VIOLADA) {
    return new RecursoNaoEncontrado('Carteira não encontrada.');
  }

  return erro;
}

function converter(linha: Linha): Simulacao {
  const minimo = linha.aporte_minimo_centavos;

  return {
    id: linha.id,
    carteiraId: linha.carteira_id,
    aporteEmCentavos: Number(linha.aporte_centavos),
    aporteMinimoParaEquilibrarEmCentavos: minimo === null ? null : Number(minimo),
    versaoDoAlgoritmo: linha.versao_algoritmo,
    criadaEm: linha.criada_em,
    recomendacoes: linha.recomendacoes,
  };
}
