# Funções compartilhadas pelos scripts PowerShell; carregado com dot-source.
$ErrorActionPreference = 'Stop'

$RaizDoRepositorio = Split-Path -Parent $PSScriptRoot
$EnderecoDoAmbiente = 'https://localhost'

Set-Location $RaizDoRepositorio

# O Windows PowerShell 5.1 transforma a saída de erro de programas nativos em exceção quando
# ErrorActionPreference é Stop; o docker escreve progresso no stderr, então o sucesso é decidido
# pelo código de saída.
function Format-LinhaDeSaida {
    param($Linha)

    if ($Linha -is [System.Management.Automation.ErrorRecord]) {
        return $Linha.TargetObject
    }

    return $Linha
}

function Test-ComandoExterno {
    param([Parameter(Mandatory)][scriptblock] $Comando)

    $ErrorActionPreference = 'Continue'

    & $Comando 2>&1 | ForEach-Object { Write-Host (Format-LinhaDeSaida $_) }

    return $LASTEXITCODE -eq 0
}

function Invoke-ComandoExterno {
    param([Parameter(Mandatory)][scriptblock] $Comando)

    if (Test-ComandoExterno $Comando) {
        return
    }

    throw "Comando falhou: $Comando"
}

function Confirm-Docker {
    $ErrorActionPreference = 'Continue'

    docker info *> $null

    if ($LASTEXITCODE -eq 0) {
        return
    }

    throw 'O Docker não está respondendo. Inicie o Docker Desktop e rode o script de novo.'
}

# Variáveis criadas depois da primeira execução entram no .env sem alterar as que já existem.
function Add-VariaveisAusentesNoEnv {
    $atuais = Get-VariaveisDoEnv

    foreach ($linha in Get-Content .env.exemplo -Encoding UTF8) {
        if ($linha -notmatch '^([A-Z_]+)=') {
            continue
        }

        $nome = $Matches[1]

        if ($atuais.ContainsKey($nome)) {
            continue
        }

        Add-Content .env -Value "`r`n$linha" -Encoding Ascii

        Write-Host "Variável $nome acrescentada ao .env."
    }
}

function Confirm-ArquivoEnv {
    if (Test-Path .env) {
        Add-VariaveisAusentesNoEnv

        return
    }

    Copy-Item .env.exemplo .env

    Write-Host 'Arquivo .env criado a partir de .env.exemplo.'
}

function Start-Ambiente {
    Confirm-Docker
    Confirm-ArquivoEnv

    Invoke-ComandoExterno { docker compose up -d --build --wait }

    Write-Host "Ambiente no ar em $EnderecoDoAmbiente"
}

function Get-VariaveisDoEnv {
    $variaveis = @{}

    foreach ($linha in Get-Content .env) {
        if ($linha -notmatch '^\s*([^#=]+)=(.*)$') {
            continue
        }

        $variaveis[$Matches[1].Trim()] = $Matches[2].Trim()
    }

    return $variaveis
}
