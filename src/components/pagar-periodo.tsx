"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { pagarPeriodo } from "@/app/admin/acoes";
import { brl } from "@/lib/formato";
import type { AbertoNoPeriodo } from "@/lib/metricas";
import { Avatar, Icone } from "./ui";

/**
 * "Baixar planilha" que, logo depois de baixar, pergunta se o pagamento das comissões do período já pode ser registrado.
 * Confirmar registra o pagamento de todos os funcionários de uma vez (um pagamento por pessoa).
 */
type Props = { de: string; ate: string; rotulo: string; abertos: AbertoNoPeriodo[] };

export function PlanilhaEPagamento({ href, ...props }: Props & { href: string }) {
  // Cada download abre uma confirmação nova (remonta), sem a mensagem da vez anterior.
  const [abertura, setAbertura] = useState(0);
  return (
    <>
      <a
        className="btn btn-escuro"
        href={href}
        download
        // O download segue normalmente; a confirmação abre logo em seguida.
        onClick={() => setTimeout(() => setAbertura((n) => n + 1), 300)}
      >
        <Icone nome="baixar" /> Baixar planilha
      </a>
      {abertura > 0 && <Confirmacao key={abertura} {...props} />}
    </>
  );
}

function Confirmacao({ de, ate, rotulo, abertos }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [estado, despachar, pendente] = useActionState(pagarPeriodo, null);
  const total = abertos.reduce((a, p) => a + p.valor, 0);
  const fechar = () => dialogo.current?.close();

  useEffect(() => {
    dialogo.current?.showModal();
  }, []);

  // Depois de confirmar, a página recarrega os dados; a mensagem de sucesso fica até fechar.
  const pago = !!estado?.ok;
  useEffect(() => {
    if (pago) dialogo.current?.querySelector<HTMLButtonElement>("[data-fechar]")?.focus();
  }, [pago]);

  return (
    <>
      <dialog ref={dialogo} className="dialogo" aria-labelledby="pagar-titulo" onClick={(e) => e.target === dialogo.current && fechar()}>
        <div className="dialogo-corpo">
          {pago ? (
            <>
              <span className="dialogo-ok" aria-hidden="true">
                <Icone nome="certo" tamanho={26} />
              </span>
              <h2 id="pagar-titulo">Pagamento registrado</h2>
              <p role="status">{estado.ok} Se precisar, desfaça cada um em “Pagamentos registrados”.</p>
              <div className="dialogo-acoes">
                <button type="button" className="btn btn-escuro btn-g" data-fechar onClick={fechar}>
                  Fechar
                </button>
              </div>
            </>
          ) : abertos.length ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const dados = new FormData(e.currentTarget);
                startTransition(() => despachar(dados));
              }}
            >
              <input type="hidden" name="de" value={de} />
              <input type="hidden" name="ate" value={ate} />
              <h2 id="pagar-titulo">Confirmar o pagamento das comissões de {rotulo}?</h2>
              <p>A planilha foi baixada. Se você já pagou, registre agora o pagamento de todos de uma vez. Lançamentos de fora deste período continuam em aberto.</p>

              <ul className="dialogo-lista">
                {abertos.map((p) => (
                  <li key={p.id}>
                    <Avatar nome={p.nome} matiz={p.matiz} />
                    <span>{p.nome}</span>
                    <span className="apoio pequeno">
                      {p.atendimentos} {p.atendimentos === 1 ? "atendimento" : "atendimentos"}
                    </span>
                    <b className="num">{brl(p.valor)}</b>
                  </li>
                ))}
                <li className="dialogo-total">
                  <span>Total</span>
                  <b className="num">{brl(total)}</b>
                </li>
              </ul>

              <label className="campo">
                <span>Como pagou? (opcional)</span>
                <input name="obs" maxLength={200} placeholder="Pix, dinheiro…" autoComplete="off" />
              </label>

              {estado?.erro && (
                <p className="erro-form" role="alert">
                  {estado.erro}
                </p>
              )}

              <div className="dialogo-acoes">
                <button type="submit" className="btn btn-escuro btn-g" disabled={pendente}>
                  {pendente ? "Registrando…" : `Confirmar pagamento de ${brl(total)}`}
                </button>
                <button type="button" className="btn btn-g" onClick={fechar} disabled={pendente}>
                  Agora não
                </button>
              </div>
            </form>
          ) : (
            <>
              <h2 id="pagar-titulo">Nada a pagar em {rotulo}</h2>
              <p>A planilha foi baixada. Não há comissão em aberto de atendimentos deste período.</p>
              <div className="dialogo-acoes">
                <button type="button" className="btn btn-escuro btn-g" data-fechar onClick={fechar}>
                  Fechar
                </button>
              </div>
            </>
          )}
        </div>
      </dialog>
    </>
  );
}
