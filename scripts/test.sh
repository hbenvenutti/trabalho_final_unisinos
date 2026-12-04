#!/usr/bin/env bash
# Sobe o ambiente e roda as suítes de teste; sai com erro se alguma falhar.
source "$(dirname "$0")/comum.sh"

readonly SUITES=(testes-infra testes-calc testes-gateway testes-web testes-tema)

subir_ambiente

suites_com_falha=0

for suite in "${SUITES[@]}"; do
  echo "== $suite"

  if ! docker compose --profile testes run --rm --build "$suite"; then
    suites_com_falha=$((suites_com_falha + 1))
  fi
done

if [ "$suites_com_falha" -gt 0 ]; then
  echo "$suites_com_falha suíte(s) com falha." >&2
  exit 1
fi

echo "Suítes sem falhas."
