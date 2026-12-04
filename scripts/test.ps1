# Sobe o ambiente e roda as suítes de teste; sai com erro se alguma falhar.
. "$PSScriptRoot/comum.ps1"

$suites = @('testes-infra', 'testes-calc', 'testes-gateway', 'testes-web', 'testes-tema')

Start-Ambiente

$suitesComFalha = 0

foreach ($suite in $suites) {
    Write-Host "== $suite"

    if (-not (Test-ComandoExterno { docker compose --profile testes run --rm --build $suite })) {
        $suitesComFalha++
    }
}

if ($suitesComFalha -gt 0) {
    Write-Error "$suitesComFalha suíte(s) com falha." -ErrorAction Continue
    exit 1
}

Write-Host 'Suítes sem falhas.'
