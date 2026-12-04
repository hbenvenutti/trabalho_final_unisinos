#!/usr/bin/env bash
# Derruba os containers, mantendo os dados.
source "$(dirname "$0")/comum.sh"

garantir_docker

docker compose --profile testes down
