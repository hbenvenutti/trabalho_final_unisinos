# Prepara a apresentação: ambiente do zero, dados de exemplo e navegador aberto na aplicação.
. "$PSScriptRoot/comum.ps1"

$paginaInicial = "$EnderecoDoAmbiente/"

& "$PSScriptRoot/reset.ps1"
& "$PSScriptRoot/seed.ps1"

$variaveis = Get-VariaveisDoEnv

Write-Host ''
Write-Host "Usuário: $($variaveis.DEMO_USUARIO)"
Write-Host "Senha:   $($variaveis.DEMO_SENHA)"
Write-Host 'No primeiro login, leia o QR code com um aplicativo autenticador (TOTP).'
Write-Host "Abrindo $paginaInicial"

Start-Process $paginaInicial
