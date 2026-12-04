import { createSlice } from '@reduxjs/toolkit';

import { sessaoEncerrada } from './sessao';

export type Pagina = 'inicio' | 'metodologia' | 'meusDados';

const ESTADO_INICIAL: { pagina: Pagina } = { pagina: 'inicio' };

const fatia = createSlice({
  name: 'navegacao',
  initialState: ESTADO_INICIAL,
  reducers: {
    paginaAberta: (estado, { payload }: { payload: Pagina }) => {
      estado.pagina = payload;
    },
  },
  extraReducers: (construtor) => {
    // Quem perde a sessão volta ao início, onde está o botão de entrar.
    construtor.addCase(sessaoEncerrada, () => ESTADO_INICIAL);
  },
});

export const { paginaAberta } = fatia.actions;

export const reducerDaNavegacao = fatia.reducer;
