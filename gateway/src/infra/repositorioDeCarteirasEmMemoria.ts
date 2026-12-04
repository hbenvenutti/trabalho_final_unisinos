import {
  DadosDoTitular,
  DadosGuardados,
  RepositorioDeCarteiras,
  RepositorioDeSimulacoes,
} from '../aplicacao/portas';
import { EventoDeAuditoria, EventoDoUsuario } from '../dominio/auditoria';
import { Carteira } from '../dominio/carteira';
import { RecursoNaoEncontrado } from '../dominio/erros';
import { Simulacao } from '../dominio/simulacao';
import { SimulacoesEmMemoria } from './simulacoesEmMemoria';
import { TrilhaDeAuditoriaEmMemoria } from './trilhaDeAuditoriaEmMemoria';

export class RepositorioDeCarteirasEmMemoria
  implements RepositorioDeCarteiras, RepositorioDeSimulacoes, DadosDoTitular
{
  private readonly simulacoes = new SimulacoesEmMemoria();
  private readonly carteiras: Map<string, Carteira>;
  private readonly datasDeCriacao = new Map<string, Date>();
  private readonly primeirosRegistros = new Map<string, Date>();

  constructor(
    iniciais: readonly Carteira[] = [],
    private readonly trilha = new TrilhaDeAuditoriaEmMemoria(),
  ) {
    this.carteiras = new Map(iniciais.map((carteira) => [carteira.id, carteira]));
  }

  async listarDoUsuario(usuarioId: string): Promise<Carteira[]> {
    return [...this.carteiras.values()].filter((carteira) => carteira.usuarioId === usuarioId);
  }

  async buscarPorId(id: string): Promise<Carteira | undefined> {
    return this.carteiras.get(id);
  }

  async criar(carteira: Carteira, evento: EventoDeAuditoria): Promise<void> {
    this.carteiras.set(carteira.id, carteira);

    this.datasDeCriacao.set(carteira.id, new Date());

    this.anotarPrimeiroRegistro(carteira.usuarioId);

    this.trilha.anotar(evento);
  }

  async atualizar(carteira: Carteira, evento: EventoDeAuditoria): Promise<void> {
    this.exigirExistente(carteira.id);

    this.carteiras.set(carteira.id, carteira);

    this.trilha.anotar(evento);
  }

  async remover(id: string, evento: EventoDeAuditoria): Promise<void> {
    this.exigirExistente(id);

    this.carteiras.delete(id);

    this.simulacoes.apagarDaCarteira(id);

    this.trilha.anotar(evento);
  }

  async registrar(simulacao: Simulacao, evento: EventoDeAuditoria): Promise<void> {
    this.exigirExistente(simulacao.carteiraId);

    this.simulacoes.guardar(simulacao);

    this.trilha.anotar(evento);
  }

  async listarDaCarteira(carteiraId: string): Promise<Simulacao[]> {
    return this.simulacoes.dasCarteiras([carteiraId]).reverse();
  }

  async reunir(evento: EventoDoUsuario): Promise<DadosGuardados> {
    const dados = await this.ler(evento.usuarioId);

    this.anotarPrimeiroRegistro(evento.usuarioId);

    this.trilha.anotar(evento);

    return dados;
  }

  async eliminar(usuarioId: string, evento: EventoDeAuditoria, antesDeConfirmar: () => Promise<void>): Promise<void> {
    await antesDeConfirmar();

    for (const { id } of await this.listarDoUsuario(usuarioId)) {
      this.carteiras.delete(id);
      this.datasDeCriacao.delete(id);
      this.simulacoes.apagarDaCarteira(id);
    }

    this.primeirosRegistros.delete(usuarioId);

    this.trilha.anonimizar(usuarioId);

    this.trilha.anotar(evento);
  }

  private async ler(usuarioId: string): Promise<DadosGuardados> {
    const carteiras = await this.listarDoUsuario(usuarioId);
    const eventos = this.trilha.eventos().filter((evento) => evento.usuarioId === usuarioId);

    return {
      primeiroRegistroEm: this.primeirosRegistros.get(usuarioId) ?? null,
      carteiras: carteiras.map(({ id, nome, ativos }) => ({
        id,
        nome,
        criadaEm: this.datasDeCriacao.get(id) ?? new Date(),
        ativos,
      })),
      simulacoes: this.simulacoes.dasCarteiras(carteiras.map(({ id }) => id)),
      auditoria: eventos.map(({ acao, recurso, registradaEm }) => ({ acao, recurso, registradaEm })),
    };
  }

  private anotarPrimeiroRegistro(usuarioId: string | null): void {
    if (usuarioId && !this.primeirosRegistros.has(usuarioId)) {
      this.primeirosRegistros.set(usuarioId, new Date());
    }
  }

  private exigirExistente(id: string): void {
    if (!this.carteiras.has(id)) {
      throw new RecursoNaoEncontrado('Carteira não encontrada.');
    }
  }
}
