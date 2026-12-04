import { useId } from 'react';

export function AvisoDeRisco() {
  // A tela escondida continua montada, então pode haver dois avisos no documento.
  const idDoTitulo = useId();

  return (
    <section className="aviso-de-risco" aria-labelledby={idDoTitulo}>
      <h2 id={idDoTitulo}>Aviso de risco</h2>

      <p>Investimentos em renda variável envolvem riscos.</p>

      <p>
        Esta aplicação é uma ferramenta de cálculo matemático; não é um serviço de consultoria automatizada
        (robo-advisor).
      </p>
    </section>
  );
}
