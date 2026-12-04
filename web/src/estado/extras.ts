import { ProvedorDeIdentidade } from '../autenticacao/provedorDeIdentidade';
import { ServicoDeCarteiras } from '../carteiras/servicoDeCarteiras';
import { ServicoDeSimulacoes } from '../simulacoes/servicoDeSimulacoes';
import { SalvarArquivo } from '../titular/salvarArquivoNoNavegador';
import { ServicoDoTitular } from '../titular/servicoDoTitular';

/** O que as ações assíncronas usam para falar com o mundo de fora; nos testes entram versões falsas. */
export interface Extras {
  extra: {
    readonly provedor: ProvedorDeIdentidade;
    readonly carteiras: ServicoDeCarteiras;
    readonly simulacoes: ServicoDeSimulacoes;
    readonly titular: ServicoDoTitular;
    readonly salvarArquivo: SalvarArquivo;
  };
}
