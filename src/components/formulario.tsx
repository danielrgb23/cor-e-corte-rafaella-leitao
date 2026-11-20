"use client";

import { startTransition, useActionState, useEffect, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

type Estado = { erro?: string; ok?: string } | null;

/**
 * Formulário ligado a uma ação do servidor. Mantém o que foi digitado quando a ação devolve erro
 * e mostra a mensagem ao lado do botão.
 */
export function Formulario({
  acao, children, enviar = "Salvar", limpar = false, extra, className = "formulario",
}: {
  acao: (estado: Estado, dados: FormData) => Promise<Estado>;
  children: ReactNode;
  enviar?: string;
  /** Limpa os campos depois de salvar (formulários de cadastro novo). */
  limpar?: boolean;
  extra?: ReactNode;
  className?: string;
}) {
  const [estado, despachar, pendente] = useActionState(acao, null);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (limpar && estado?.ok) ref.current?.reset();
  }, [estado, limpar]);

  return (
    <form
      ref={ref}
      className={className}
      onSubmit={(e) => {
        // Botões com ação própria (ex.: excluir) seguem direto para a ação deles.
        if (((e.nativeEvent as SubmitEvent).submitter as HTMLElement | null)?.dataset.direto) return;
        e.preventDefault();
        const dados = new FormData(e.currentTarget);
        startTransition(() => despachar(dados));
      }}
    >
      {children}
      <div className="acoes">
        <button type="submit" className="btn btn-escuro" disabled={pendente}>
          {pendente ? "Salvando…" : enviar}
        </button>
        {extra}
        {estado?.erro && <span className="erro-form" role="alert">{estado.erro}</span>}
        {estado?.ok && !pendente && <span className="apoio pequeno" role="status">{estado.ok}</span>}
      </div>
    </form>
  );
}

/** Botão de envio que se desabilita enquanto a ação do formulário roda. */
export function Botao({ children, className = "btn", ocupado }: { children: ReactNode; className?: string; ocupado?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending}>
      {pending && ocupado ? ocupado : children}
    </button>
  );
}
