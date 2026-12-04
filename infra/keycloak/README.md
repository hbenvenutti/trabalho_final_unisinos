# Keycloak

O realm `tcc` é importado de `realm-tcc.json` quando o banco está vazio.

## MFA

Quem tem senha e autenticador informa os dois. Cada conta nova nasce com a ação obrigatória `CONFIGURE_TOTP`, para
que o cadastro não libere o acesso antes do segundo fator. No `realm-tcc.json`, `requiredActions` traz a lista
padrão inteira: ao declarar a lista, as ações que ficam de fora deixam de existir no realm.

Em um ambiente que já existe, aplique sem apagar os dados (as contas atuais não mudam):

```powershell
docker compose exec keycloak bash -c '/opt/keycloak/bin/kcadm.sh config credentials --server http://localhost:8080 --realm master --user "$KC_BOOTSTRAP_ADMIN_USERNAME" --password "$KC_BOOTSTRAP_ADMIN_PASSWORD" && /opt/keycloak/bin/kcadm.sh update authentication/required-actions/CONFIGURE_TOTP -r tcc -s defaultAction=true'
```

## Conta de serviço do gateway

O cliente `gateway` tem uma conta de serviço com um único papel do `realm-management`: `manage-users`. Ele é usado
para remover a conta de quem pede a exclusão. O papel vale para qualquer usuário do realm, inclusive para alterar
e trocar senha; por isso o segredo do cliente fica só no `.env` e o console de administração não é exposto.

Em um ambiente que já existe, conceda o papel sem apagar os dados:

```powershell
docker compose exec keycloak bash -c '/opt/keycloak/bin/kcadm.sh config credentials --server http://localhost:8080 --realm master --user "$KC_BOOTSTRAP_ADMIN_USERNAME" --password "$KC_BOOTSTRAP_ADMIN_PASSWORD" && /opt/keycloak/bin/kcadm.sh add-roles -r tcc --uusername service-account-gateway --cclientid realm-management --rolename manage-users'
```

## Tema de login

`temas/tcc/login` herda o tema padrão `keycloak.v2` e muda só o necessário:

- cores da interface web, fundo liso e modo escuro desligado, para haver uma única paleta conferida;
- contorno visível em cada parada do Tab;
- um script que liga rótulos a campos que o tema padrão deixa sem nome e traduz a descrição do QR code;
- a instrução do autenticador cita o botão "Enviar", que é o que existe na tela.

As correções dependem das marcações do Keycloak 26.4. Ao trocar de versão, rode os testes do tema.

### Ambiente que já existe

A importação não altera um realm já criado. Para aplicar o tema sem apagar os dados, recrie o container
(`docker compose up -d --wait keycloak`) e rode:

```powershell
docker compose exec keycloak bash -c '/opt/keycloak/bin/kcadm.sh config credentials --server http://localhost:8080 --realm master --user "$KC_BOOTSTRAP_ADMIN_USERNAME" --password "$KC_BOOTSTRAP_ADMIN_PASSWORD" && /opt/keycloak/bin/kcadm.sh update realms/tcc -s loginTheme=tcc'
```

## Testes das telas

```bash
docker compose --profile testes run --rm --build testes-tema
```

Um Keycloak descartável importa o mesmo realm, e um Chromium percorre as telas de entrada, cadastro,
configuração do autenticador e pedido do código, inclusive com erro. Em cada uma são conferidos o idioma, as
violações sérias ou críticas do axe e o contraste do texto; em parte delas, o foco visível. O axe não mede o
contraste de bordas e ícones, e os testes não substituem o teste manual com leitor de tela.

A mesma suíte faz um cadastro pela tela e confere que o acesso só é liberado depois de configurar o autenticador.
