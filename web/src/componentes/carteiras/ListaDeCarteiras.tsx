import { useEffect, useRef } from 'react';

import { carregarCarteiras, edicaoAberta } from '../../estado/carteiras';
import { usarDespacho, usarSeletor } from '../../estado/loja';
import { simulacaoAberta } from '../../estado/simulacoes';
import { AvisoDeRisco } from '../AvisoDeRisco';
import { TabelaDeAtivos } from './TabelaDeAtivos';

export function ListaDeCarteiras() {
  const despachar = usarDespacho();
  const { situacao, lista, falha, retornouDaEdicao } = usarSeletor((estado) => estado.carteiras);
  const retornouDaSimulacao = usarSeletor((estado) => estado.simulacoes.retornouDaSimulacao);
  const titulo = useRef<HTMLHeadingElement>(null);

  // Ao voltar de outra tela o foco vem para o título; na abertura da página ele não é movido.
  useEffect(() => {
    if (retornouDaEdicao || retornouDaSimulacao) {
      titulo.current?.focus();
    }
  }, [retornouDaEdicao, retornouDaSimulacao]);

  function tentarDeNovo() {
    // O botão some durante a nova tentativa, então o foco vai antes para o título.
    titulo.current?.focus();

    void despachar(carregarCarteiras());
  }

  return (
    <>
      <h1 ref={titulo} tabIndex={-1}>
        Minhas carteiras
      </h1>

      <AvisoDeRisco />

      {situacao === 'falha' && (
        <>
          <p role="alert" className="falha">
            {falha}
          </p>

          <button type="button" className="botao-principal" onClick={tentarDeNovo}>
            Tentar de novo
          </button>
        </>
      )}

      {situacao === 'pronta' && (
        <>
          {lista.length === 0 && <p>Você ainda não cadastrou uma carteira.</p>}

          <button type="button" className="botao-principal" onClick={() => despachar(edicaoAberta(null))}>
            Nova carteira
          </button>

          {lista.map((carteira) => (
            <section key={carteira.id} className="carteira">
              <h2>{carteira.nome}</h2>

              <TabelaDeAtivos carteira={carteira} />

              <div className="acoes">
                <button type="button" className="botao-principal" onClick={() => despachar(simulacaoAberta(carteira.id))}>
                  Simular aporte<span className="somente-leitor"> em {carteira.nome}</span>
                </button>

                <button type="button" className="botao-secundario" onClick={() => despachar(edicaoAberta(carteira.id))}>
                  Editar<span className="somente-leitor"> {carteira.nome}</span>
                </button>
              </div>
            </section>
          ))}
        </>
      )}
    </>
  );
}
