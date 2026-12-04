import { DadosDaCarteira, montarCarteira } from '../src/dominio/carteira';
import { DadosInvalidos } from '../src/dominio/erros';

const IDENTIFICACAO = { id: 'carteira', usuarioId: 'usuario' };

function ativo(codigo: string, pesoAlvoEmPontosBase: number, valorAtualEmCentavos = 100) {
  return { codigo, valorAtualEmCentavos, pesoAlvoEmPontosBase };
}

function dados(alteracoes: Partial<DadosDaCarteira> = {}): DadosDaCarteira {
  return { nome: 'Longo prazo', ativos: [ativo('AAAA3', 6000), ativo('BBBB3', 4000)], ...alteracoes };
}

test('monta a carteira com nome sem espaços nas pontas e códigos em maiúsculas', () => {
  const carteira = montarCarteira(IDENTIFICACAO, dados({ nome: '  Longo prazo ', ativos: [ativo(' aaaa3 ', 10000)] }));

  expect(carteira.nome).toBe('Longo prazo');
  expect(carteira.ativos[0].codigo).toBe('AAAA3');
});

const recusados: [string, Partial<DadosDaCarteira>, RegExp][] = [
  ['nome vazio', { nome: '   ' }, /nome/],
  ['nome longo', { nome: 'a'.repeat(81) }, /80/],
  ['sem ativos', { ativos: [] }, /ao menos um ativo/],
  ['pesos abaixo de 100%', { ativos: [ativo('AAAA3', 9999)] }, /somar 100%.*99,99%/],
  ['pesos acima de 100%', { ativos: [ativo('AAAA3', 6000), ativo('BBBB3', 4001)] }, /somar 100%.*100,01%/],
  ['peso negativo', { ativos: [ativo('AAAA3', -1), ativo('BBBB3', 10001)] }, /entre 0% e 100%/],
  ['peso fracionado', { ativos: [ativo('AAAA3', 5000.5), ativo('BBBB3', 4999.5)] }, /entre 0% e 100%/],
  ['valor negativo', { ativos: [ativo('AAAA3', 10000, -1)] }, /valor atual/],
  ['valor fracionado', { ativos: [ativo('AAAA3', 10000, 0.5)] }, /valor atual/],
  ['valor grande demais', { ativos: [ativo('AAAA3', 10000, Number.MAX_SAFE_INTEGER + 1)] }, /valor atual/],
  ['código vazio', { ativos: [ativo(' ', 10000)] }, /código/],
  ['código longo', { ativos: [ativo('A'.repeat(13), 10000)] }, /12/],
  ['código repetido', { ativos: [ativo('AAAA3', 5000), ativo('aaaa3', 5000)] }, /repetido/],
];

test.each(recusados)('recusa %s', (_descricao, alteracoes, mensagem) => {
  expect(() => montarCarteira(IDENTIFICACAO, dados(alteracoes))).toThrow(DadosInvalidos);
  expect(() => montarCarteira(IDENTIFICACAO, dados(alteracoes))).toThrow(mensagem);
});
