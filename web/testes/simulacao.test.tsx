import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';

import { ClienteDaApi } from '../src/api/clienteDaApi';
import { ServicoDeSimulacoesHttp } from '../src/simulacoes/servicoDeSimulacoesHttp';
import { Simulacao } from '../src/simulacoes/simulacao';
import { abrirAplicacao, CARTEIRA, ProvedorFalso, ServicoFalso, SESSAO, SIMULACAO, SimulacoesFalsas } from './apoio';

const ANTERIOR: Simulacao = {
  ...SIMULACAO,
  id: 'simulacao-anterior',
  aporteEmCentavos: 5000,
  criadaEm: '2026-11-20T15:30:00.000Z',
};

async function abrirSimulacao(simulacoes = new SimulacoesFalsas()) {
  const provedor = new ProvedorFalso(SESSAO);
  const contexto = abrirAplicacao(provedor, new ServicoFalso([CARTEIRA]), undefined, simulacoes);

  await userEvent.click(await screen.findByRole('button', { name: 'Simular aporte em Aposentadoria' }));

  await screen.findByRole('heading', { level: 2, name: 'Histórico de simulações' });

  return { ...contexto, provedor, simulacoes };
}

const campoDoAporte = () => screen.getByRole('textbox', { name: 'Aporte (R$)' });

const calcular = () => userEvent.click(screen.getByRole('button', { name: 'Calcular' }));

async function simular(valor: string) {
  await userEvent.type(campoDoAporte(), valor);

  await calcular();
}

const tabelaDoResultado = () => screen.findByRole('table', { name: /Recomendação para o aporte/ });

