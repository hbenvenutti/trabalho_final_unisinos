import { useEffect, useRef } from 'react';

/** Recebe o foco ao abrir, para o leitor de tela anunciar a troca de página. */
export function TituloDaPagina({ children }: { children: string }) {
  const titulo = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    titulo.current?.focus();
  }, []);

  return (
    <h1 ref={titulo} tabIndex={-1}>
      {children}
    </h1>
  );
}
