# Popula o ambiente com o usuário de demonstração e os dados de exemplo do banco.
. "$PSScriptRoot/comum.ps1"

Confirm-Docker

Invoke-ComandoExterno { docker compose exec -T keycloak bash /opt/tcc/seed/criar-usuario-demo.sh }
$usuarioDemoId = docker compose exec -T keycloak bash /opt/tcc/seed/obter-id-usuario-demo.sh

if ($LASTEXITCODE -ne 0) {
    throw 'Não foi possível obter o identificador do usuário de demonstração.'
}

Invoke-ComandoExterno { docker compose exec -T postgres sh /opt/tcc/seed/aplicar-seed.sh $usuarioDemoId }
