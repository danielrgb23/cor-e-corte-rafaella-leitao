"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login } from "../acoes";

export function FormLogin() {
  const [estado, acao, pendente] = useActionState(login, null);
  return (
    <form action={acao}>
      <span className="marca">
        <span>
          Rafaella<em>.</em>Leitão
        </span>
        <small>Comissões</small>
      </span>
      <h1>Painel da administração</h1>
      <label className="campo">
        <span>Senha</span>
        <input type="password" name="senha" autoComplete="current-password" required autoFocus aria-invalid={!!estado?.erro} />
      </label>
      {estado?.erro && <p className="erro-form" role="alert">{estado.erro}</p>}
      <button type="submit" className="btn btn-escuro" style={{ minHeight: 46 }} disabled={pendente}>
        {pendente ? "Entrando…" : "Entrar"}
      </button>
      <Link href="/" className="pequeno apoio" style={{ justifySelf: "center" }}>
        Ir para a tela do tablet
      </Link>
    </form>
  );
}
