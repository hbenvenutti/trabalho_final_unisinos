import { useEffect } from 'react';

import { carregarCarteiras } from '../../estado/carteiras';
import { usarDespacho, usarSeletor } from '../../estado/loja';
import { PaginaDeSimulacao } from '../simulacoes/PaginaDeSimulacao';
import { FormularioDeCarteira } from './FormularioDeCarteira';
import { ListaDeCarteiras } from './ListaDeCarteiras';

export function PaginaDeCarteiras() {
  const despachar = usarDespacho();
  const { edicao, lista } = usarSeletor((estado) => estado.carteiras);
  const carteiraSimulada = usarSeletor((estado) =>
    estado.carteiras.lista.find((carteira) => carteira.id === estado.simulacoes.carteiraId),
  );

  useEffect(() => {
    void despachar(carregarCarteiras());
  }, [despachar]);

  if (carteiraSimulada) {
    return <PaginaDeSimulacao carteira={carteiraSimulada} />;
  }

  if (!edicao) {
    return <ListaDeCarteiras />;
  }

  return <FormularioDeCarteira carteira={lista.find((carteira) => carteira.id === edicao.carteiraId)} />;
}
