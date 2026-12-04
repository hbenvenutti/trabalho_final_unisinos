# Derruba os containers, mantendo os dados.
. "$PSScriptRoot/comum.ps1"

Confirm-Docker

Invoke-ComandoExterno { docker compose --profile testes down }
