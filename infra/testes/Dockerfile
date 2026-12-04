FROM alpine:3.22

RUN apk add --no-cache bash curl jq openssl docker-cli docker-cli-compose

COPY testar-infra.sh /testes/testar-infra.sh

# Precisa de root para usar o socket do Docker; a imagem existe só para os testes e não publica porta.
# nosemgrep: dockerfile.security.missing-user-entrypoint.missing-user-entrypoint
ENTRYPOINT ["bash", "/testes/testar-infra.sh"]
