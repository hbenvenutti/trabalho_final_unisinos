import { Pool, PoolClient } from 'pg';

import { CarteiraGuardada, DadosDoTitular, DadosGuardados, RegistroGuardado } from '../aplicacao/portas';
import { EventoDeAuditoria, EventoDoUsuario } from '../dominio/auditoria';
import { gravarEventoDeAuditoria } from './auditoriaNoPostgres';
import { lerSimulacoesDoUsuario } from './repositorioDeSimulacoesNoPostgres';
import { executarEmTransacao } from './transacao';

const SELECIONAR_CARTEIRAS = `
  SELECT c.id, c.nome, c.criada_em AS "criadaEm",
         json_agg(json_build_object(
           'codigo', a.codigo,
           'valorAtualEmCentavos', a.valor_atual_centavos,
           'pesoAlvoEmPontosBase', a.peso_alvo_pontos_base
         ) ORDER BY a.posicao) AS ativos
    FROM carteira c
    JOIN ativo a ON a.carteira_id = c.id
   WHERE c.usuario_id = $1
   GROUP BY c.id
   ORDER BY c.criada_em, c.id`;

const SELECIONAR_AUDITORIA = `
  SELECT acao, recurso, registrada_em AS "registradaEm"
    FROM auditoria
   WHERE usuario_id = $1
   ORDER BY registrada_em, id`;

export class DadosDoTitularNoPostgres implements DadosDoTitular {
  constructor(private readonly banco: Pool) {}

  reunir(evento: EventoDoUsuario): Promise<DadosGuardados> {
    return executarEmTransacao(this.banco, async (conexao) => {
      const dados = await ler(conexao, evento.usuarioId);

      await registrar(conexao, evento);

      return dados;
    });
  }

  eliminar(usuarioId: string, evento: EventoDeAuditoria, antesDeConfirmar: () => Promise<void>): Promise<void> {
    return executarEmTransacao(this.banco, async (conexao) => {
      // As chaves estrangeiras apagam carteiras, ativos e simulações e deixam nulo o usuário na auditoria.
      await conexao.query('DELETE FROM usuario WHERE id = $1', [usuarioId]);

      await gravarEventoDeAuditoria(conexao, evento);

      await antesDeConfirmar();
    });
  }
}

async function ler(conexao: PoolClient, usuarioId: string): Promise<DadosGuardados> {
  const usuario = await conexao.query<{ criadoEm: Date }>(
    'SELECT criado_em AS "criadoEm" FROM usuario WHERE id = $1',
    [usuarioId],
  );

  const carteiras = await conexao.query<CarteiraGuardada>(SELECIONAR_CARTEIRAS, [usuarioId]);

  const simulacoes = await lerSimulacoesDoUsuario(conexao, usuarioId);

  const auditoria = await conexao.query<RegistroGuardado>(SELECIONAR_AUDITORIA, [usuarioId]);

  return {
    primeiroRegistroEm: usuario.rows[0]?.criadoEm ?? null,
    carteiras: carteiras.rows,
    simulacoes,
    auditoria: auditoria.rows,
  };
}

// A auditoria aponta para o usuário, que ainda não tem linha se nunca gravou uma carteira.
async function registrar(conexao: PoolClient, evento: EventoDoUsuario): Promise<void> {
  await conexao.query('INSERT INTO usuario (id) VALUES ($1) ON CONFLICT (id) DO NOTHING', [evento.usuarioId]);

  await gravarEventoDeAuditoria(conexao, evento);
}
