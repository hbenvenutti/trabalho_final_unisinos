#!/usr/bin/env bash
# Testes de aceitação da infraestrutura local (F1): proxy TLS, containers e realm do Keycloak.
set -uo pipefail

readonly ENDERECO_PUBLICO="https://localhost"
readonly ENDERECO_KEYCLOAK_INTERNO="http://keycloak:8080"
readonly REALM="tcc"
readonly DURACAO_ACCESS_TOKEN_SEGUNDOS=900
readonly SENHA_USUARIO_TESTE="Senha-de-teste-123"

falhas=0
diretorio_temporario=$(mktemp -d)
token_administrador=""
nome_cliente_teste=""
id_cliente_teste=""
nome_usuario_teste=""
id_usuario_teste=""

curl_publico() {
  curl -sk --connect-to localhost:443:proxy:443 "$@"
}

aprovar() {
  echo "  ok    $1"
}

reprovar() {
  echo "  FALHA $1"

  falhas=$((falhas + 1))
}

verificar() {
  local descricao="$1"

  shift

  if "$@" >/dev/null 2>&1; then
    aprovar "$descricao"
    return
  fi

  reprovar "$descricao"
}

verificar_igual() {
  local descricao="$1" esperado="$2" obtido="$3"

  if [ "$esperado" = "$obtido" ]; then
    aprovar "$descricao"
    return
  fi

  reprovar "$descricao (esperado: $esperado, obtido: $obtido)"
}

conectar_com_tls() {
  openssl s_client -connect proxy:443 -servername localhost "$1" </dev/null
}

recusar_tls() {
  ! conectar_com_tls "$1"
}

testar_proxy() {
  echo "Proxy HTTPS"

  verificar "aceita TLS 1.3" conectar_com_tls -tls1_3
  verificar "recusa TLS 1.2" recusar_tls -tls1_2
  verificar "recusa TLS 1.1" recusar_tls -tls1_1
  verificar_igual "responde em /saude" "200" "$(curl_publico -o /dev/null -w '%{http_code}' "$ENDERECO_PUBLICO/saude")"
  verificar_igual "envia HSTS" "1" "$(curl_publico -I "$ENDERECO_PUBLICO/saude" | grep -ci '^strict-transport-security')"
}

testar_interface() {
  echo "Interface web"

  verificar_igual "proxy entrega a interface" "1" "$(curl_publico "$ENDERECO_PUBLICO/" | grep -c 'id="raiz"')"
  verificar_igual "interface envia Content-Security-Policy" "1" \
    "$(curl_publico -I "$ENDERECO_PUBLICO/" | grep -ci "^content-security-policy: default-src 'self'")"
  verificar_igual "endereço interno da interface abre a aplicação" "200" \
    "$(curl_publico -o /dev/null -w '%{http_code}' "$ENDERECO_PUBLICO/qualquer-tela")"
}

listar_containers() {
  docker compose -p "$COMPOSE_PROJECT_NAME" ps --format json | jq -s 'if .[0] | type == "array" then .[0] else . end'
}

testar_containers() {
  echo "Containers"

  local containers

  containers=$(listar_containers)

  for servico in postgres redis keycloak proxy calc gateway web; do
    verificar_igual "$servico saudável" "healthy" "$(echo "$containers" | jq -r --arg s "$servico" '.[] | select(.Service == $s) | .Health')"
  done

  verificar_igual "só o proxy publica porta no host" "proxy:443" \
    "$(echo "$containers" | jq -r '[.[] | select(.Publishers != null) | .Service as $s | .Publishers[] | select(.PublishedPort > 0) | "\($s):\(.PublishedPort)"] | unique | join(",")')"
}

obter_token_administrador() {
  curl -s "$ENDERECO_KEYCLOAK_INTERNO/realms/master/protocol/openid-connect/token" \
    -d grant_type=password -d client_id=admin-cli \
    --data-urlencode "username=$KC_BOOTSTRAP_ADMIN_USERNAME" \
    --data-urlencode "password=$KC_BOOTSTRAP_ADMIN_PASSWORD" | jq -r .access_token
}

