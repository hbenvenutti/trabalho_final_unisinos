# Rebalanceamento de carteiras Buy and Hold

Protótipo do TCC "Arquitetura e desenvolvimento de aplicação web para rebalanceamento de carteiras
Buy and Hold mediante novos aportes: uma abordagem baseada em microsserviços, segurança da informação
e acessibilidade digital" (Unisinos, Análise e Desenvolvimento de Sistemas).

O ambiente roda inteiro na máquina local, em containers.

## Pré-requisitos

- Docker com Docker Compose v2 (Docker Desktop no Windows).
- Porta 443 livre.
- Um aplicativo autenticador TOTP no celular (Google Authenticator, Microsoft Authenticator, FreeOTP ou similar).

## Como subir

Os scripts existem em PowerShell (`.ps1`) e bash (`.sh`) e rodam a partir de qualquer pasta.

| Script | O que faz |
| --- | --- |
| `scripts/up` | Sobe o ambiente e espera os healthchecks |
| `scripts/down` | Derruba os containers, mantendo os dados |
| `scripts/reset` | Apaga containers e volumes e sobe do zero (o realm é reimportado) |
| `scripts/seed` | Cria o usuário de demonstração e aplica os dados de exemplo do banco |
| `scripts/test` | Sobe o ambiente e roda as suítes de teste; sai com erro se alguma falhar |
| `scripts/demo` | `reset` + `seed` e abre o navegador na aplicação |

```powershell
.\scripts\demo.ps1
```

```bash
./scripts/demo.sh
```

Na primeira execução o arquivo `.env` é criado a partir de `.env.exemplo` (senhas apenas para uso local).
O endereço é `https://localhost`; o certificado é autoassinado, então o navegador pede para aceitar o risco
na primeira visita. Usuário de demonstração: `investidor`, senha em `DEMO_SENHA` do `.env`. No primeiro login
o Keycloak exige ler o QR code com o aplicativo autenticador.

## Integração contínua

O `azure-pipelines.yml` está escrito para o Azure Pipelines, mas não foi configurado no serviço: as verificações
foram executadas na máquina local. Ele não faz deploy e define três trabalhos, cada um chamando um script:

| Trabalho | Script | Reprova quando |
| --- | --- | --- |
| Lint | `bash scripts/ci/lint.sh` | ESLint (`web`, `gateway`) ou Ruff (`calc`) aponta algo |
| Segurança | `bash scripts/ci/seguranca.sh` | o Semgrep (`p/default`) aponta algo, ou há dependência com vulnerabilidade alta ou crítica |
| Testes e acessibilidade | `bash scripts/test.sh` | alguma suíte falha, inclusive as verificações do axe |

As exceções do Semgrep ficam marcadas com `nosemgrep` no próprio arquivo, com o motivo no comentário acima.

## Estrutura

| Pasta | Conteúdo |
| --- | --- |
| `web` | Interface web (React, TypeScript, Redux Toolkit) |
| `gateway` | API Gateway (Node.js, Express) |
| `calc` | Motor de cálculo (Python, FastAPI) |
| `infra` | Proxy HTTPS, PostgreSQL, Keycloak (realm `tcc`) e testes de infraestrutura |
| `scripts` | Scripts de operação do ambiente |
| `docs` | Diagramas UML (PlantUML) |

## Ambiente

- **proxy** (nginx): única porta publicada (443), somente TLS 1.3, HSTS. Encaminha `/realms` e `/resources`
  ao Keycloak; o console de administração do Keycloak não é exposto.
- **keycloak**: realm `tcc` importado de `infra/keycloak/realm-tcc.json` a cada subida com banco vazio.
  MFA TOTP obrigatório, access token de 15 minutos, refresh token rotativo, senhas com Argon2id e proteção
  contra força bruta. Clients `web` (público, PKCE S256) e `gateway` (confidencial, conta de serviço).
  As telas de login e MFA usam o tema `tcc` ([detalhes](infra/keycloak/README.md)).
- **postgres**: bancos `tcc` (aplicação) e `keycloak`.
- **redis**: com senha, usado pelo gateway para limitar requisições.
- **web**: interface web, alcançada pelo proxy ([detalhes](web/README.md)).
- **migracoes**: roda antes do gateway; cria as tabelas e o usuário restrito que ele usa no banco.
- **calc**: motor de cálculo, só na rede interna ([contrato](calc/README.md)).
- **gateway**: API em `/api`, alcançada pelo proxy; exige token do realm `tcc` ([rotas](gateway/README.md)).

Os serviços ficam na rede interna `tcc-net`, sem acesso à internet; só o proxy também está na rede `borda`.
