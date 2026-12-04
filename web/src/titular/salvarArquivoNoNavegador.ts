export type SalvarArquivo = (nome: string, conteudo: string) => void;

export const salvarArquivoNoNavegador: SalvarArquivo = (nome, conteudo) => {
  const endereco = URL.createObjectURL(new Blob([conteudo], { type: 'application/json' }));
  const link = document.createElement('a');

  link.href = endereco;
  link.download = nome;
  link.click();

  URL.revokeObjectURL(endereco);
};
