import { InputHTMLAttributes } from 'react';

interface Propriedades extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  readonly id: string;
  readonly rotulo: string;
  readonly erro?: string;
  /** Textos de fora do campo que também o descrevem, como a soma dos pesos. */
  readonly descricoes?: readonly string[];
  readonly invalido?: boolean;
  readonly aoMudar: (valor: string) => void;
}

export function CampoDeTexto({ id, rotulo, erro, descricoes = [], invalido, aoMudar, ...entrada }: Propriedades) {
  const idDoErro = `${id}-erro`;

  const descritoPor = [...(erro ? [idDoErro] : []), ...descricoes].join(' ');

  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>

      <input
        {...entrada}
        id={id}
        type="text"
        autoComplete="off"
        aria-invalid={erro || invalido ? true : undefined}
        aria-describedby={descritoPor || undefined}
        onChange={(evento) => aoMudar(evento.target.value)}
      />

      {erro && (
        <p id={idDoErro} className="erro-do-campo">
          {erro}
        </p>
      )}
    </div>
  );
}
