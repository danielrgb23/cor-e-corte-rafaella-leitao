"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Icone } from "@/components/ui";
import { diaCurto } from "@/lib/formato";
import { desfazerConvite, desmarcarOptOut, ignorarConvite, marcarOptOut, registrarConvite } from "../../acoes-convites";

export type LinhaConvite = {
  id: number;
  nome: string;
  telefone: string;
  ultimaVisita: string;
  dias: number;
  servicos: string[];
  profissional: string | null;
  link: string;
};

const DESFAZER_MS = 8000;

export function ListaConvites({ linhas }: { linhas: LinhaConvite[] }) {
  // Clientes tirados da lista na hora do clique, antes de a página recarregar do servidor.
  const [escondidos, setEscondidos] = useState<Set<number>>(new Set());
  const [confirmando, setConfirmando] = useState<number | null>(null);
  const [, iniciar] = useTransition();

  const esconder = (id: number) => setEscondidos((s) => new Set(s).add(id));
  const mostrar = (id: number) =>
    setEscondidos((s) => {
      const n = new Set(s);
      n.delete(id);
      return n;
    });

  function enviar(l: LinhaConvite) {
    // Abre a aba no próprio clique, senão o navegador bloqueia como pop-up.
    window.open(l.link, "_blank", "noopener,noreferrer");
    esconder(l.id);
    iniciar(async () => {
      const r = await registrarConvite(l.id);
      if (!r.ok) {
        mostrar(l.id);
        toast.error(r.erro);
        return;
      }
      toast.success(`Convite para ${l.nome} registrado.`, {
        duration: DESFAZER_MS,
        action: {
          label: "Desfazer",
          onClick: async () => {
            const d = await desfazerConvite(r.id);
            if (d.ok) {
              mostrar(l.id);
              toast(`${l.nome} voltou para a lista.`);
            } else toast.error(d.erro ?? "Não deu para desfazer.");
          },
        },
      });
    });
  }

  function ignorar(l: LinhaConvite) {
    esconder(l.id);
    iniciar(async () => {
      const r = await ignorarConvite(l.id);
      if (!r.ok) {
        mostrar(l.id);
        toast.error(r.erro);
        return;
      }
      toast(`${l.nome} saiu da lista até a próxima visita.`, {
        duration: DESFAZER_MS,
        action: {
          label: "Desfazer",
          onClick: async () => {
            const d = await desfazerConvite(r.id);
            if (d.ok) mostrar(l.id);
            else toast.error(d.erro ?? "Não deu para desfazer.");
          },
        },
      });
    });
  }

  function optOut(l: LinhaConvite) {
    setConfirmando(null);
    esconder(l.id);
    iniciar(async () => {
      await marcarOptOut(l.id);
      toast(`${l.nome} não vai mais receber convites.`, {
        duration: DESFAZER_MS,
        action: {
          label: "Desfazer",
          onClick: async () => {
            await desmarcarOptOut(l.id);
            mostrar(l.id);
          },
        },
      });
    });
  }

  const visiveis = linhas.filter((l) => !escondidos.has(l.id));

  return (
    <section className="bloco">
      <div className="bloco-topo">
        <h2>Para convidar hoje</h2>
        <span>
          {visiveis.length} {visiveis.length === 1 ? "cliente" : "clientes"} · mais tempo sem voltar primeiro
        </span>
      </div>
      {visiveis.length ? (
        <div className="tabela-rolo">
          <table className="tabela convites" style={{ marginTop: 6, minWidth: 860 }}>
            <thead>
              <tr>
                <th>Cliente</th>
                <th>Última visita</th>
                <th className="n">Dias</th>
                <th>Último serviço</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {visiveis.map((l) => (
                <tr key={l.id}>
                  <td>
                    <strong className="forte">{l.nome}</strong>
                    <div className="apoio pequeno num">{l.telefone}</div>
                  </td>
                  <td className="num" style={{ whiteSpace: "nowrap" }}>{diaCurto(l.ultimaVisita)}</td>
                  <td className="n forte">{l.dias}</td>
                  <td>
                    {l.servicos.length ? l.servicos.join(", ") : <span className="traco">Não registrado</span>}
                    {l.profissional && <div className="apoio pequeno">com {l.profissional}</div>}
                  </td>
                  <td className="n">
                    <span className="acoes-linha">
                      {confirmando === l.id ? (
                        <>
                          <button type="button" className="btn btn-p btn-liso" onClick={() => setConfirmando(null)}>
                            Cancelar
                          </button>
                          <button type="button" className="btn btn-p btn-perigo" onClick={() => optOut(l)}>
                            Confirmar: não enviar mais
                          </button>
                        </>
                      ) : (
                        <>
                          <button type="button" className="btn btn-p btn-liso" onClick={() => setConfirmando(l.id)}>
                            Pediu para não receber
                          </button>
                          <button
                            type="button"
                            className="btn btn-p btn-liso"
                            title="Tira da lista sem enviar. Volta depois da próxima visita, como quem foi convidado."
                            onClick={() => ignorar(l)}
                          >
                            Ignorar
                          </button>
                          <button type="button" className="btn btn-escuro" onClick={() => enviar(l)}>
                            <Icone nome="conversa" />
                            Enviar no WhatsApp
                          </button>
                        </>
                      )}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="sem-dados">
          <p>Nenhum cliente para convidar hoje.</p>
        </div>
      )}
    </section>
  );
}
