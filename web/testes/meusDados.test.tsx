import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';

import { ClienteDaApi } from '../src/api/clienteDaApi';
import { salvarArquivoNoNavegador } from '../src/titular/salvarArquivoNoNavegador';
import { ServicoDoTitularHttp } from '../src/titular/servicoDoTitularHttp';
import { abrirAplicacao, CARTEIRA, ProvedorFalso, ServicoFalso, SESSAO, TitularFalso } from './apoio';

const DADOS = { conta: { nome: 'Investidor Demonstração' }, carteiras: [] };

async function abrirMeusDados(titular = new TitularFalso(DADOS)) {
  const provedor = new ProvedorFalso(SESSAO);

  abrirAplicacao(provedor, new ServicoFalso([CARTEIRA]), titular);

  await screen.findByRole('table');

  await userEvent.click(screen.getByRole('button', { name: 'Meus dados' }));

  return { provedor, titular };
}

function baixar() {
  return userEvent.click(screen.getByRole('button', { name: 'Baixar meus dados' }));
}

describe('página Meus dados', () => {
  test('não aparece no menu sem sessão', async () => {
    abrirAplicacao(new ProvedorFalso());

    await screen.findByRole('button', { name: 'Entrar' });

    expect(screen.queryByRole('button', { name: 'Meus dados' })).not.toBeInTheDocument();
  });

  test('abre com o foco no título, sem violações no axe', async () => {
    await abrirMeusDados();

    const titulo = screen.getByRole('heading', { level: 1 });

    expect(titulo).toHaveTextContent('Meus dados');
    expect(titulo).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Meus dados' })).toHaveAttribute('aria-current', 'page');
    expect(await axe(document.body)).toHaveNoViolations();
  });

  test('salva o que o serviço devolveu em um arquivo JSON e anuncia', async () => {
    const { titular } = await abrirMeusDados();

    await baixar();

    expect(titular.salvarArquivo).toHaveBeenCalledWith('meus-dados.json', JSON.stringify(DADOS, null, 2));
    expect(screen.getByRole('status')).toHaveTextContent('O arquivo meus-dados.json foi gerado.');
  });

  test('enquanto prepara o arquivo, avisa e ignora novo clique', async () => {
    const titular = new TitularFalso(DADOS);
    titular.exportar.mockReturnValue(new Promise(() => undefined));
    await abrirMeusDados(titular);

    await baixar();
    await baixar();

    expect(screen.getByRole('status')).toHaveTextContent('Preparando o arquivo…');
    expect(screen.getByRole('button', { name: 'Baixar meus dados' })).toHaveAttribute('aria-disabled', 'true');
    expect(titular.exportar).toHaveBeenCalledTimes(1);
  });

  test('se a exportação falhar, mostra o motivo e não salva arquivo', async () => {
    const titular = new TitularFalso(DADOS);
    titular.exportar.mockRejectedValue(new Error('Não foi possível falar com o serviço. Confira a conexão.'));
    await abrirMeusDados(titular);

    await baixar();

    expect(screen.getByRole('alert')).toHaveTextContent('Não foi possível falar com o serviço.');
    expect(titular.salvarArquivo).not.toHaveBeenCalled();
  });

  test('se a sessão terminar durante o preparo, o arquivo não é salvo e a tela de entrada volta', async () => {
    const titular = new TitularFalso(DADOS);
    let entregar: (dados: unknown) => void = () => undefined;
    titular.exportar.mockReturnValue(new Promise((resolver) => (entregar = resolver)));
    const { provedor } = await abrirMeusDados(titular);
    await baixar();

    await act(async () => {
      provedor.encerrarSessao();
      entregar(DADOS);
    });

    expect(titular.salvarArquivo).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeVisible();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Rebalanceie sua carteira');
  });
});

describe('serviço do titular', () => {
  test('pede a exportação com o token', async () => {
    const buscar = jest.fn(async () => ({ ok: true, status: 200, json: async () => DADOS }) as Response);
    const servico = new ServicoDoTitularHttp(new ClienteDaApi(buscar, { obterToken: async () => 'token-de-teste' }));

    await expect(servico.exportar()).resolves.toEqual(DADOS);

    expect(buscar).toHaveBeenCalledWith('/api/eu/exportacao', {
      method: 'GET',
      headers: { Authorization: 'Bearer token-de-teste' },
    });
  });
});

describe('salvar arquivo no navegador', () => {
  test('baixa o conteúdo com o nome pedido e libera o endereço temporário', () => {
    const criar = jest.fn<string, [Blob]>(() => 'blob:teste');
    const liberar = jest.fn();
    Object.assign(URL, { createObjectURL: criar, revokeObjectURL: liberar });
    const baixados: string[] = [];
    const clique = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      baixados.push(`${this.download} ${this.href}`);
    });

    salvarArquivoNoNavegador('meus-dados.json', '{}');

    expect(baixados).toEqual(['meus-dados.json blob:teste']);
    expect(criar.mock.calls[0][0].type).toBe('application/json');
    expect(liberar).toHaveBeenCalledWith('blob:teste');
    clique.mockRestore();
  });
});
