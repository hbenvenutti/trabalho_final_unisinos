interface Propriedades {
  readonly salvando: boolean;
  readonly aoCancelar: () => void;
}

// aria-disabled em vez de disabled: o botão desabilitado perderia o foco do teclado.
export function AcoesDoFormulario({ salvando, aoCancelar }: Propriedades) {
  return (
    <div className="acoes">
      <button type="submit" className="botao-principal" aria-disabled={salvando}>
        {salvando ? 'Salvando…' : 'Salvar carteira'}
      </button>

      <button type="button" className="botao-secundario" aria-disabled={salvando} onClick={aoCancelar}>
        Cancelar
      </button>
    </div>
  );
}
