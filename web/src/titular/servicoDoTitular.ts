export interface ServicoDoTitular {
  /** O conteúdo é entregue à pessoa como veio; a interface não depende do formato. */
  exportar(): Promise<unknown>;
  excluirConta(): Promise<void>;
}
