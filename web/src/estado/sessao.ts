import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';

import { Sessao } from '../autenticacao/provedorDeIdentidade';
import { Extras } from './extras';

export interface EstadoDaSessao {
  readonly verificando: boolean;
  readonly sessao: Sessao | null;
  readonly aviso: string | null;
  readonly falha: string | null;
}

const ESTADO_INICIAL: EstadoDaSessao = { verificando: true, sessao: null, aviso: null, falha: null };

export const iniciarSessao = createAsyncThunk<Sessao | null, void, Extras>('sessao/iniciar', (_, { extra }) =>
  extra.provedor.recuperarSessao(),
);

export const entrar = createAsyncThunk<void, void, Extras>('sessao/entrar', (_, { extra }) => extra.provedor.entrar());

export const sair = createAsyncThunk<void, void, Extras>('sessao/sair', (_, { extra }) => extra.provedor.sair());

const fatia = createSlice({
  name: 'sessao',
  initialState: ESTADO_INICIAL,
  reducers: {
    sessaoEncerrada: (_estado, { payload }: PayloadAction<string | undefined>) => ({
      ...ESTADO_INICIAL,
      verificando: false,
      aviso: payload ?? 'Sua sessão terminou. Entre novamente.',
    }),
  },
  extraReducers: (construtor) => {
    construtor
      .addCase(iniciarSessao.fulfilled, (_estado, { payload }) => ({
        ...ESTADO_INICIAL,
        verificando: false,
        sessao: payload,
      }))
      .addCase(iniciarSessao.rejected, () => ({
        ...ESTADO_INICIAL,
        verificando: false,
        falha: 'Não foi possível concluir o acesso. Selecione Entrar para tentar de novo.',
      }))
      .addCase(entrar.rejected, (estado) => {
        estado.falha = 'Não foi possível abrir a tela de login. Aguarde um momento e tente de novo.';
      })
      .addCase(sair.rejected, (estado) => {
        estado.falha = 'Não foi possível sair. Aguarde um momento e tente de novo, ou feche a aba.';
      });
  },
});

export const { sessaoEncerrada } = fatia.actions;

export const reducerDaSessao = fatia.reducer;
