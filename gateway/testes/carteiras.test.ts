import { RepositorioDeCarteirasEmMemoria } from '../src/infra/repositorioDeCarteirasEmMemoria';
import { TrilhaDeAuditoriaEmMemoria } from '../src/infra/trilhaDeAuditoriaEmMemoria';
import { testarTrilhaDeAuditoria } from './cenariosDeAuditoria';
import { testarCadastroDeCarteiras } from './cenariosDeCarteira';
import { testarExclusaoDeConta } from './cenariosDeExclusaoDeConta';
import { testarExportacaoDeDados } from './cenariosDeExportacao';
import { testarSimulacoes } from './cenariosDeSimulacao';

describe('cadastro de carteiras em memória', () => {
  testarCadastroDeCarteiras(() => new RepositorioDeCarteirasEmMemoria());
});

describe('trilha de auditoria em memória', () => {
  testarTrilhaDeAuditoria(() => {
    const trilha = new TrilhaDeAuditoriaEmMemoria();

    return { repositorio: new RepositorioDeCarteirasEmMemoria([], trilha), lerTrilha: async () => trilha.eventos() };
  });
});

describe('exportação de dados em memória', () => {
  testarExportacaoDeDados(() => {
    const trilha = new TrilhaDeAuditoriaEmMemoria();
    const repositorio = new RepositorioDeCarteirasEmMemoria([], trilha);

    return { repositorio, dadosDoTitular: repositorio, lerTrilha: async () => trilha.eventos() };
  });
});

describe('exclusão de conta em memória', () => {
  testarExclusaoDeConta(() => {
    const trilha = new TrilhaDeAuditoriaEmMemoria();
    const repositorio = new RepositorioDeCarteirasEmMemoria([], trilha);

    return { repositorio, dadosDoTitular: repositorio, lerTrilha: async () => trilha.eventos() };
  });
});

describe('simulações em memória', () => {
  testarSimulacoes(() => {
    const trilha = new TrilhaDeAuditoriaEmMemoria();
    const repositorio = new RepositorioDeCarteirasEmMemoria([], trilha);

    return {
      repositorio,
      repositorioDeSimulacoes: repositorio,
      dadosDoTitular: repositorio,
      lerTrilha: async () => trilha.eventos(),
    };
  });
});
