# gateway

API Gateway (Node.js, Express e TypeScript). O navegador chega a ele pelo proxy, nas rotas `/api`.

## Autenticação

Cada rota `/api` exige `Authorization: Bearer <access token>`. São conferidos a assinatura (RS256, com as chaves
publicadas pelo Keycloak e mantidas em cache), a expiração, o emissor, a audiência `gateway` e o usuário.

| Rota | O que faz |
| --- | --- |
| `GET /api/eu` | Devolve o identificador do usuário do token |
| `GET /api/eu/exportacao` | Devolve em JSON os dados do usuário, como arquivo para baixar |
| `DELETE /api/eu` | Apaga os dados e a conta do usuário (204) |
| `GET /api/carteiras` | Lista as carteiras do usuário |
| `POST /api/carteiras` | Cria uma carteira com os ativos (201) |
| `GET /api/carteiras/{id}` | Consulta uma carteira |
| `PUT /api/carteiras/{id}` | Altera o nome e substitui os ativos |
| `DELETE /api/carteiras/{id}` | Exclui a carteira, os ativos e as simulações (204) |
| `POST /api/carteiras/{id}/simulacoes` | Calcula a divisão de `aporteEmCentavos` no motor e grava (201) |
| `GET /api/carteiras/{id}/simulacoes` | Histórico da carteira, da simulação mais recente à mais antiga |

| Resposta | Quando |
| --- | --- |
| 400 | Entrada inválida; `mensagem` explica o motivo |
| 401 | Sem token, ou token inválido ou expirado |
| 403 | A carteira pertence a outro usuário |
| 404 | A carteira não existe |
| 413 | Corpo da requisição acima de 100 kB |
| 429 | Limite de requisições do usuário excedido; `Retry-After` informa a espera |
| 503 | Não foi possível obter as chaves do Keycloak, ou o Redis ou o motor de cálculo está fora do ar |

## Segurança de borda

- **Limite:** 100 requisições por minuto por usuário (`LIMITE_DE_REQUISICOES_POR_MINUTO`), em janela fixa no
  Redis. Requisições sem token válido são recusadas antes e não entram na contagem.
- **Cabeçalhos:** `helmet` em cada resposta; as rotas `/api` não são guardadas em cache.
- **CORS:** só a origem de `ORIGEM_PERMITIDA`. É uma proteção aplicada pelo navegador; não substitui o token.
- **Entrada:** o formato é conferido com `zod`, as regras no domínio, e as consultas são parametrizadas.

## Carteira

```json
{
  "nome": "Longo prazo",
  "ativos": [{ "codigo": "ACAO-A", "valorAtualEmCentavos": 450000, "pesoAlvoEmPontosBase": 10000 }]
}
```

Os ativos são cadastrados, alterados e removidos junto com a carteira, para que os pesos alvo sempre somem 100%
(10000 pontos base).

## Simulação

- O gateway envia a carteira guardada e o aporte ao motor de cálculo (`CALCULO_ENDERECO`), com prazo de 5 segundos.
  Se o motor falhar ou devolver algo incoerente com o aporte, nada é gravado.
- A simulação guarda o peso alvo usado em cada ativo, porque a carteira pode mudar depois. Ela não guarda os
  valores que a carteira tinha na época.
- `versaoDoAlgoritmo` identifica a regra (`maior-atraso-1`). Se a regra do motor mudar, mude esta versão.
- O histórico é apagado junto com a carteira ou a conta.

## Auditoria

Criar, alterar e excluir carteira grava um registro na tabela `auditoria`: usuário, ação (`carteira.criada`,
`carteira.alterada`, `carteira.excluida`), recurso (`carteira:<id>`) e data. Não há nomes nem valores.

- A operação e o registro são gravados na mesma transação: se o registro falhar, nada muda.
- O usuário `gateway` só insere e consulta a tabela; não altera nem apaga registros.
- Consultas e requisições recusadas não geram registro.
- O login fica nos eventos do Keycloak (`eventsEnabled` no `realm-tcc.json`), que guardam também o endereço IP.
- Cada exportação grava `dados.exportados`, com o recurso `dados`.
- A exclusão de conta grava `conta.excluida`, sem usuário.
- Cada simulação grava `simulacao.criada`, com o recurso `simulacao:<id>`, sem o aporte nem os ativos.

## Exportação dos dados (LGPD)

- Traz a conta, as carteiras com os ativos, as simulações e a trilha de auditoria do usuário.
- Nome, nome de usuário e e-mail vêm do access token; o gateway não os guarda nem consulta o Keycloak por eles.
- Cada simulação vem com o aporte, a data e a recomendação por ativo.
- Não traz o que fica só no Keycloak, como os eventos de login (com endereço IP).

## Exclusão da conta (LGPD)

- Numa única transação, apaga o usuário, as carteiras, os ativos e as simulações, deixa nulo o `usuario_id` na auditoria e só
  confirma depois de o Keycloak remover a conta. Se o Keycloak falhar, nada é apagado e a resposta é 503.
- Se a confirmação no banco falhar depois da remoção, a exclusão pode ser repetida com o mesmo token enquanto
  ele valer: a conta que já não existe conta como removida. Depois disso, os dados precisam ser apagados à mão.
- A conta excluída fica anotada no Redis por 16 minutos, e os tokens dela são recusados com 401. A anotação se
  perde se o Redis for recriado nesse intervalo.
- Para remover a conta, o gateway usa a própria conta de serviço, com o papel `manage-users` do realm. O papel
  vale para qualquer usuário do realm; o Keycloak não tem um que permita apagar só a própria conta.
- Os eventos de login que o Keycloak já guardou, com endereço IP, não são apagados.

## Banco

O serviço `migracoes` (`src/migrar.ts`) aplica, em ordem, os arquivos de `migracoes/` antes de o gateway subir;
cada um roda uma única vez. Arquivo já aplicado não deve ser editado: crie o próximo.

O gateway acessa o banco com o usuário `gateway`, que não é superusuário nem altera o esquema. Tabela nova
precisa ser liberada em `src/infra/usuarioDaAplicacao.ts`.

## Testes

```bash
docker compose --profile testes run --rm --build testes-gateway
```

No container, os testes de integração usam o PostgreSQL descartável `postgres-testes`. Um `npm test` sem
`PGHOST` roda só os testes que não precisam de banco.

O `realm-tcc.json` ganhou a audiência `gateway` no cliente `web` e o registro de eventos. Como o realm só é
importado com o banco vazio, um ambiente criado antes disso precisa de `scripts/reset`, que apaga os dados
locais, ou do mesmo ajuste feito no console do Keycloak.
