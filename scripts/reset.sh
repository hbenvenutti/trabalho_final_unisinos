#!/usr/bin/env bash
# Apaga containers e volumes e sobe tudo do zero (o realm é reimportado do JSON).
source "$(dirname "$0")/comum.sh"

garantir_docker

docker compose --profile testes down --volumes --remove-orphans

subir_ambiente