describe('tela de simulação', () => {
  test('abre com o foco no título e mostra o aviso de risco antes do formulário', async () => {
    await abrirSimulacao();

    const aviso = screen.getByRole('region', { name: 'Aviso de risco' });

    expect(screen.getByRole('heading', { level: 1, name: 'Simular aporte em Aposentadoria' })).toHaveFocus();
    expect(aviso.compareDocumentPosition(campoDoAporte()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  test('mostra a recomendação em tabela, com quanto aportar em cada ativo', async () => {
    const { simulacoes } = await abrirSimulacao();

    await simular('100,00');

    const linha = within(await tabelaDoResultado()).getByRole('row', { name: /BOVA11/ });

    expect(linha).toHaveTextContent(/R\$\s85,00/);
    expect(linha).toHaveTextContent('50,00%');
    expect(linha).toHaveTextContent('40,00%');
    expect(linha).toHaveTextContent('44,09%');
    expect(simulacoes.simular).toHaveBeenCalledWith(CARTEIRA.id, 10000);
  });

  test('anuncia o resultado na região de avisos', async () => {
    await abrirSimulacao();

    await simular('100');

    await tabelaDoResultado();

    expect(screen.getByRole('status')).toHaveTextContent(
      /Simulação calculada\. Aporte R\$\s85,00 em BOVA11 e R\$\s15,00 em IVVB11\./,
    );
  });

  test('informa o aporte mínimo e deixa claro que é só uma referência', async () => {
    await abrirSimulacao();

    await simular('100');

    expect(await screen.findByText(/o aporte mínimo é R\$\s750,00/)).toHaveTextContent('aportes menores são aceitos');
  });

  test.each([
    [null, /Não há aporte que leve a carteira exatamente aos pesos alvo sem venda/],
    [0, /A carteira já estava nos pesos alvo/],
  ])('com aporte mínimo %s, explica a situação', async (minimo, mensagem) => {
    const simulacoes = new SimulacoesFalsas();
    simulacoes.simular.mockResolvedValue({ ...SIMULACAO, aporteMinimoParaEquilibrarEmCentavos: minimo });
    await abrirSimulacao(simulacoes);

    await simular('100');

    expect(await screen.findByText(mensagem)).toBeInTheDocument();
  });

  test('o gráfico tem descrição em texto e indica a tabela como alternativa', async () => {
    await abrirSimulacao();

    await simular('100');

    const grafico = await screen.findByRole('img', { name: 'Peso de cada ativo: antes, alvo e depois do aporte' });

    expect(grafico).toHaveAccessibleDescription(
      'BOVA11: antes 40,00%, alvo 50,00%, depois 44,09%. IVVB11: antes 60,00%, alvo 50,00%, depois 55,91%.',
    );
    expect(screen.getByText('Os mesmos números estão na tabela da recomendação.')).toBeInTheDocument();
  });

  test.each(['', '0', '-5', '10.50', 'cem'])('recusa o aporte "%s", liga o erro ao campo e leva o foco a ele', async (valor) => {
    const { simulacoes } = await abrirSimulacao();

    if (valor) {
      await userEvent.type(campoDoAporte(), valor);
    }

    await calcular();

    expect(campoDoAporte()).toHaveAttribute('aria-invalid', 'true');
    expect(campoDoAporte()).toHaveAccessibleDescription(/Informe um valor maior que zero, como 1\.234,56\./);
    expect(campoDoAporte()).toHaveFocus();
    expect(simulacoes.simular).not.toHaveBeenCalled();
  });

  test('é possível simular usando só o teclado', async () => {
    const { simulacoes } = await abrirSimulacao();

    campoDoAporte().focus();
    await userEvent.keyboard('100{Enter}');

    await tabelaDoResultado();
    expect(simulacoes.simular).toHaveBeenCalledTimes(1);
  });

  test('não envia de novo enquanto calcula', async () => {
    const simulacoes = new SimulacoesFalsas();
    simulacoes.simular.mockReturnValue(new Promise(() => undefined));
    await abrirSimulacao(simulacoes);

    await simular('100');
    await calcular();

    expect(simulacoes.simular).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent('Calculando…');
  });

  test('se o cálculo falhar, anuncia o motivo e mantém o valor digitado', async () => {
    const simulacoes = new SimulacoesFalsas();
    simulacoes.simular.mockRejectedValue(new Error('O cálculo não está disponível agora.'));
    await abrirSimulacao(simulacoes);

    await simular('100');

    expect(await screen.findByRole('alert')).toHaveTextContent('O cálculo não está disponível agora.');
    expect(campoDoAporte()).toHaveValue('100');
  });

  test('voltar leva à lista, com o foco no título dela', async () => {
    await abrirSimulacao();

    await userEvent.click(screen.getByRole('button', { name: 'Voltar para as carteiras' }));

    expect(screen.getByRole('heading', { level: 1, name: 'Minhas carteiras' })).toHaveFocus();
  });

  test('o fim da sessão tira as simulações da tela e da memória', async () => {
    const { loja, provedor } = await abrirSimulacao(new SimulacoesFalsas([ANTERIOR]));

    act(() => provedor.encerrarSessao());

    expect(screen.queryByRole('heading', { name: 'Histórico de simulações' })).not.toBeInTheDocument();
    expect(loja.getState().simulacoes.historico).toEqual([]);
  });
});

describe('histórico de simulações', () => {
  test('sem simulações, diz que o histórico está vazio', async () => {
    await abrirSimulacao();

    expect(screen.getByText('Você ainda não simulou um aporte nesta carteira.')).toBeInTheDocument();
  });

  test('lista da mais recente para a mais antiga e põe a nova no topo', async () => {
    await abrirSimulacao(new SimulacoesFalsas([ANTERIOR]));

    await simular('100');
    await tabelaDoResultado();

    const itens = within(screen.getByRole('list', { name: 'Histórico de simulações' })).getAllByRole('listitem');

    expect(itens).toHaveLength(2);
    expect(itens[0]).toHaveTextContent(/R\$\s100,00/);
    expect(itens[1]).toHaveTextContent(/20\/11\/2026.*R\$\s50,00/);
  });

  // Abrir pelo teclado é do elemento nativo details, que o navegador simulado não reproduz.
  test('cada item é um details que abre e mostra a tabela daquela simulação', async () => {
    await abrirSimulacao(new SimulacoesFalsas([ANTERIOR]));
    const resumo = screen.getByText(/Aporte de R\$\s50,00/);

    await userEvent.click(resumo);

    expect(resumo.tagName).toBe('SUMMARY');
    expect(resumo.closest('details')).toHaveAttribute('open');
    expect(screen.getByRole('table', { name: /Simulação de .* aporte de R\$\s50,00/ })).toBeInTheDocument();
  });

  test('a resposta de um cálculo pedido antes de reabrir a tela não duplica o histórico', async () => {
    let responder: (simulacao: Simulacao) => void = () => undefined;
    const simulacoes = new SimulacoesFalsas();
    simulacoes.simular.mockReturnValue(new Promise((resolver) => (responder = resolver)));
    const { loja } = await abrirSimulacao(simulacoes);
    await simular('100');
    await userEvent.click(screen.getByRole('button', { name: 'Voltar para as carteiras' }));
    simulacoes.listar.mockResolvedValue([SIMULACAO]);
    await userEvent.click(screen.getByRole('button', { name: 'Simular aporte em Aposentadoria' }));

    await act(async () => responder(SIMULACAO));

    expect(loja.getState().simulacoes.historico).toEqual([SIMULACAO]);
  });

  test('se o histórico não carregar, avisa e deixa tentar de novo', async () => {
    const simulacoes = new SimulacoesFalsas();
    simulacoes.listar.mockRejectedValueOnce(new Error('Não foi possível falar com o serviço.'));
    abrirAplicacao(new ProvedorFalso(SESSAO), new ServicoFalso([CARTEIRA]), undefined, simulacoes);
    await userEvent.click(await screen.findByRole('button', { name: 'Simular aporte em Aposentadoria' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível falar com o serviço.');
    await userEvent.click(screen.getByRole('button', { name: 'Tentar carregar o histórico de novo' }));

    expect(await screen.findByText('Você ainda não simulou um aporte nesta carteira.')).toBeInTheDocument();
  });
});

describe('acessibilidade da simulação', () => {
  test.each([
    ['ao abrir', async () => undefined],
    ['com erro no campo', calcular],
    [
      'com resultado e histórico',
      async () => {
        await simular('100');
        await tabelaDoResultado();
      },
    ],
  ])('%s não tem violações no axe e tem um único título principal', async (_descricao, agir) => {
    await abrirSimulacao(new SimulacoesFalsas([ANTERIOR]));

    await agir();

    expect(await axe(document.body)).toHaveNoViolations();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });
});

describe('serviço de simulações pela API', () => {
  function montar() {
    const buscar = jest.fn(async () => ({ ok: true, status: 200, json: async () => [] }) as unknown as Response);
    const tokens = { obterToken: async () => 'token' };

    return { buscar, servico: new ServicoDeSimulacoesHttp(new ClienteDaApi(buscar, tokens)) };
  }

  test('lista e cria na rota da carteira', async () => {
    const { buscar, servico } = montar();

    await servico.listar('carteira 1');
    await servico.simular('carteira 1', 10000);

    expect(buscar.mock.calls.map((chamada) => chamada.slice(0, 1))).toEqual([
      ['/api/carteiras/carteira%201/simulacoes'],
      ['/api/carteiras/carteira%201/simulacoes'],
    ]);
    expect(buscar).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ body: '{"aporteEmCentavos":10000}' }));
  });
});
