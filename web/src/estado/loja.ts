import { configureStore } from '@reduxjs/toolkit';
import { useDispatch, useSelector } from 'react-redux';

import { reducerDasCarteiras } from './carteiras';
import { Extras } from './extras';
import { reducerDosMeusDados } from './meusDados';
import { reducerDaNavegacao } from './navegacao';
import { reducerDaSessao, sessaoEncerrada } from './sessao';
import { reducerDasSimulacoes } from './simulacoes';

export function criarLoja(dependencias: Extras['extra']) {
  const loja = configureStore({
    reducer: {
      sessao: reducerDaSessao,
      carteiras: reducerDasCarteiras,
      simulacoes: reducerDasSimulacoes,
      meusDados: reducerDosMeusDados,
      navegacao: reducerDaNavegacao,
    },
    middleware: (padrao) => padrao({ thunk: { extraArgument: dependencias } }),
  });

  dependencias.provedor.aoEncerrarSessao(() => loja.dispatch(sessaoEncerrada()));

  return loja;
}

export type Loja = ReturnType<typeof criarLoja>;

export const usarDespacho = useDispatch.withTypes<Loja['dispatch']>();

export const usarSeletor = useSelector.withTypes<ReturnType<Loja['getState']>>();
