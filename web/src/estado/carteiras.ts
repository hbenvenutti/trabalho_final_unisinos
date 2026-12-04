import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';

import { Carteira, DadosDaCarteira } from '../carteiras/carteira';
import { Extras } from './extras';
import { sessaoEncerrada } from './sessao';

export interface Edicao {
  /** Nulo quando a carteira ainda não existe. */
  readonly carteiraId: string | null;
}

export interface EstadoDasCarteiras {
  readonly situacao: 'inicial' | 'carregando' | 'pronta' | 'falha';
  readonly lista: Carteira[];
  readonly edicao: Edicao | null;
  readonly retornouDaEdicao: boolean;
  readonly salvando: boolean;
  readonly aviso: string | null;
  readonly falha: string | null;
}

export interface PedidoDeGravacao extends Edicao {
  readonly dados: DadosDaCarteira;
}

interface Configuracao extends Extras {
  state: { carteiras: EstadoDasCarteiras };
}

const ESTADO_INICIAL: EstadoDasCarteiras = {
  situacao: 'inicial',
  lista: [],
  edicao: null,
  retornouDaEdicao: false,
  salvando: false,
  aviso: null,
  falha: null,
};

export const carregarCarteiras = createAsyncThunk<Carteira[], void, Configuracao>(
  'carteiras/carregar',
  (_, { extra }) => extra.carteiras.listar(),
  { condition: (_, { getState }) => getState().carteiras.situacao !== 'carregando' },
);

export const salvarCarteira = createAsyncThunk<Carteira, PedidoDeGravacao, Configuracao>(
  'carteiras/salvar',
  ({ carteiraId, dados }, { extra }) =>
    carteiraId ? extra.carteiras.alterar(carteiraId, dados) : extra.carteiras.criar(dados),
  { condition: (_, { getState }) => !getState().carteiras.salvando },
);

const fatia = createSlice({
  name: 'carteiras',
  initialState: ESTADO_INICIAL,
  reducers: {
    edicaoAberta: (estado, { payload }: { payload: string | null }) => {
      estado.edicao = { carteiraId: payload };
      estado.aviso = null;
      estado.falha = null;
    },
    edicaoFechada: (estado) => {
      estado.edicao = null;
      estado.retornouDaEdicao = true;
      estado.falha = null;
    },
    falhaDescartada: (estado) => {
      estado.falha = null;
    },
  },
  extraReducers: (construtor) => {
    construtor
      // Os dados de uma pessoa não podem continuar na memória depois que a sessão dela termina.
      .addCase(sessaoEncerrada, () => ESTADO_INICIAL)
      .addCase(carregarCarteiras.pending, (estado) => {
        estado.situacao = 'carregando';
        estado.falha = null;
      })
      .addCase(carregarCarteiras.fulfilled, (estado, { payload }) => {
        // Uma resposta atrasada, de antes do fim da sessão, é ignorada.
        if (estado.situacao !== 'carregando') {
          return;
        }

        estado.situacao = 'pronta';
        estado.lista = payload;
      })
      .addCase(carregarCarteiras.rejected, (estado, { error, meta }) => {
        if (meta.condition || estado.situacao !== 'carregando') {
          return;
        }

        estado.situacao = 'falha';
        estado.falha = error.message ?? null;
      })
      .addCase(salvarCarteira.pending, (estado) => {
        estado.salvando = true;
        estado.falha = null;
      })
      .addCase(salvarCarteira.fulfilled, (estado, { payload }) => {
        if (!estado.salvando) {
          return;
        }

        const posicao = estado.lista.findIndex((carteira) => carteira.id === payload.id);

        estado.lista.splice(posicao < 0 ? estado.lista.length : posicao, 1, payload);
        estado.salvando = false;
        estado.edicao = null;
        estado.retornouDaEdicao = true;
        estado.aviso = `Carteira "${payload.nome}" salva.`;
      })
      .addCase(salvarCarteira.rejected, (estado, { error, meta }) => {
        if (meta.condition || !estado.salvando) {
          return;
        }

        estado.salvando = false;
        estado.falha = error.message ?? null;
      });
  },
});

export const { edicaoAberta, edicaoFechada, falhaDescartada } = fatia.actions;

export const reducerDasCarteiras = fatia.reducer;

export function descreverAndamento({ situacao, aviso }: EstadoDasCarteiras): string | null {
  return situacao === 'carregando' ? 'Carregando suas carteiras…' : aviso;
}
