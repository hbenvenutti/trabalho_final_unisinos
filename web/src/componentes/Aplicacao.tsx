import { descreverAndamento } from '../estado/carteiras';
import { usarSeletor } from '../estado/loja';
import { descreverMeusDados } from '../estado/meusDados';
import { descreverSimulacao } from '../estado/simulacoes';
import { Cabecalho } from './Cabecalho';
import { PaginaDeCarteiras } from './carteiras/PaginaDeCarteiras';
import { PaginaDeEntrada } from './PaginaDeEntrada';
import { PaginaDeMetodologia } from './PaginaDeMetodologia';
import { PaginaDosMeusDados } from './PaginaDosMeusDados';

const ID_DO_CONTEUDO = 'conteudo';

const PAGINAS_SOBREPOSTAS = { metodologia: PaginaDeMetodologia, meusDados: PaginaDosMeusDados };

export function Aplicacao() {
  const { verificando, sessao, aviso, falha } = usarSeletor((estado) => estado.sessao);
  const pagina = usarSeletor((estado) => estado.navegacao.pagina);
  const andamento = usarSeletor((estado) => {
    if (estado.navegacao.pagina === 'meusDados') {
      return descreverMeusDados(estado.meusDados);
    }

    return estado.simulacoes.carteiraId ? descreverSimulacao(estado.simulacoes) : descreverAndamento(estado.carteiras);
  });
  const PaginaSobreposta = pagina === 'inicio' ? null : PAGINAS_SOBREPOSTAS[pagina];

  return (
    <>
      <a className="pular-para-o-conteudo" href={`#${ID_DO_CONTEUDO}`}>
        Pular para o conteúdo
      </a>

      <Cabecalho sessao={sessao} />

      <main id={ID_DO_CONTEUDO} tabIndex={-1}>
        {/* A região fica sempre na página para o leitor de tela anunciar cada mudança de texto. */}
        <p role="status" className="aviso">
          {verificando ? 'Verificando sua sessão…' : (aviso ?? andamento)}
        </p>

        {falha && (
          <p role="alert" className="falha">
            {falha}
          </p>
        )}

        {/* Escondida, e não removida, para não apagar o que está sendo digitado. */}
        <div className="pagina" hidden={PaginaSobreposta !== null}>
          {sessao ? <PaginaDeCarteiras /> : <PaginaDeEntrada verificando={verificando} />}
        </div>

        {PaginaSobreposta && (
          <div className="pagina">
            <PaginaSobreposta />
          </div>
        )}
      </main>

      <footer>
        <p>Protótipo acadêmico desenvolvido como Trabalho de Conclusão de Curso na Unisinos.</p>
      </footer>
    </>
  );
}