chamar_api_administracao() {
  local metodo="$1" caminho="$2"

  shift 2

  curl -s -X "$metodo" -H "Authorization: Bearer $token_administrador" -H "Content-Type: application/json" \
    "$ENDERECO_KEYCLOAK_INTERNO/admin/realms/$REALM$caminho" "$@"
}

extrair_id_de_location() {
  grep -i '^location:' | tr -d '\r' | sed 's#.*/##'
}

criar_cliente_teste() {
  nome_cliente_teste="teste-infra-$RANDOM"

  id_cliente_teste=$(chamar_api_administracao POST /clients -i \
    -d "{\"clientId\":\"$nome_cliente_teste\",\"publicClient\":true,\"directAccessGrantsEnabled\":true,\"standardFlowEnabled\":false,\"protocolMappers\":[{\"name\":\"audiencia-gateway\",\"protocol\":\"openid-connect\",\"protocolMapper\":\"oidc-audience-mapper\",\"config\":{\"included.client.audience\":\"gateway\",\"access.token.claim\":\"true\"}}]}" \
    | extrair_id_de_location)
}

criar_usuario_teste() {
  nome_usuario_teste="teste-infra-$RANDOM"

  id_usuario_teste=$(chamar_api_administracao POST /users -i \
    -d "{\"username\":\"$nome_usuario_teste\",\"enabled\":true,\"email\":\"$nome_usuario_teste@example.com\",\"firstName\":\"Teste\",\"lastName\":\"Infra\",\"emailVerified\":true,\"credentials\":[{\"type\":\"password\",\"value\":\"$SENHA_USUARIO_TESTE\",\"temporary\":false}]}" \
    | extrair_id_de_location)
}

remover_dados_de_teste() {
  rm -rf "$diretorio_temporario"

  if [ -z "$token_administrador" ]; then
    return
  fi

  if [ -n "$id_cliente_teste" ]; then
    chamar_api_administracao DELETE "/clients/$id_cliente_teste" >/dev/null
  fi

  if [ -n "$id_usuario_teste" ]; then
    chamar_api_administracao DELETE "/users/$id_usuario_teste" >/dev/null
  fi
}

