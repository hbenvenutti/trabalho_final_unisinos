#!/bin/sh
# Executado pelo entrypoint do PostgreSQL só na primeira inicialização do volume.
set -eu

psql -v ON_ERROR_STOP=1 -v senha="$KEYCLOAK_BANCO_SENHA" --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<'SQL'
CREATE ROLE keycloak LOGIN PASSWORD :'senha';
CREATE DATABASE keycloak OWNER keycloak;
SQL
