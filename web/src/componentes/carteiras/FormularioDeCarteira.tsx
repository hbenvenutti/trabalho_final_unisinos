import { FormEvent, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { Carteira } from '../../carteiras/carteira';
import { CAMPO_DA_SOMA, CAMPO_DO_NOME, conferirRascunho, identificarCampo } from '../../carteiras/rascunho';
import { edicaoFechada, falhaDescartada, salvarCarteira } from '../../estado/carteiras';
import { usarDespacho, usarSeletor } from '../../estado/loja';
import { AcoesDoFormulario } from './AcoesDoFormulario';
import { CampoDeTexto } from './CampoDeTexto';
import { CamposDoAtivo } from './CamposDoAtivo';
import { SomaDosPesos } from './SomaDosPesos';
import { useRascunho } from './useRascunho';

export function FormularioDeCarteira({ carteira }: { carteira?: Carteira }) {
  const despachar = usarDespacho();
  const { salvando, falha } = usarSeletor((estado) => estado.carteiras);
  const { rascunho, mudarNome, mudarAtivo, adicionarAtivo, removerAtivo } = useRascunho(carteira);
  const [tentouSalvar, definirTentouSalvar] = useState(false);
  const titulo = useRef<HTMLHeadingElement>(null);

  useEffect(() => titulo.current?.focus(), []);

  // Os erros só aparecem depois da primeira tentativa e somem conforme os campos são corrigidos.
  const errosAtuais = tentouSalvar ? conferirRascunho(rascunho).erros : [];
  const erros = new Map(errosAtuais.map((erro) => [erro.campo, erro.mensagem]));
  const erroDaSoma = erros.get(CAMPO_DA_SOMA);
  const mensagemDoAlerta = errosAtuais.length > 0 ? resumirErros(errosAtuais.length) : falha;

  function enviar(evento: FormEvent) {
    evento.preventDefault();

    if (salvando) {
      return;
    }

    const { erros: encontrados, dados } = conferirRascunho(rascunho);

    if (!dados) {
      despachar(falhaDescartada());
      // A tela é atualizada antes, para o leitor de tela já encontrar o erro ligado ao campo.
      flushSync(() => definirTentouSalvar(true));
      focar(encontrados[0].campo === CAMPO_DA_SOMA ? identificarCampo(0, 'peso') : encontrados[0].campo);

      return;
    }

    void despachar(salvarCarteira({ carteiraId: carteira?.id ?? null, dados }));
  }

  function adicionar() {
    flushSync(adicionarAtivo);

    focar(identificarCampo(rascunho.ativos.length, 'codigo'));
  }

  function remover(chave: number, indice: number) {
    flushSync(() => removerAtivo(chave));

    focar(identificarCampo(Math.min(indice, rascunho.ativos.length - 2), 'codigo'));
  }

  function cancelar() {
    if (!salvando) {
      despachar(edicaoFechada());
    }
  }

  return (
    <>
      <h1 ref={titulo} tabIndex={-1}>
        {carteira ? 'Editar carteira' : 'Nova carteira'}
      </h1>

      <form noValidate onSubmit={enviar}>
        <CampoDeTexto
          id={CAMPO_DO_NOME}
          rotulo="Nome da carteira"
          value={rascunho.nome}
          erro={erros.get(CAMPO_DO_NOME)}
          aoMudar={mudarNome}
        />

        {rascunho.ativos.map((ativo, indice) => (
          <CamposDoAtivo
            key={ativo.chave}
            indice={indice}
            ativo={ativo}
            erros={erros}
            somaInvalida={Boolean(erroDaSoma)}
            aoMudar={(campo, valor) => mudarAtivo(ativo.chave, campo, valor)}
            aoRemover={rascunho.ativos.length > 1 ? () => remover(ativo.chave, indice) : undefined}
          />
        ))}

        <button type="button" className="botao-secundario" onClick={adicionar}>
          Adicionar ativo
        </button>

        <SomaDosPesos ativos={rascunho.ativos} erro={erroDaSoma} />

        {mensagemDoAlerta && (
          <p role="alert" className="falha">
            {mensagemDoAlerta}
          </p>
        )}

        <AcoesDoFormulario salvando={salvando} aoCancelar={cancelar} />
      </form>
    </>
  );
}

function resumirErros(quantidade: number): string {
  return `Corrija ${quantidade} ${quantidade === 1 ? 'campo' : 'campos'} para salvar.`;
}

function focar(id: string): void {
  document.getElementById(id)?.focus();
}
