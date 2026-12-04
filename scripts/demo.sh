#!/usr/bin/env bash
# Prepara a apresentação: ambiente do zero, dados de exemplo e navegador aberto na aplicação.
source "$(dirname "$0")/comum.sh"

readonly PAGINA_INICIAL="$ENDERECO_DO_AMBIENTE/"

"$RAIZ_DO_REPOSITORIO/scripts/reset.sh"
"$RAIZ_DO_REPOSITORIO/scripts/seed.sh"

set -a
source .env
set +a

echo
echo "Usuário: $DEMO_USUARIO"
echo "Senha:   $DEMO_SENHA"
echo "No primeiro login, leia o QR code com um aplicativo autenticador (TOTP)."
echo "Abrindo $PAGINA_INICIAL"

if command -v xdg-open >/dev/null; then
  xdg-open "$PAGINA_INICIAL" >/dev/null 2>&1 &
  exit 0
fi

if command -v open >/dev/null; then
  open "$PAGINA_INICIAL"
fi
