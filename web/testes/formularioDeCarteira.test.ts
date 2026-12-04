import { lerDinheiro, lerPercentual } from '../src/carteiras/numeros';
import { conferirRascunho, criarRascunho, somarPesos } from '../src/carteiras/rascunho';
import { CARTEIRA } from './apoio';

describe('leitura de números em português', () => {
  test.each([
    ['1.234,56', 123456],
    ['1234,5', 123450],
    ['1234', 123400],
    [' 0,07 ', 7],
    ['1.000.000', 100000000],
  ])('o valor "%s" vira %i centavos', (texto, centavos) => {
    expect(lerDinheiro(texto)).toBe(centavos);
  });

  // Com ponto no lugar da vírgula, "1234.56" poderia ser lido com outro valor.
  test.each(['', '-1', '1234.56', '1,234', '12,3,4', 'dez', '99999999999999999'])('o valor "%s" é recusado', (texto) => {
    expect(lerDinheiro(texto)).toBeNull();
  });

  test.each([
    ['100', 10000],
    ['33,33', 3333],
    ['0,5', 50],
    ['0', 0],
  ])('o peso "%s" vira %i pontos base', (texto, pontos) => {
    expect(lerPercentual(texto)).toBe(pontos);
  });

  test.each(['', '100,01', '-5', '33.33', '1,234'])('o peso "%s" é recusado', (texto) => {
    expect(lerPercentual(texto)).toBeNull();
  });
});

describe('conferência do rascunho', () => {
  function rascunhoValido() {
    return criarRascunho(CARTEIRA);
  }

  function comAtivo(indice: number, mudanca: object) {
    const rascunho = rascunhoValido();

    return {
      ...rascunho,
      ativos: rascunho.ativos.map((ativo, posicao) => (posicao === indice ? { ...ativo, ...mudanca } : ativo)),
    };
  }

  test('a carteira existente volta igual depois de passar pelo formulário', () => {
    const { nome, ativos } = CARTEIRA;

    expect(conferirRascunho(rascunhoValido())).toEqual({ erros: [], dados: { nome, ativos } });
  });

  test('o rascunho novo começa com um ativo em branco', () => {
    const rascunho = criarRascunho();

    expect(rascunho.nome).toBe('');
    expect(rascunho.ativos).toHaveLength(1);
  });

  test.each([
    ['sem nome', () => ({ ...rascunhoValido(), nome: '  ' }), 'nome'],
    ['nome longo demais', () => ({ ...rascunhoValido(), nome: 'a'.repeat(81) }), 'nome'],
    ['ativo sem código', () => comAtivo(0, { codigo: '' }), 'ativo-1-codigo'],
    ['código longo demais', () => comAtivo(0, { codigo: 'ABCDEFGHIJKLM' }), 'ativo-1-codigo'],
    ['código repetido', () => comAtivo(1, { codigo: ' bova11 ' }), 'ativo-2-codigo'],
    ['valor inválido', () => comAtivo(1, { valor: '10.5' }), 'ativo-2-valor'],
    ['peso inválido', () => comAtivo(0, { peso: '101' }), 'ativo-1-peso'],
  ])('%s aponta o campo com problema', (_cenario, montar, campo) => {
    const conferencia = conferirRascunho(montar());

    expect(conferencia.dados).toBeNull();
    expect(conferencia.erros.map((erro) => erro.campo)).toEqual([campo]);
  });

  test('pesos que não somam 100% geram um erro que informa a soma', () => {
    const conferencia = conferirRascunho(comAtivo(0, { peso: '50' }));

    expect(conferencia.erros).toEqual([
      { campo: 'soma-dos-pesos', mensagem: 'Os pesos alvo devem somar 100%; a soma atual é 90,00%.' },
    ]);
  });

  test('a soma ignora os pesos ainda ilegíveis', () => {
    expect(somarPesos(comAtivo(0, { peso: 'x' }).ativos)).toBe(4000);
  });
});
