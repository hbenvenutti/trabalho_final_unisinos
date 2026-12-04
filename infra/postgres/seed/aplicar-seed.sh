#!/bin/sh
# Aplica, em ordem alfabética, os arquivos *.sql desta pasta no banco tcc. Roda dentro do container do PostgreSQL.
set -eu

readonly PASTA_SEED=/opt/tcc/seed
readonly USUARIO_DEMO_ID="${1:?informe o identificador do usuário de demonstração}"

quantidade=0

for arquivo in "$PASTA_SEED"/*.sql; do
  [ -e "$arquivo" ] || continue

  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
    -v usuario_demo="$USUARIO_DEMO_ID" -f "$arquivo"

  quantidade=$((quantidade + 1))
done

echo "Seed do banco: $quantidade arquivo(s) aplicado(s)."
