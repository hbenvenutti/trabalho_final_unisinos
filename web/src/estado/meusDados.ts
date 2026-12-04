import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import { Sessao } from '../autenticacao/provedorDeIdentidade';
import { Extras } from './extras';
import { sessaoEncerrada } from './sessao';

export const NOME_DO_ARQUIVO = 'meus-dados.json';

export interface EstadoDosMeusDados {
  readonly situacao: 'inicial' | 'preparando' | 'gerado' | 'falha';
  readonly falha: string | null;
  readonly excluindo: boolean;
  readonly falhaDaExclusao: string | null;
}

interface Configuracao extends Extras {
  state: { meusDados: EstadoDosMeusDados; sessao: { sessao: Sessao | null } };
}

const ESTADO_INICIAL: EstadoDosMeusDados = {
  situacao: 'inicial',
  falha: null,
  excluindo: false,
  falhaDaExclusao: null,
};

const CONTA_EXCLUIDA = 'Sua conta e seus dados foram excluídos.';

export const baixarMeusDados = createAsyncThunk<void, void, Configuracao>(
  'meusDados/baixar',
  async (_, { extra, getState }) => {
    const dados = await extra.titular.exportar();

    // Se a sessão terminou durante o preparo, os dados não são entregues.
    if (!getState().sessao.sessao) {
      return;
    }

    extra.salvarArquivo(NOME_DO_ARQUIVO, JSON.stringify(dados, null, 2));
  },
  { condition: (_, { getState }) => getState().meusDados.situacao !== 'preparando' },
);

export const excluirConta = createAsyncThunk<void, void, Configuracao>(
  'meusDados/excluirConta',
  async (_, { extra, dispatch }) => {
    await extra.titular.excluirConta();

    // A conta já não existe: mesmo que os tokens não possam ser apagados, a sessão acaba aqui.
    await extra.provedor.descartarSessao().catch(() => undefined);

    dispatch(sessaoEncerrada(CONTA_EXCLUIDA));
  },
  { condition: (_, { getState }) => !getState().meusDados.excluindo },
);

const fatia = createSlice({
  name: 'meusDados',
  initialState: ESTADO_INICIAL,
  reducers: {},
  extraReducers: (construtor) => {
    construtor
      .addCase(sessaoEncerrada, () => ESTADO_INICIAL)
      .addCase(baixarMeusDados.pending, (estado) => {
        estado.situacao = 'preparando';
        estado.falha = null;
      })
      .addCase(excluirConta.pending, (estado) => {
        estado.excluindo = true;
        estado.falhaDaExclusao = null;
      })
      .addCase(excluirConta.rejected, (estado, { error, meta }) => {
        if (meta.condition || !estado.excluindo) {
          return;
        }

        estado.excluindo = false;
        estado.falhaDaExclusao = error.message ?? null;
      })
      .addCase(baixarMeusDados.fulfilled, (estado) => {
        // Uma resposta atrasada, de antes do fim da sessão, é ignorada.
        if (estado.situacao === 'preparando') {
          estado.situacao = 'gerado';
        }
      })
      .addCase(baixarMeusDados.rejected, (estado, { error, meta }) => {
        if (meta.condition || estado.situacao !== 'preparando') {
          return;
        }

        estado.situacao = 'falha';
        estado.falha = error.message ?? null;
      });
  },
});

export const reducerDosMeusDados = fatia.reducer;

export function descreverMeusDados({ situacao, excluindo }: EstadoDosMeusDados): string | null {
  if (excluindo) {
    return 'Excluindo sua conta…';
  }

  if (situacao === 'preparando') {
    return 'Preparando o arquivo…';
  }

  return situacao === 'gerado' ? `O arquivo ${NOME_DO_ARQUIVO} foi gerado.` : null;
}
