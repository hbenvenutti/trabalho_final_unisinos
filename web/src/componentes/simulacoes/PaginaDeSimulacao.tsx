import { useEffect } from 'react';

import { Carteira } from '../../carteiras/carteira';
import { usarDespacho, usarSeletor } from '../../estado/loja';
import { paginaAberta } from '../../estado/navegacao';
import { carregarHistorico, simulacaoFechada } from '../../estado/simulacoes';
import { AvisoDeRisco } from '../AvisoDeRisco';
import { TituloDaPagina } from '../TituloDaPagina';
import { FormularioDeAporte } from './FormularioDeAporte';
import { HistoricoDeSimulacoes } from './HistoricoDeSimulacoes';
import { ResultadoDaSimulacao } from './ResultadoDaSimulacao';

export function PaginaDeSimulacao({ carteira }: { carteira: Carteira }) {
  const despachar = usarDespacho();
  const { resultado, falha } = usarSeletor((estado) => estado.simulacoes);

  useEffect(() => {
    void despachar(carregarHistorico(carteira.id));
  }, [despachar, carteira.id]);

  return (
    <>
      <TituloDaPagina>{`Simular aporte em ${carteira.nome}`}</TituloDaPagina>

      <AvisoDeRisco />

      <p>A simulação só calcula: nada é comprado nem vendido.</p>

      <div className="acoes">
        <button type="button" className="botao-secundario" onClick={() => despachar(simulacaoFechada())}>
          Voltar para as carteiras
        </button>

        <button type="button" className="botao-secundario" onClick={() => despachar(paginaAberta('metodologia'))}>
          Como o cálculo funciona
        </button>
      </div>

      <FormularioDeAporte carteiraId={carteira.id} />

      {falha && (
        <p role="alert" className="falha">
          {falha}
        </p>
      )}

      {resultado && <ResultadoDaSimulacao simulacao={resultado} />}

      <HistoricoDeSimulacoes carteiraId={carteira.id} />
    </>
  );
}
