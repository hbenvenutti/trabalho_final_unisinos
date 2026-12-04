# web

Interface web (React, TypeScript e Redux Toolkit, compilada com Vite). É servida por um nginx próprio, atrás do
proxy, no mesmo endereço do Keycloak e da API.

## Acesso

- Login e logout pelo Keycloak com Authorization Code e PKCE (`oidc-client-ts`), no cliente `web`.
- O endereço do Keycloak é o mesmo da página, então a interface não precisa de configuração por servidor.
- Os tokens ficam no `sessionStorage` da aba e não entram no estado do Redux. O access token é renovado com o
  refresh token; se a renovação falhar até a expiração, a interface volta à tela de entrada.
- O nginx envia uma Content-Security-Policy que só aceita recursos da própria aplicação.

## Carteiras

- A interface lista, cadastra e edita carteiras pela API (`/api/carteiras`). Excluir carteira ainda não tem tela.
- Valores são digitados no formato brasileiro (`1.234,56`) e convertidos para centavos e pontos base inteiros, sem
  ponto flutuante. `1234.56` é recusado, para não ser lido como outro valor.
- A interface confere os dados para apontar o campo com problema; quem decide se eles são aceitos é o gateway, e a
  mensagem de recusa dele aparece no formulário.
- Não há rotas: ao recarregar a página, a lista é aberta de novo e o que não foi salvo se perde. O mesmo vale se a
  sessão terminar com o formulário aberto.

## Simulação de aporte

- "Simular aporte", em cada carteira, abre a tela com o aviso de risco antes do formulário.
- O resultado vem em uma tabela, é resumido na região `status` para o leitor de tela e tem um gráfico de pesos
  (antes, alvo e depois) com descrição em texto. Cada barra leva o nome da série e o valor escritos.
- O gráfico usa SVG com a largura em atributo, por causa da Content-Security-Policy. As três cores foram conferidas
  para daltonismo e contraste mínimo de 3:1 com o fundo.
- O histórico da carteira é uma lista com um `details` por simulação.

## Metodologia e aviso de risco

- O menu do cabeçalho abre "Metodologia e riscos", com ou sem login, sem endereço próprio. A tela anterior fica
  escondida, e não é removida, para não apagar um formulário em andamento.
- O aviso de risco aparece nessa página, na lista de carteiras e na simulação, antes do formulário.
- A página descreve a regra do motor de cálculo (ver `calc/README.md`). Se a regra mudar, atualize a página.

## Meus dados

- A página "Meus dados", no menu de quem entrou, baixa `meus-dados.json` com a resposta de `/api/eu/exportacao`.
- Se a sessão terminar durante o preparo, o arquivo não é salvo e a interface volta ao início.

- "Excluir minha conta" pede uma confirmação antes de chamar `DELETE /api/eu`. Depois, a interface descarta os
  tokens sem redirecionar ao Keycloak, onde a conta já não existe, e avisa na tela de entrada.

## Acessibilidade

- Cabeçalho, conteúdo principal e rodapé como regiões; link "Pular para o conteúdo" no primeiro Tab.
- Foco visível em cada controle; avisos em uma região `status` e falhas em `alert`.
- Fonte Atkinson Hyperlegible, servida pela própria aplicação.
- No formulário, cada erro fica ligado ao campo por `aria-describedby`; a quantidade de erros é exibida em um aviso e o foco
  vai para o primeiro campo com problema. Ao abrir ou fechar o formulário, o foco vai para o título.
- O `jest-axe` confere cada estado da tela. Ele não mede contraste nem substitui o teste manual com teclado e
  leitor de tela.
- Limitação conhecida: no teste manual com o Narrador do Windows no Firefox, a confirmação de gravação da carteira
  ("Carteira salva") e o resumo da quantidade de campos a corrigir não foram anunciados, embora exibidos na tela.
  Nesses dois momentos o foco é movido para outro elemento.

## Testes

```bash
docker compose --profile testes run --rm --build testes-web
```
