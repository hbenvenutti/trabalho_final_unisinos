export function lerVariavel(nome: string): string {
  const valor = process.env[nome];

  if (!valor) {
    throw new Error(`Variável de ambiente ausente: ${nome}`);
  }

  return valor;
}

export function encerrarComErro(erro: unknown): never {
  console.error(erro);

  process.exit(1);
}
