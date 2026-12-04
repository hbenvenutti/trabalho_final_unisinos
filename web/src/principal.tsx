import '@fontsource/atkinson-hyperlegible/latin-400.css';
import '@fontsource/atkinson-hyperlegible/latin-700.css';
import './estilos.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';

import { ClienteDaApi } from './api/clienteDaApi';
import { criarProvedorOidc } from './autenticacao/criarProvedorOidc';
import { ServicoDeCarteirasHttp } from './carteiras/servicoDeCarteirasHttp';
import { Aplicacao } from './componentes/Aplicacao';
import { criarLoja } from './estado/loja';
import { iniciarSessao } from './estado/sessao';
import { ServicoDeSimulacoesHttp } from './simulacoes/servicoDeSimulacoesHttp';
import { salvarArquivoNoNavegador } from './titular/salvarArquivoNoNavegador';
import { ServicoDoTitularHttp } from './titular/servicoDoTitularHttp';

const provedor = criarProvedorOidc(window);

const api = new ClienteDaApi(window.fetch.bind(window), provedor);

const loja = criarLoja({
  provedor,
  carteiras: new ServicoDeCarteirasHttp(api),
  simulacoes: new ServicoDeSimulacoesHttp(api),
  titular: new ServicoDoTitularHttp(api),
  salvarArquivo: salvarArquivoNoNavegador,
});

// Fora de um efeito para o retorno do login ser processado uma única vez.
void loja.dispatch(iniciarSessao());

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <Provider store={loja}>
      <Aplicacao />
    </Provider>
  </StrictMode>,
);
