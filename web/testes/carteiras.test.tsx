import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { abrirAplicacao, CARTEIRA, ProvedorFalso, ServicoFalso, SESSAO } from './apoio';

function abrir(servico = new ServicoFalso()) {
  const provedor = new ProvedorFalso(SESSAO);

  return { ...abrirAplicacao(provedor, servico), provedor, servico };
}

async function abrirFormularioNovo(servico = new ServicoFalso()) {
  const contexto = abrir(servico);

  await userEvent.click(await screen.findByRole('button', { name: 'Nova carteira' }));

  return contexto;
}

function campo(rotulo: string, ativo?: number) {
  if (!ativo) {
    return screen.getByRole('textbox', { name: rotulo });
  }

  return within(screen.getByRole('group', { name: `Ativo ${ativo}` })).getByRole('textbox', { name: rotulo });
}

async function preencherAtivo(numero: number, codigo: string, valor: string, peso: string) {
  await userEvent.type(campo('Código', numero), codigo);
  await userEvent.type(campo('Valor atual (R$)', numero), valor);
  await userEvent.type(campo('Peso alvo (%)', numero), peso);
}

function salvar() {
  return userEvent.click(screen.getByRole('button', { name: 'Salvar carteira' }));
}

async function tabularAte(elemento: HTMLElement) {
  for (let passo = 0; passo < 30 && document.activeElement !== elemento; passo += 1) {
    await userEvent.tab();
  }

  expect(elemento).toHaveFocus();
}

describe('lista de carteiras', () => {
  test('sem carteiras, convida a cadastrar a primeira', async () => {
    abrir();

    expect(await screen.findByText('Você ainda não cadastrou uma carteira.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Minhas carteiras' })).toBeInTheDocument();
  });

  test('mostra os ativos de cada carteira em uma tabela com nome', async () => {
    abrir(new ServicoFalso([CARTEIRA]));

    const tabela = await screen.findByRole('table', { name: 'Ativos de Aposentadoria' });
    const linha = within(tabela).getByRole('row', { name: /BOVA11/ });

    expect(linha).toHaveTextContent(/R\$\s1\.500,50/);
    expect(linha).toHaveTextContent('60,00%');
  });

  test('avisa enquanto carrega', async () => {
    const servico = new ServicoFalso();
    servico.listar.mockReturnValue(new Promise(() => undefined));
    abrir(servico);

    expect(await screen.findByText('Carregando suas carteiras…')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Nova carteira' })).not.toBeInTheDocument();
  });

  test('se a lista falhar, mostra o motivo e permite tentar de novo', async () => {
    const servico = new ServicoFalso([CARTEIRA]);
    servico.listar.mockRejectedValueOnce(new Error('Não foi possível falar com o serviço.'));
    abrir(servico);

    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível falar com o serviço.');

    await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(await screen.findByRole('table', { name: 'Ativos de Aposentadoria' })).toBeInTheDocument();
  });

  test('quando a sessão termina, os dados da carteira saem do estado', async () => {
    const { provedor, loja } = abrir(new ServicoFalso([CARTEIRA]));
    await screen.findByRole('table');

    act(() => provedor.encerrarSessao());

    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(loja.getState().carteiras.lista).toEqual([]);
  });
});

