"use client";

import { useRef } from "react";

type Grupo = { titulo?: string; itens: { id: number; rotulo: string }[] };

/**
 * Lista de caixas de marcar agrupada, com "marcar todos" por grupo.
 * Envia um campo `name` por item marcado (valor = id). As caixas são livres, sem estado no React,
 * para o formulário poder limpar com reset().
 */
export function MarcarVarios({ name, grupos, marcados, vazio }: { name: string; grupos: Grupo[]; marcados: number[]; vazio?: string }) {
  const raiz = useRef<HTMLDivElement>(null);
  const sel = new Set(marcados);

  const todos = (grupo: HTMLElement | null, valor: boolean) => {
    grupo?.querySelectorAll<HTMLInputElement>("input[type=checkbox]").forEach((c) => (c.checked = valor));
  };

  if (!grupos.some((g) => g.itens.length)) return vazio ? <p className="apoio pequeno">{vazio}</p> : null;

  return (
    <div className="marcar-varios" ref={raiz}>
      {grupos.length > 1 && (
        <div className="marcar-varios-acoes">
          <button type="button" className="btn btn-p btn-liso" onClick={() => todos(raiz.current, true)}>
            Marcar tudo
          </button>
          <button type="button" className="btn btn-p btn-liso" onClick={() => todos(raiz.current, false)}>
            Desmarcar tudo
          </button>
        </div>
      )}
      {grupos.map((g, k) =>
        g.itens.length ? (
          <fieldset key={g.titulo ?? k} className="marcar-grupo">
            {g.titulo && (
              <legend>
                <span>{g.titulo}</span>
                <button
                  type="button"
                  className="btn btn-p btn-liso"
                  onClick={(e) => {
                    const grupo = (e.currentTarget.closest("fieldset") as HTMLElement | null);
                    const caixas = grupo?.querySelectorAll<HTMLInputElement>("input[type=checkbox]");
                    const tudo = caixas ? [...caixas].every((c) => c.checked) : false;
                    todos(grupo, !tudo);
                  }}
                >
                  Todos
                </button>
              </legend>
            )}
            <div className="marcar-itens">
              {g.itens.map((i) => (
                <label key={i.id} className="marcar">
                  <input type="checkbox" name={name} value={i.id} defaultChecked={sel.has(i.id)} /> {i.rotulo}
                </label>
              ))}
            </div>
          </fieldset>
        ) : null,
      )}
    </div>
  );
}
