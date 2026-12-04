import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import { Simulacao } from '../simulacoes/simulacao';
import { resumirRecomendacao } from '../simulacoes/textos';
import { Extras } from './extras';
import { sessaoEncerrada } from './sessao';

export interface EstadoDasSimulacoes {
  /** Nula quando a tela de simulação está fechada. */
  readonly carteiraId: string | null;
  readonly situacaoDoHistorico: 'carregando' | 'pronta' | 'falha';
  readonly historico: Simulacao[];
  readonly falhaDoHistorico: string | null;
  readonly calculando: boolean;
  readonly resultado: Simulacao | null;
  readonly falha: string | null;
  readonly retornouDaSimulacao: boolean;
}

export interface PedidoDeSimulacao {
  readonly carteiraId: string;
  readonly aporteEmCentavos: number;
}

interface Configuracao extends Extras {
  state: { simulacoes: EstadoDasSimulacoes };
}

const ESTADO_INICIAL: EstadoDasSimulacoes = {
  carteiraId: null,
  situacaoDoHistorico: 'carregando',
  historico: [],
  falhaDoHistorico: null,
  calculando: false,
  resultado: null,
  falha: null,
  retornouDaSimulacao: false,
};

export const carregarHistorico = createAsyncThunk<Simulacao[], string, Configuracao>(
  'simulacoes/carregarHistorico',
  (carteiraId, { extra }) => extra.simulacoes.listar(carteiraId),
);

export const simularAporte = createAsyncThunk<Simulacao, PedidoDeSimulacao, Configuracao>(
  'simulacoes/simular',
  ({ carteiraId, aporteEmCentavos }, { extra }) => extra.simulacoes.simular(carteiraId, aporteEmCentavos),
  { condition: (_, { getState }) => !getState().simulacoes.calculando },
);

const fatia = createSlice({
  name: 'simulacoes',
  initialState: ESTADO_INICIAL,
  reducers: {
    simulacaoAberta: (_, { payload }: { payload: string }) => ({ ...ESTADO_INICIAL, carteiraId: payload }),
    simulacaoFechada: () => ({ ...ESTADO_INICIAL, retornouDaSimulacao: true }),
  },
  extraReducers: (construtor) => {
    construtor
      .addCase(sessaoEncerrada, () => ESTADO_INICIAL)
      .addCase(carregarHistorico.pending, (estado) => {
        estado.situacaoDoHistorico = 'carregando';
        estado.falhaDoHistorico = null;
      })
      // Respostas de uma carteira que já não está aberta são ignoradas.
      .addCase(carregarHistorico.fulfilled, (estado, { payload, meta }) => {
        if (estado.carteiraId !== meta.arg) {
          return;
        }

        estado.situacaoDoHistorico = 'pronta';
        estado.historico = payload;
      })
      .addCase(carregarHistorico.rejected, (estado, { error, meta }) => {
        if (estado.carteiraId !== meta.arg) {
          return;
        }

        estado.situacaoDoHistorico = 'falha';
        estado.falhaDoHistorico = error.message ?? null;
      })
      .addCase(simularAporte.pending, (estado) => {
        estado.calculando = true;
        estado.resultado = null;
        estado.falha = null;
      })
      .addCase(simularAporte.fulfilled, (estado, { payload }) => {
        if (!estado.calculando || estado.carteiraId !== payload.carteiraId) {
          return;
        }

        estado.calculando = false;
        estado.resultado = payload;
        estado.historico.unshift(payload);
      })
      .addCase(simularAporte.rejected, (estado, { error, meta }) => {
        if (meta.condition || estado.carteiraId !== meta.arg.carteiraId) {
          return;
        }

        estado.calculando = false;
        estado.falha = error.message ?? null;
      });
  },
});

export const { simulacaoAberta, simulacaoFechada } = fatia.actions;

export const reducerDasSimulacoes = fatia.reducer;

export function descreverSimulacao({ calculando, resultado }: EstadoDasSimulacoes): string | null {
  if (calculando) {
    return 'Calculando…';
  }

  return resultado ? resumirRecomendacao(resultado) : null;
}
