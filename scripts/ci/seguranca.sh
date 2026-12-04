#!/usr/bin/env bash
# Análise estática do código (SAST) e auditoria das dependências; sai com erro se alguma reprovar.
source "$(dirname "$0")/../comum.sh"

readonly IMAGEM_DO_SEMGREP="semgrep/semgrep:1.186.0"
readonly IMAGEM_DO_NODE="node:24-alpine"
readonly IMAGEM_DO_PYTHON="python:3.12-slim"
readonly VERSAO_DO_PIP_AUDIT="2.10.1"
# Reprova a partir desta gravidade; abaixo dela o relatório só informa.
readonly GRAVIDADE_QUE_REPROVA="high"

garantir_docker

# O Docker no Windows precisa do caminho no formato do Windows.
readonly PASTA_NO_HOSPEDEIRO="$(pwd -W 2>/dev/null || pwd)"

reprovadas=0

verificar() {
  local descricao="$1"

  shift

  echo "== $descricao"

  if ! "$@"; then
    reprovadas=$((reprovadas + 1))
  fi
}

# O Semgrep analisa os arquivos versionados; o Git precisa confiar na pasta montada.
analisar_codigo() {
  docker run --rm -v "$PASTA_NO_HOSPEDEIRO:/src:ro" -w /src \
    -e GIT_CONFIG_COUNT=1 -e GIT_CONFIG_KEY_0=safe.directory -e GIT_CONFIG_VALUE_0=/src \
    "$IMAGEM_DO_SEMGREP" semgrep scan --config p/default --metrics=off --error
}

auditar_node() {
  docker run --rm -v "$PASTA_NO_HOSPEDEIRO/$1:/app:ro" -w /app "$IMAGEM_DO_NODE" \
    npm audit --audit-level="$GRAVIDADE_QUE_REPROVA"
}

auditar_python() {
  docker run --rm -v "$PASTA_NO_HOSPEDEIRO/calc:/app:ro" -w /app "$IMAGEM_DO_PYTHON" \
    sh -c "pip install --quiet --root-user-action=ignore pip-audit==$VERSAO_DO_PIP_AUDIT && pip-audit -r requirements-dev.txt"
}

verificar "SAST (Semgrep)" analisar_codigo
verificar "dependências do web" auditar_node web
verificar "dependências do gateway" auditar_node gateway
verificar "dependências do motor de cálculo" auditar_python

if [ "$reprovadas" -gt 0 ]; then
  echo "$reprovadas verificação(ões) de segurança reprovada(s)." >&2
  exit 1
fi

echo "Verificações de segurança sem falhas."
