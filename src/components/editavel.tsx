"use client";

import { useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Formulario } from "./formulario";
import { Icone } from "./ui";

type Estado = { erro?: string; ok?: string } | null;
type Acao = (estado: Estado, dados: FormData) => Promise<Estado>;

/** Pisca a linha salva por um instante, para o olho achar o que mudou. */
function marcarSalvo(el: HTMLElement | null) {
  if (!el) return;
  el.scrollIntoView({ block: "nearest", behavior: "smooth" });
  el.classList.remove("salvo");
  void el.offsetWidth; // reinicia a animação se salvar duas vezes seguidas
  el.classList.add("salvo");
}

/**
 * Linha de uma lista que abre para edição logo abaixo dela.
 * - Aberta, a linha fica destacada e o "Editar" vira "Fechar".
 * - Fecha ao salvar (com aviso), em "Cancelar", no "Fechar" ou com Esc. Fechar sem salvar descarta o que foi mudado.
 * - `grupo`: linhas do mesmo grupo abrem uma de cada vez.
 */
export function LinhaEditavel({
  resumo, acao, children, grupo, inativo = false, enviar = "Salvar alterações",
}: {
  resumo: ReactNode;
  acao: Acao;
  children: ReactNode;
  grupo: string;
  inativo?: boolean;
  enviar?: string;
}) {
  const [aberto, setAberto] = useState(false);
  // Trocar a chave remonta o formulário: volta aos valores salvos e limpa mensagens.
  const [versao, setVersao] = useState(0);
  const linha = useRef<HTMLElement>(null);

  const fechar = () => {
    setAberto(false);
    setVersao((v) => v + 1);
  };

  return (
    <details
      className="editavel"
      name={grupo}
      open={aberto}
      onToggle={(e) => {
        const agora = e.currentTarget.open;
        if (agora === aberto) return;
        setAberto(agora);
        if (agora) requestAnimationFrame(() => linha.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
        else setVersao((v) => v + 1);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && aberto) {
          e.preventDefault();
          fechar();
          linha.current?.focus();
        }
      }}
    >
      <summary ref={linha} className={`linha${inativo ? " inativo" : ""}`}>
        {resumo}
        <span className="editar-rotulo">
          {aberto ? (
            <>
              Fechar <Icone nome="x" tamanho={14} />
            </>
          ) : (
            <>
              Editar <Icone nome="seta" tamanho={14} />
            </>
          )}
        </span>
      </summary>
      <Formulario
        key={versao}
        acao={acao}
        enviar={enviar}
        cancelar={fechar}
        aoSalvar={(msg) => {
          toast.success(msg);
          fechar();
          requestAnimationFrame(() => marcarSalvo(linha.current));
        }}
      >
        {children}
      </Formulario>
    </details>
  );
}

/**
 * Bloco de cadastro recolhido: um botão "Novo …" abre o formulário.
 * Fecha depois de cadastrar (com aviso) ou em "Cancelar".
 */
export function NovoCadastro({ titulo, botao, acao, children }: { titulo: string; botao: string; acao: Acao; children: ReactNode }) {
  const [aberto, setAberto] = useState(false);
  const [versao, setVersao] = useState(0);
  const bloco = useRef<HTMLElement>(null);

  const fechar = () => {
    setAberto(false);
    setVersao((v) => v + 1);
  };

  return (
    <section ref={bloco} className={`bloco novo-cadastro${aberto ? " aberto" : ""}`}>
      <div className="bloco-topo">
        <h2>{titulo}</h2>
        {aberto ? (
          <button type="button" className="btn btn-p btn-liso fechar-painel" onClick={fechar}>
            Fechar <Icone nome="x" tamanho={14} />
          </button>
        ) : (
          <button type="button" className="btn btn-escuro" onClick={() => setAberto(true)} aria-expanded={false}>
            <Icone nome="mais" /> {botao}
          </button>
        )}
      </div>
      {aberto && (
        <Formulario
          key={versao}
          acao={acao}
          enviar="Cadastrar"
          cancelar={fechar}
          aoSalvar={(msg) => {
            toast.success(msg);
            fechar();
          }}
        >
          {children}
        </Formulario>
      )}
    </section>
  );
}
