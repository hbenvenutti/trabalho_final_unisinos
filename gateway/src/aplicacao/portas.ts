import { Ativo } from '../dominio/ativo';
import { EventoDeAuditoria, EventoDoUsuario } from '../dominio/auditoria';
import { Carteira } from '../dominio/carteira';
import { Calculo, Simulacao } from '../dominio/simulacao';
import { UsuarioAutenticado } from '../dominio/usuario';

export interface ValidadorDeToken {
  validar(token: string): Promise<UsuarioAutenticado>;
}

export interface SituacaoDoLimite {
  readonly permitida: boolean;
  readonly segundosParaLiberar: number;
}

export interface LimitadorDeRequisicoes {
  registrar(usuarioId: string): Promise<SituacaoDoLimite>;
}

/** Cada alteração grava junto o evento de auditoria: ou os dois são persistidos, ou nenhum. */
export interface RepositorioDeCarteiras {
  listarDoUsuario(usuarioId: string): Promise<Carteira[]>;
  criar(carteira: Carteira, evento: EventoDeAuditoria): Promise<void>;
  atualizar(carteira: Carteira, evento: EventoDeAuditoria): Promise<void>;
  remover(id: string, evento: EventoDeAuditoria): Promise<void>;
  buscarPorId(id: string): Promise<Carteira | undefined>;
}

export interface MotorDeCalculo {
  calcular(ativos: readonly Ativo[], aporteEmCentavos: number): Promise<Calculo>;
}

export type { Calculo };

export interface RepositorioDeSimulacoes {
  /** A simulação e o evento de auditoria são gravados juntos: ou os dois, ou nenhum. */
  registrar(simulacao: Simulacao, evento: EventoDeAuditoria): Promise<void>;
  /** Da mais recente para a mais antiga. */
  listarDaCarteira(carteiraId: string): Promise<Simulacao[]>;
}

export interface CarteiraGuardada {
  readonly id: string;
  readonly nome: string;
  readonly criadaEm: Date;
  readonly ativos: readonly Ativo[];
}

export interface RegistroGuardado {
  readonly acao: string;
  readonly recurso: string;
  readonly registradaEm: Date;
}

export interface DadosGuardados {
  readonly primeiroRegistroEm: Date | null;
  readonly carteiras: readonly CarteiraGuardada[];
  readonly simulacoes: readonly Simulacao[];
  readonly auditoria: readonly RegistroGuardado[];
}

export interface DadosDoTitular {
  /** Devolve o que está guardado sobre o usuário do evento e, junto, grava o evento. */
  reunir(evento: EventoDoUsuario): Promise<DadosGuardados>;

  /**
   * Apaga o que está guardado sobre o usuário, tira o id dele da trilha e grava o evento.
   * Só vale se `antesDeConfirmar` terminar sem erro.
   */
  eliminar(usuarioId: string, evento: EventoDeAuditoria, antesDeConfirmar: () => Promise<void>): Promise<void>;
}

export interface ProvedorDeContas {
  remover(usuarioId: string): Promise<void>;
}

export interface ContasExcluidas {
  anotar(usuarioId: string): Promise<void>;
  esquecer(usuarioId: string): Promise<void>;
  foiExcluida(usuarioId: string): Promise<boolean>;
}
