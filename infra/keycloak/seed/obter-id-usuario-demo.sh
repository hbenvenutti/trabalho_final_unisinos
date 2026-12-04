#!/bin/bash
# Escreve somente o identificador do usuário de demonstração. Roda dentro do container do Keycloak.
set -euo pipefail

readonly KCADM=/opt/keycloak/bin/kcadm.sh
readonly REALM=tcc

"$KCADM" config credentials --server http://localhost:8080 --realm master \
  --user "$KC_BOOTSTRAP_ADMIN_USERNAME" --password "$KC_BOOTSTRAP_ADMIN_PASSWORD" >/dev/null 2>&1

identificador=$("$KCADM" get users -r "$REALM" -q "username=$DEMO_USUARIO" -q exact=true --fields id --format csv --noquotes)

if [ -z "$identificador" ]; then
  echo "Usuário de demonstração '$DEMO_USUARIO' não encontrado." >&2
  exit 1
fi

echo "$identificador"
