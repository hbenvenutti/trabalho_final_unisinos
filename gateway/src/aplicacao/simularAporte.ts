import { registrarSimulacao } from '../dominio/auditoria';
import { exigirAporteValido, montarSimulacao, Simulacao } from '../dominio/simulacao';
import { UsuarioAutenticado } from '../dominio/usuario';
import { ConsultarCarteira } from './consultarCarteira';
import { MotorDeCalculo, RepositorioDeSimulacoes } from './portas';

export class SimularAporte {
  constructor(
    private readonly carteiras: ConsultarCarteira,
    private readonly motor: MotorDeCalculo,
    private readonly simulacoes: RepositorioDeSimulacoes,
  ) {}

  async executar(usuario: UsuarioAutenticado, carteiraId: string, aporteEmCentavos: number): Promise<Simulacao> {
    exigirAporteValido(aporteEmCentavos);

    const carteira = await this.carteiras.executar(usuario, carteiraId);

    const calculo = await this.motor.calcular(carteira.ativos, aporteEmCentavos);

    const simulacao = montarSimulacao(carteira, aporteEmCentavos, calculo);

    await this.simulacoes.registrar(simulacao, registrarSimulacao(usuario.id, simulacao.id));

    return simulacao;
  }
}
