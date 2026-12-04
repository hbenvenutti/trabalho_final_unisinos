import { Pool, PoolClient } from 'pg';

import { RepositorioDeCarteiras } from '../aplicacao/portas';
import { Ativo } from '../dominio/ativo';
import { EventoDeAuditoria } from '../dominio/auditoria';
import { Carteira } from '../dominio/carteira';
import { RecursoNaoEncontrado } from '../dominio/erros';
import { gravarEventoDeAuditoria } from './auditoriaNoPostgres';
import { executarEmTransacao } from './transacao';

const FORMATO_DE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SELECIONAR_CARTEIRAS = `
  SELECT c.id, c.usuario_id, c.nome, a.codigo, a.valor_atual_centavos, a.peso_alvo_pontos_base
    FROM carteira c
    JOIN ativo a ON a.carteira_id = c.id`;

const ORDEM = 'ORDER BY c.criada_em, c.id, a.posicao';

interface Linha {
  id: string;
  usuario_id: string;
  nome: string;
  codigo: string;
  valor_atual_centavos: string;
  peso_alvo_pontos_base: number;
}

export class RepositorioDeCarteirasNoPostgres implements RepositorioDeCarteiras {
  constructor(private readonly banco: Pool) {}

  async listarDoUsuario(usuarioId: string): Promise<Carteira[]> {
    const { rows } = await this.banco.query<Linha>(`${SELECIONAR_CARTEIRAS} WHERE c.usuario_id = $1 ${ORDEM}`, [
      usuarioId,
    ]);

    return agruparPorCarteira(rows);
  }

  async buscarPorId(id: string): Promise<Carteira | undefined> {
    if (!FORMATO_DE_UUID.test(id)) {
      return undefined;
    }

    const { rows } = await this.banco.query<Linha>(`${SELECIONAR_CARTEIRAS} WHERE c.id = $1 ${ORDEM}`, [id]);

    return agruparPorCarteira(rows)[0];
  }

  async criar(carteira: Carteira, evento: EventoDeAuditoria): Promise<void> {
    await executarEmTransacao(this.banco, async (conexao) => {
      await conexao.query('INSERT INTO usuario (id) VALUES ($1) ON CONFLICT (id) DO NOTHING', [carteira.usuarioId]);

      await conexao.query('INSERT INTO carteira (id, usuario_id, nome) VALUES ($1, $2, $3)', [
        carteira.id,
        carteira.usuarioId,
        carteira.nome,
      ]);

      await inserirAtivos(conexao, carteira);

      await gravarEventoDeAuditoria(conexao, evento);
    });
  }

  async atualizar(carteira: Carteira, evento: EventoDeAuditoria): Promise<void> {
    await executarEmTransacao(this.banco, async (conexao) => {
      // O UPDATE vem primeiro para bloquear a linha enquanto os ativos são substituídos.
      const { rowCount } = await conexao.query('UPDATE carteira SET nome = $2 WHERE id = $1', [
        carteira.id,
        carteira.nome,
      ]);

      exigirLinhaAfetada(rowCount);

      await conexao.query('DELETE FROM ativo WHERE carteira_id = $1', [carteira.id]);

      await inserirAtivos(conexao, carteira);

      await gravarEventoDeAuditoria(conexao, evento);
    });
  }

  async remover(id: string, evento: EventoDeAuditoria): Promise<void> {
    await executarEmTransacao(this.banco, async (conexao) => {
      const { rowCount } = await conexao.query('DELETE FROM carteira WHERE id = $1', [id]);

      exigirLinhaAfetada(rowCount);

      await gravarEventoDeAuditoria(conexao, evento);
    });
  }
}

function exigirLinhaAfetada(quantidade: number | null): void {
  if (quantidade === 0) {
    throw new RecursoNaoEncontrado('Carteira não encontrada.');
  }
}

async function inserirAtivos(conexao: PoolClient, { id, ativos }: Carteira): Promise<void> {
  for (const [posicao, ativo] of ativos.entries()) {
    await conexao.query(
      `INSERT INTO ativo (carteira_id, posicao, codigo, valor_atual_centavos, peso_alvo_pontos_base)
       VALUES ($1, $2, $3, $4, $5)`,
      [id, posicao, ativo.codigo, ativo.valorAtualEmCentavos, ativo.pesoAlvoEmPontosBase],
    );
  }
}

function agruparPorCarteira(linhas: readonly Linha[]): Carteira[] {
  const carteiras = new Map<string, Carteira & { ativos: Ativo[] }>();

  for (const linha of linhas) {
    const carteira = carteiras.get(linha.id) ?? {
      id: linha.id,
      usuarioId: linha.usuario_id,
      nome: linha.nome,
      ativos: [],
    };

    carteira.ativos.push(converterAtivo(linha));

    carteiras.set(linha.id, carteira);
  }

  return [...carteiras.values()];
}

function converterAtivo(linha: Linha): Ativo {
  return {
    codigo: linha.codigo,
    valorAtualEmCentavos: Number(linha.valor_atual_centavos),
    pesoAlvoEmPontosBase: linha.peso_alvo_pontos_base,
  };
}
