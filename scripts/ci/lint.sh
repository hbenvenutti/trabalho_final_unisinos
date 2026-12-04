#!/usr/bin/env bash
# Análise de estilo e erros comuns dos três serviços; sai com erro se algum reprovar.
source "$(dirname "$0")/../comum.sh"

garantir_docker
garantir_arquivo_env

reprovados=0

analisar() {
  echo "== lint: $1"

  if ! docker compose --profile testes run --rm --build --no-deps "$@"; then
    reprovados=$((reprovados + 1))
  fi
}

analisar testes-web npm run lint
analisar testes-gateway npm run lint
analisar testes-calc ruff check --no-cache .

if [ "$reprovados" -gt 0 ]; then
  echo "$reprovados serviço(s) reprovado(s) no lint." >&2
  exit 1
fi

echo "Lint sem falhas."
