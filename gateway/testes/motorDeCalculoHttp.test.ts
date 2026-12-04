import { CalculoIndisponivel, DadosInvalidos } from '../src/dominio/erros';
import { Chamar, MotorDeCalculoHttp } from '../src/infra/motorDeCalculoHttp';

const ATIVOS = [
  { codigo: 'AAAA3', valorAtualEmCentavos: 40000, pesoAlvoEmPontosBase: 5000 },
  { codigo: 'BBBB3', valorAtualEmCentavos: 60000, pesoAlvoEmPontosBase: 5000 },
];

const RESPOSTA_DO_MOTOR = {
  aporte_total_em_centavos: 10000,
  aporte_minimo_para_equilibrar_em_centavos: 20000,
  recomendacoes: [
    {
      codigo: 'AAAA3',
      aporte_em_centavos: 10000,
      peso_antes_em_pontos_base: 4000,
      peso_depois_em_pontos_base: 4545,
      desvio_antes_em_pontos_base: -1000,
      desvio_depois_em_pontos_base: -455,
    },
  ],
};

function resposta(status: number, corpo: unknown = null) {
  return { ok: status < 300, status, json: async () => corpo } as Response;
}

function respostaSemJson() {
  return { ok: true, status: 200, json: async () => Promise.reject(new SyntaxError()) } as unknown as Response;
}

function montar(devolvida: Response) {
  const chamar = jest.fn<ReturnType<Chamar>, Parameters<Chamar>>().mockResolvedValue(devolvida);

  return { chamar, motor: new MotorDeCalculoHttp('http://calc:8000', chamar) };
}

beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => undefined));

afterEach(() => jest.restoreAllMocks());

test('envia a carteira e o aporte no contrato do motor e traduz a resposta', async () => {
  const { chamar, motor } = montar(resposta(200, RESPOSTA_DO_MOTOR));

  const calculo = await motor.calcular(ATIVOS, 10000);

  const [[endereco, pedido]] = chamar.mock.calls;

  expect(endereco).toBe('http://calc:8000/rebalanceamentos');
  expect(JSON.parse(String(pedido.body))).toEqual({
    aporte_em_centavos: 10000,
    posicoes: [
      { codigo: 'AAAA3', valor_atual_em_centavos: 40000, peso_alvo_em_pontos_base: 5000 },
      { codigo: 'BBBB3', valor_atual_em_centavos: 60000, peso_alvo_em_pontos_base: 5000 },
    ],
  });
  expect(calculo).toEqual({
    aporteMinimoParaEquilibrarEmCentavos: 20000,
    recomendacoes: [
      { codigo: 'AAAA3', aporteEmCentavos: 10000, pesoAntesEmPontosBase: 4000, pesoDepoisEmPontosBase: 4545 },
    ],
  });
});

test('repassa a mensagem quando o motor recusa a entrada', async () => {
  const { motor } = montar(resposta(422, { mensagem: 'A soma dos pesos deve ser 100%.' }));

  await expect(motor.calcular(ATIVOS, 10000)).rejects.toThrow(new DadosInvalidos('A soma dos pesos deve ser 100%.'));
});

test.each([
  ['o motor responde com erro', resposta(500, { mensagem: 'falha interna' })],
  ['a resposta não é JSON', respostaSemJson()],
  ['a resposta não segue o contrato', resposta(200, { recomendacoes: 'nenhuma' })],
])('se %s, avisa que o cálculo está indisponível', async (_cenario, devolvida) => {
  const { motor } = montar(devolvida);

  await expect(motor.calcular(ATIVOS, 10000)).rejects.toThrow(CalculoIndisponivel);
});

test('sem conexão, avisa que o cálculo está indisponível', async () => {
  const { chamar, motor } = montar(resposta(200));
  chamar.mockRejectedValue(new TypeError('fetch failed'));

  await expect(motor.calcular(ATIVOS, 10000)).rejects.toThrow(CalculoIndisponivel);
});