ler_claim_do_jwt() {
  local carga

  carga=$(echo "$1" | cut -d. -f2 | tr '_-' '/+')

  while [ $(( ${#carga} % 4 )) -ne 0 ]; do
    carga="$carga="
  done

  echo "$carga" | base64 -d | jq -r "$2"
}

pedir_token_por_senha() {
  curl_publico "$ENDERECO_PUBLICO/realms/$REALM/protocol/openid-connect/token" \
    -d grant_type=password -d "client_id=$1" -d "username=$2" --data-urlencode "password=$SENHA_USUARIO_TESTE"
}

renovar_token() {
  curl_publico -o /dev/null -w '%{http_code}' "$ENDERECO_PUBLICO/realms/$REALM/protocol/openid-connect/token" \
    -d grant_type=refresh_token -d "client_id=$1" -d "refresh_token=$2"
}

renovar_token_devolvendo_corpo() {
  curl_publico "$ENDERECO_PUBLICO/realms/$REALM/protocol/openid-connect/token" \
    -d grant_type=refresh_token -d "client_id=$1" -d "refresh_token=$2"
}

testar_tokens() {
  local cliente="$1" usuario="$2" resposta access_token refresh_original renovacao

  resposta=$(pedir_token_por_senha "$cliente" "$usuario")
  access_token=$(echo "$resposta" | jq -r .access_token)
  refresh_original=$(echo "$resposta" | jq -r .refresh_token)

  verificar_igual "access token dura 15 min" "$DURACAO_ACCESS_TOKEN_SEGUNDOS" \
    "$(ler_claim_do_jwt "$access_token" '.exp - .iat')"

  renovacao=$(renovar_token_devolvendo_corpo "$cliente" "$refresh_original")

  verificar_igual "refresh token gera novo refresh token" "true" \
    "$(echo "$renovacao" | jq -r --arg anterior "$refresh_original" '.refresh_token != null and .refresh_token != $anterior')"
  verificar_igual "refresh token anterior é recusado ao ser reutilizado" "400" "$(renovar_token "$cliente" "$refresh_original")"
}

testar_senha_e_forca_bruta() {
  local realm

  realm=$(chamar_api_administracao GET "")

  verificar_igual "política de senha exige Argon2" "true" "$(echo "$realm" | jq -r '.passwordPolicy | contains("hashAlgorithm(argon2)")')"
  verificar_igual "senha gravada com Argon2id" "argon2/id" \
    "$(chamar_api_administracao GET "/users/$id_usuario_teste/credentials" | jq -r '.[0].credentialData | fromjson | "\(.algorithm)/\(.additionalParameters.type[0])"')"
  verificar_igual "proteção contra força bruta ativa" "true" "$(echo "$realm" | jq -r .bruteForceProtected)"
}

testar_eventos_de_login() {
  verificar_igual "login fica registrado nos eventos do Keycloak" "true" \
    "$(chamar_api_administracao GET "/events?type=LOGIN&user=$id_usuario_teste" | jq 'length > 0')"
}

chamar_gateway() {
  curl_publico -o "$diretorio_temporario/resposta" -w '%{http_code}' "$ENDERECO_PUBLICO/api/eu" "$@"
}

testar_gateway() {
  local cliente="$1" usuario="$2" access_token

  access_token=$(pedir_token_por_senha "$cliente" "$usuario" | jq -r .access_token)

  verificar_igual "gateway recusa requisição sem token" "401" "$(chamar_gateway)"
  verificar_igual "gateway recusa token de outro emissor" "401" "$(chamar_gateway -H "Authorization: Bearer $token_administrador")"
  verificar_igual "gateway aceita token do realm pelo proxy" "200" "$(chamar_gateway -H "Authorization: Bearer $access_token")"
  verificar_igual "gateway identifica o usuário do token" "$id_usuario_teste" "$(jq -r .id "$diretorio_temporario/resposta")"
  verificar_igual "exportação traz nome e e-mail lidos do token" "Teste Infra <$usuario@example.com>" \
    "$(curl_publico -H "Authorization: Bearer $access_token" "$ENDERECO_PUBLICO/api/eu/exportacao" | jq -r '"\(.conta.nome) <\(.conta.email)>"')"
  verificar_igual "cliente web emite token para o gateway" "gateway" \
    "$(chamar_api_administracao GET "/clients?clientId=web" | jq -r '.[0].protocolMappers[]? | .config["included.client.audience"] // empty')"
}

cabecalhos_do_gateway() {
  curl_publico -D - -o /dev/null "$ENDERECO_PUBLICO/api/eu" "$@" | tr -d '\r'
}

esgotar_limite() {
  local token="$1" situacao=""

  for _ in $(seq 1 101); do
    situacao=$(chamar_gateway -H "Authorization: Bearer $token")

    if [ "$situacao" = "429" ]; then
      break
    fi
  done

  echo "$situacao"
}

testar_borda() {
  local cliente="$1" usuario="$2" access_token cabecalhos

  cabecalhos=$(cabecalhos_do_gateway -H "Origin: https://malicioso.exemplo")

  verificar_igual "gateway envia Content-Security-Policy" "1" "$(echo "$cabecalhos" | grep -ci '^content-security-policy:')"
  verificar_igual "HSTS não sai duplicado na API" "1" "$(echo "$cabecalhos" | grep -ci '^strict-transport-security:')"
  verificar_igual "CORS não libera origem desconhecida" "0" "$(echo "$cabecalhos" | grep -ci '^access-control-allow-origin:')"
  verificar_igual "CORS libera a origem da interface" "1" \
    "$(cabecalhos_do_gateway -H "Origin: $ENDERECO_PUBLICO" | grep -ci "^access-control-allow-origin: $ENDERECO_PUBLICO\$")"

  access_token=$(pedir_token_por_senha "$cliente" "$usuario" | jq -r .access_token)

  verificar_igual "gateway consulta o banco com o usuário restrito" "200" \
    "$(curl_publico -o /dev/null -w '%{http_code}' -H "Authorization: Bearer $access_token" "$ENDERECO_PUBLICO/api/carteiras")"
  verificar_igual "limite no Redis recusa o excesso com 429" "429" "$(esgotar_limite "$access_token")"
}

gerar_desafio_pkce() {
  printf %s "$1" | openssl dgst -sha256 -binary | base64 | tr '+/' '-_' | tr -d '='
}

extrair_acao_do_formulario() {
  grep -o 'action="[^"]*login-actions/authenticate[^"]*"' | head -1 | sed 's/^action="//;s/"$//;s/&amp;/\&/g'
}

testar_mfa_no_primeiro_login() {
  local usuario="$1" verificador desafio pagina_login acao pagina_seguinte cookies="$diretorio_temporario/cookies"

  verificador=$(head -c 48 /dev/urandom | base64 | tr -d '=+/\n')
  desafio=$(gerar_desafio_pkce "$verificador")

  pagina_login=$(curl_publico -c "$cookies" -b "$cookies" \
    "$ENDERECO_PUBLICO/realms/$REALM/protocol/openid-connect/auth?client_id=web&response_type=code&scope=openid&redirect_uri=https%3A%2F%2Flocalhost%2F&code_challenge=$desafio&code_challenge_method=S256&state=teste&nonce=teste")
  acao=$(echo "$pagina_login" | extrair_acao_do_formulario)

  pagina_seguinte=$(curl_publico -L -c "$cookies" -b "$cookies" "$acao" \
    --data-urlencode "username=$usuario" --data-urlencode "password=$SENHA_USUARIO_TESTE")

  verificar_igual "primeiro login exige configurar TOTP" "1" "$(echo "$pagina_seguinte" | grep -c 'name="totp"')"
  verificar_igual "telas de login usam o tema tcc" "1" "$(echo "$pagina_login" | grep -c '/login/tcc/css/tcc.css')"
}

# O token por senha usado nos testes não é emitido enquanto houver ação pendente. A conta nova nasce com a
# do autenticador, e ela é retirada somente deste usuário temporário.
conferir_e_liberar_usuario_teste() {
  local usuario

  usuario=$(chamar_api_administracao GET "/users/$id_usuario_teste")

  verificar_igual "conta nova nasce precisando configurar o autenticador" '["CONFIGURE_TOTP"]'     "$(echo "$usuario" | jq -c .requiredActions)"

  chamar_api_administracao PUT "/users/$id_usuario_teste" -d "$(echo "$usuario" | jq -c '.requiredActions = []')" >/dev/null
}

papeis_da_conta_de_servico_do_gateway() {
  local id_gestao id_conta

  id_gestao=$(chamar_api_administracao GET "/clients?clientId=realm-management" | jq -r '.[0].id')
  id_conta=$(chamar_api_administracao GET "/users?username=service-account-gateway&exact=true" | jq -r '.[0].id')

  chamar_api_administracao GET "/users/$id_conta/role-mappings/clients/$id_gestao" | jq -r '[.[].name] | sort | join(",")'
}

excluir_conta_pelo_gateway() {
  curl_publico -o /dev/null -w '%{http_code}' -X DELETE -H "Authorization: Bearer $1" "$ENDERECO_PUBLICO/api/eu"
}

chamar_api() {
  local metodo="$1" rota="$2" token="$3"

  shift 3

  curl_publico -X "$metodo" -H "Authorization: Bearer $token" -H 'Content-Type: application/json' \
    "$ENDERECO_PUBLICO$rota" "$@"
}

testar_simulacao() {
  local token="$1" id_da_carteira

  id_da_carteira=$(chamar_api POST /api/carteiras "$token" -d '{"nome":"Teste de infra","ativos":[
    {"codigo":"AAAA3","valorAtualEmCentavos":40000,"pesoAlvoEmPontosBase":5000},
    {"codigo":"BBBB3","valorAtualEmCentavos":25000,"pesoAlvoEmPontosBase":3000},
    {"codigo":"CCCC3","valorAtualEmCentavos":35000,"pesoAlvoEmPontosBase":2000}]}' | jq -r .id)

  verificar_igual "gateway simula o aporte usando o motor de cálculo" "8500,1500,0 75000" \
    "$(chamar_api POST "/api/carteiras/$id_da_carteira/simulacoes" "$token" -d '{"aporteEmCentavos":10000}' |
      jq -r '"\([.recomendacoes[].aporteEmCentavos | tostring] | join(",")) \(.aporteMinimoParaEquilibrarEmCentavos)"')"
  verificar_igual "histórico guarda a simulação no banco" "1" \
    "$(chamar_api GET "/api/carteiras/$id_da_carteira/simulacoes" "$token" | jq 'length')"
}

# Usa um usuário próprio, porque os testes seguintes ainda precisam do principal.
testar_exclusao_de_conta() {
  local cliente="$1" access_token id_principal="$id_usuario_teste" nome_principal="$nome_usuario_teste"

  verificar_igual "conta de serviço do gateway só gerencia usuários" "manage-users" \
    "$(papeis_da_conta_de_servico_do_gateway)"

  criar_usuario_teste
  conferir_e_liberar_usuario_teste

  access_token=$(pedir_token_por_senha "$cliente" "$nome_usuario_teste" | jq -r .access_token)

  # A carteira e a simulação criadas aqui são apagadas pela exclusão da conta.
  testar_simulacao "$access_token"

  verificar_igual "gateway exclui a conta de quem pediu" "204" "$(excluir_conta_pelo_gateway "$access_token")"
  verificar_igual "usuário excluído deixa de existir no Keycloak" "404" \
    "$(chamar_api_administracao GET "/users/$id_usuario_teste" -o /dev/null -w '%{http_code}')"
  verificar_igual "token de conta excluída é recusado" "401" "$(chamar_gateway -H "Authorization: Bearer $access_token")"
  verificar_igual "usuário principal continua no Keycloak" "200" \
    "$(chamar_api_administracao GET "/users/$id_principal" -o /dev/null -w '%{http_code}')"

  chamar_api_administracao DELETE "/users/$id_usuario_teste" >/dev/null

  id_usuario_teste="$id_principal"
  nome_usuario_teste="$nome_principal"
}

testar_realm() {
  echo "Keycloak (realm $REALM)"

  token_administrador=$(obter_token_administrador)

  if [ -z "$token_administrador" ] || [ "$token_administrador" = "null" ]; then
    reprovar "token de administrador obtido"
    return
  fi

  criar_cliente_teste
  criar_usuario_teste
  conferir_e_liberar_usuario_teste

  testar_tokens "$nome_cliente_teste" "$nome_usuario_teste"
  testar_eventos_de_login
  testar_senha_e_forca_bruta
  testar_gateway "$nome_cliente_teste" "$nome_usuario_teste"
  testar_exclusao_de_conta "$nome_cliente_teste"
  testar_borda "$nome_cliente_teste" "$nome_usuario_teste"
  # Por último: o login pelo navegador grava no usuário a ação obrigatória de configurar o TOTP,
  # o que bloquearia o fluxo por senha usado nos testes de token.
  testar_mfa_no_primeiro_login "$nome_usuario_teste"
}

trap remover_dados_de_teste EXIT

testar_proxy
testar_containers
testar_interface
testar_realm

echo

if [ "$falhas" -gt 0 ]; then
  echo "Infraestrutura: $falhas falha(s)."
  exit 1
fi

echo "Infraestrutura: sem falhas."
