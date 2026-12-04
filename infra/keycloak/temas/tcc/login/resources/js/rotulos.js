// Correções de acessibilidade em marcações do tema padrão do Keycloak 26.4, sem copiar os templates dele.
// Os testes em infra/testes-tema acusam se uma versão nova mudar essas marcações.
document.addEventListener('DOMContentLoaded', () => {
  ligarRotuloDoGrupo('totp');

  ligarRotuloDoGrupo('userLabel');

  ligarRotuloDoUsuarioInformado();

  descreverCodigoQr();
});

// Na configuração do autenticador, os rótulos apontam para um id que não existe.
function ligarRotuloDoGrupo(idDoCampo) {
  const grupo = document.getElementById(idDoCampo)?.closest('.pf-v5-c-form__group');

  const rotulo = grupo?.querySelector('label');

  if (rotulo) {
    rotulo.htmlFor = idDoCampo;
  }
}

// Na tela do código, o rótulo "usuário" não aponta para o campo que mostra o nome informado.
function ligarRotuloDoUsuarioInformado() {
  const campo = document.getElementById('kc-attempted-username');

  const rotulo = document.querySelector('label[for="username"]');

  if (campo && rotulo) {
    rotulo.htmlFor = campo.id;
  }
}

// A descrição original da imagem é fixa e em inglês.
function descreverCodigoQr() {
  const imagem = document.getElementById('kc-totp-secret-qr-code');

  if (imagem) {
    imagem.alt = 'Código QR para configurar o aplicativo autenticador';
  }
}
