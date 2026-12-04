#!/usr/bin/env bash
# Popula o ambiente com o usuário de demonstração e os dados de exemplo do banco.
source "$(dirname "$0")/comum.sh"

garantir_docker

docker compose exec -T keycloak bash /opt/tcc/seed/criar-usuario-demo.sh
usuario_demo_id=$(docker compose exec -T keycloak bash /opt/tcc/seed/obter-id-usuario-demo.sh | tr -d '')

docker compose exec -T postgres sh /opt/tcc/seed/aplicar-seed.sh "$usuario_demo_id"
