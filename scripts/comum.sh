#!/usr/bin/env bash
# Funções compartilhadas pelos scripts bash; carregado com `source`.
set -euo pipefail

readonly RAIZ_DO_REPOSITORIO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
readonly ENDERECO_DO_AMBIENTE="https://localhost"

# No Git Bash do Windows, caminhos como /opt/tcc seriam convertidos para caminhos do Windows
# antes de chegar ao container.
export MSYS_NO_PATHCONV=1

cd "$RAIZ_DO_REPOSITORIO"

garantir_docker() {
  if docker info >/dev/null 2>&1; then
    return
  fi

  echo "O Docker não está respondendo. Inicie o Docker e rode o script de novo." >&2
  exit 1
}

# Variáveis criadas depois da primeira execução entram no .env sem alterar as que já existem.
completar_arquivo_env() {
  local linha nome

  while IFS= read -r linha || [ -n "$linha" ]; do
    linha="${linha%$'\r'}"
    nome="${linha%%=*}"

    if [[ ! "$linha" =~ ^[A-Z_]+= ]] || grep -q "^$nome=" .env; then
      continue
    fi

    printf '\n%s\n' "$linha" >> .env

    echo "Variável $nome acrescentada ao .env."
  done < .env.exemplo
}

garantir_arquivo_env() {
  if [ -f .env ]; then
    completar_arquivo_env
    return
  fi

  cp .env.exemplo .env

  echo "Arquivo .env criado a partir de .env.exemplo."
}

subir_ambiente() {
  garantir_docker
  garantir_arquivo_env

  docker compose up -d --build --wait

  echo "Ambiente no ar em $ENDERECO_DO_AMBIENTE"
}
