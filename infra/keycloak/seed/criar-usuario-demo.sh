#!/bin/bash
# Cria (se ainda não existir) o usuário de demonstração do realm tcc. Roda dentro do container do Keycloak.
set -euo pipefail

readonly KCADM=/opt/keycloak/bin/kcadm.sh
readonly REALM=tcc

"$KCADM" config credentials --server http://localhost:8080 --realm master \
  --user "$KC_BOOTSTRAP_ADMIN_USERNAME" --password "$KC_BOOTSTRAP_ADMIN_PASSWORD" >/dev/null 2>&1

if "$KCADM" get users -r "$REALM" -q "username=$DEMO_USUARIO" -q exact=true --fields id | grep -q '"id"'; then
  echo "Usuário de demonstração '$DEMO_USUARIO' já existe."
  exit 0
fi

"$KCADM" create users -r "$REALM" \
  -s "username=$DEMO_USUARIO" -s enabled=true -s emailVerified=true \
  -s "email=$DEMO_USUARIO@example.com" -s firstName=Investidor -s lastName=Demonstração >/dev/null 2>&1

"$KCADM" set-password -r "$REALM" --username "$DEMO_USUARIO" --new-password "$DEMO_SENHA"

echo "Usuário de demonstração '$DEMO_USUARIO' criado; o TOTP é configurado no primeiro login."