describe('cadastro e edição', () => {
  test('o formulário abre com o foco no título', async () => {
    await abrirFormularioNovo();

    expect(screen.getByRole('heading', { level: 1, name: 'Nova carteira' })).toHaveFocus();
  });

  test('é possível cadastrar uma carteira usando só o teclado', async () => {
    const { servico } = abrir();
    const nova = await screen.findByRole('button', { name: 'Nova carteira' });

    await tabularAte(nova);
    await userEvent.keyboard('{Enter}');
    await userEvent.tab();
    await userEvent.keyboard('Aposentadoria');
    await userEvent.tab();
    await userEvent.keyboard('bova11');
    await userEvent.tab();
    await userEvent.keyboard('1.500,50');
    await userEvent.tab();
    await userEvent.keyboard('60');
    await tabularAte(screen.getByRole('button', { name: 'Adicionar ativo' }));
    await userEvent.keyboard('{Enter}');

    expect(campo('Código', 2)).toHaveFocus();

    await userEvent.keyboard('IVVB11');
    await userEvent.tab();
    await userEvent.keyboard('1000');
    await userEvent.tab();
    await userEvent.keyboard('40{Enter}');

    expect(servico.criar).toHaveBeenCalledWith({
      nome: 'Aposentadoria',
      ativos: [
        { codigo: 'BOVA11', valorAtualEmCentavos: 150050, pesoAlvoEmPontosBase: 6000 },
        { codigo: 'IVVB11', valorAtualEmCentavos: 100000, pesoAlvoEmPontosBase: 4000 },
      ],
    });
    expect(await screen.findByText('Carteira "Aposentadoria" salva.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Minhas carteiras' })).toHaveFocus();
  });

  test('o Tab sai do formulário, sem prender o foco', async () => {
    await abrirFormularioNovo();

    await tabularAte(screen.getByRole('button', { name: 'Cancelar' }));
    await userEvent.tab();

    expect(screen.getByRole('main')).not.toContainElement(document.activeElement as HTMLElement);
  });

  test('mostra a soma dos pesos enquanto o usuário digita', async () => {
    await abrirFormularioNovo();

    await userEvent.type(campo('Peso alvo (%)', 1), '62,5');

    expect(screen.getByText('Soma dos pesos alvo: 62,50%')).toBeInTheDocument();
  });

  test('os erros ficam ligados aos campos, são anunciados e o foco vai ao primeiro', async () => {
    const { servico } = await abrirFormularioNovo();

    await salvar();

    expect(screen.getByRole('alert')).toHaveTextContent('Corrija 4 campos para salvar.');
    expect(campo('Nome da carteira')).toHaveFocus();
    expect(campo('Nome da carteira')).toHaveAttribute('aria-invalid', 'true');
    expect(campo('Nome da carteira')).toHaveAccessibleDescription('Informe um nome com até 80 caracteres.');
    expect(campo('Código', 1)).toHaveAccessibleDescription('Informe um código com até 12 caracteres.');
    expect(campo('Valor atual (R$)', 1)).toHaveAccessibleDescription(
      /Informe o valor com vírgula nos centavos, como 1\.234,56\./,
    );
    expect(campo('Peso alvo (%)', 1)).toHaveAccessibleDescription(/Informe um peso de 0 a 100, como 33,33\./);
    expect(servico.criar).not.toHaveBeenCalled();
  });

  test('a soma errada marca os pesos e explica o problema neles', async () => {
    await abrirFormularioNovo();
    await userEvent.type(campo('Nome da carteira'), 'Reserva');
    await preencherAtivo(1, 'BOVA11', '10', '90');

    await salvar();

    expect(screen.getByRole('alert')).toHaveTextContent('Corrija 1 campo para salvar.');
    expect(campo('Peso alvo (%)', 1)).toHaveFocus();
    expect(campo('Peso alvo (%)', 1)).toHaveAttribute('aria-invalid', 'true');
    expect(campo('Peso alvo (%)', 1)).toHaveAccessibleDescription(
      /Os pesos alvo devem somar 100%; a soma atual é 90,00%\./,
    );
  });

  test('o erro some quando o campo é corrigido', async () => {
    await abrirFormularioNovo();
    await salvar();

    await userEvent.type(campo('Nome da carteira'), 'Reserva');

    expect(campo('Nome da carteira')).not.toHaveAttribute('aria-invalid');
    expect(screen.getByRole('alert')).toHaveTextContent('Corrija 3 campos para salvar.');
  });

  test('remover um ativo mantém o foco no formulário e os dados dos outros', async () => {
    await abrirFormularioNovo();
    await preencherAtivo(1, 'AAA', '1', '10');
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar ativo' }));
    await preencherAtivo(2, 'BBB', '2', '20');

    await userEvent.click(screen.getByRole('button', { name: 'Remover ativo 1' }));

    expect(campo('Código', 1)).toHaveValue('BBB');
    expect(campo('Código', 1)).toHaveFocus();
    expect(screen.queryByRole('button', { name: /Remover ativo/ })).not.toBeInTheDocument();
  });

  test('editar abre com os dados atuais e grava a alteração', async () => {
    const { servico } = abrir(new ServicoFalso([CARTEIRA]));

    await userEvent.click(await screen.findByRole('button', { name: 'Editar Aposentadoria' }));

    expect(screen.getByRole('heading', { level: 1, name: 'Editar carteira' })).toHaveFocus();
    expect(campo('Valor atual (R$)', 1)).toHaveValue('1.500,50');
    expect(campo('Peso alvo (%)', 2)).toHaveValue('40,00');

    await userEvent.clear(campo('Nome da carteira'));
    await userEvent.type(campo('Nome da carteira'), 'Longo prazo');
    await salvar();

    expect(servico.alterar).toHaveBeenCalledWith(CARTEIRA.id, { nome: 'Longo prazo', ativos: CARTEIRA.ativos });
    expect(await screen.findByRole('table', { name: 'Ativos de Longo prazo' })).toBeInTheDocument();
    expect(screen.getAllByRole('table')).toHaveLength(1);
  });

  test('cancelar volta à lista sem gravar', async () => {
    const { servico } = await abrirFormularioNovo();

    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(screen.getByRole('heading', { level: 1, name: 'Minhas carteiras' })).toHaveFocus();
    expect(servico.criar).not.toHaveBeenCalled();
  });

  test('se o serviço recusar, anuncia o motivo e preserva o que foi digitado', async () => {
    const servico = new ServicoFalso();
    servico.criar.mockRejectedValue(new Error('Limite de requisições excedido.'));
    await abrirFormularioNovo(servico);
    await userEvent.type(campo('Nome da carteira'), 'Reserva');
    await preencherAtivo(1, 'BOVA11', '10', '100');

    await salvar();

    expect(await screen.findByRole('alert')).toHaveTextContent('Limite de requisições excedido.');
    expect(campo('Nome da carteira')).toHaveValue('Reserva');
  });

  test('um segundo envio durante a gravação é ignorado', async () => {
    const servico = new ServicoFalso();
    servico.criar.mockReturnValue(new Promise(() => undefined));
    await abrirFormularioNovo(servico);
    await userEvent.type(campo('Nome da carteira'), 'Reserva');
    await preencherAtivo(1, 'BOVA11', '10', '100');

    await salvar();
    await userEvent.click(screen.getByRole('button', { name: 'Salvando…' }));

    expect(servico.criar).toHaveBeenCalledTimes(1);
  });
});
