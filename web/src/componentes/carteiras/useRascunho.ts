import { useState } from 'react';

import { Carteira } from '../../carteiras/carteira';
import { CampoDoAtivo, criarAtivoEmBranco, criarRascunho, Rascunho } from '../../carteiras/rascunho';

export function useRascunho(carteira?: Carteira) {
  const [rascunho, definirRascunho] = useState<Rascunho>(() => criarRascunho(carteira));

  return {
    rascunho,

    mudarNome(nome: string) {
      definirRascunho((atual) => ({ ...atual, nome }));
    },

    mudarAtivo(chave: number, campo: CampoDoAtivo, valor: string) {
      definirRascunho((atual) => ({
        ...atual,
        ativos: atual.ativos.map((ativo) => (ativo.chave === chave ? { ...ativo, [campo]: valor } : ativo)),
      }));
    },

    adicionarAtivo() {
      definirRascunho((atual) => {
        const proximaChave = Math.max(...atual.ativos.map((ativo) => ativo.chave)) + 1;

        return { ...atual, ativos: [...atual.ativos, criarAtivoEmBranco(proximaChave)] };
      });
    },

    removerAtivo(chave: number) {
      definirRascunho((atual) => ({ ...atual, ativos: atual.ativos.filter((ativo) => ativo.chave !== chave) }));
    },
  };
}
