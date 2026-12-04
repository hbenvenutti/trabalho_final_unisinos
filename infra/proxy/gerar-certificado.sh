#!/bin/sh
# Gera, uma única vez por volume, o certificado autoassinado do proxy para https://localhost.
set -eu

readonly CERTIFICADO=/certificados/tcc.crt
readonly CHAVE=/certificados/tcc.key

if [ -f "$CERTIFICADO" ] && [ -f "$CHAVE" ]; then
  echo "Certificado já existe."
  exit 0
fi

openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -days 825 \
  -subj "/CN=localhost" \
  -addext "subjectAltName=DNS:localhost,IP:127.0.0.1" \
  -keyout "$CHAVE" -out "$CERTIFICADO"

chmod 644 "$CERTIFICADO" "$CHAVE"

echo "Certificado gerado."
