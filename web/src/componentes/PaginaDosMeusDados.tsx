import { usarDespacho, usarSeletor } from '../estado/loja';
import { baixarMeusDados } from '../estado/meusDados';
import { ExclusaoDaConta } from './ExclusaoDaConta';
import { TituloDaPagina } from './TituloDaPagina';

export function PaginaDosMeusDados() {
  const despachar = usarDespacho();
  const { situacao, falha } = usarSeletor((estado) => estado.meusDados);

  return (
    <>
      <TituloDaPagina>Meus dados</TituloDaPagina>

      <p>
        Baixe um arquivo JSON com os dados que esta aplicação guarda sobre você: carteiras, ativos e o registro das
        operações, junto com os dados da sua conta.
      </p>

      <p>Os registros de login ficam no serviço de autenticação e não entram no arquivo.</p>

      {falha && (
        <p role="alert" className="falha">
          {falha}
        </p>
      )}

      <button
        type="button"
        className="botao-principal"
        aria-disabled={situacao === 'preparando'}
        onClick={() => void despachar(baixarMeusDados())}
      >
        Baixar meus dados
      </button>

      <ExclusaoDaConta />
    </>
  );
}
