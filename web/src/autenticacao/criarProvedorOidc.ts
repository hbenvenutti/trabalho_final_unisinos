import { UserManager, WebStorageStateStore } from 'oidc-client-ts';

import { ProvedorOidc } from './provedorOidc';

/** O Keycloak é alcançado pelo mesmo endereço da interface, então nada muda de um servidor para outro. */
export function criarProvedorOidc(janela: Window): ProvedorOidc {
  const raiz = `${janela.location.origin}/`;

  const gerenciador = new UserManager({
    authority: `${raiz}realms/tcc`,
    client_id: 'web',
    redirect_uri: raiz,
    post_logout_redirect_uri: raiz,
    // Authorization Code com PKCE (S256), o padrão da biblioteca para o fluxo "code".
    response_type: 'code',
    scope: 'openid profile',
    automaticSilentRenew: true,
    // Os tokens somem quando a aba é fechada.
    userStore: new WebStorageStateStore({ store: janela.sessionStorage }),
  });

  return new ProvedorOidc(gerenciador, {
    consulta: janela.location.search,
    limpar: () => janela.history.replaceState(null, '', janela.location.pathname),
  });
}
