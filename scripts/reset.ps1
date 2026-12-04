# Apaga containers e volumes e sobe tudo do zero (o realm é reimportado do JSON).
. "$PSScriptRoot/comum.ps1"

Confirm-Docker

Invoke-ComandoExterno { docker compose --profile testes down --volumes --remove-orphans }

Start-Ambiente
