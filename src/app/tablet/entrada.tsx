"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { Avatar, Icone } from "@/components/ui";
import type { Colaborador } from "@/lib/tipos";
import { entrar } from "../acoes-tablet";
import { pedirTrocaDeFoto } from "./troca-foto";

export function Entrada({ colaboradores, comissaoHoje }: { colaboradores: Colaborador[]; comissaoHoje: boolean }) {
  // `foto`: a pessoa tocou na câmera; depois do PIN vai para a troca de foto, não para o lançamento.
  const [quem, setQuem] = useState<{ c: Colaborador; foto: boolean } | null>(null);
  const agora = useAgora();

  return (
    <main className="trava">
      <header className="trava-topo">
        <span className="marca">
          <span>
            Rafaella<em>.</em>Leitão
          </span>
          <small>Comissões</small>
        </span>
        {agora && (
          <span className="trava-hoje">
            <span className="num">{agora}</span>
            {comissaoHoje && <span className="trava-comissao">Hoje tem comissão</span>}
          </span>
        )}
      </header>

      <div className="trava-meio">
        {quem ? (
          <Pin quem={quem.c} motivo={quem.foto ? "foto" : "lancar"} voltar={() => setQuem(null)} />
        ) : colaboradores.length ? (
          <>
            <div className="trava-titulo">
              <h1>Quem está lançando?</h1>
              <p>Toque no seu nome e digite seu PIN.</p>
            </div>
            <ul className="pessoas">
              {colaboradores.map((c, i) => (
                <li key={c.id} className="pessoa" style={{ "--i": i } as CSSProperties}>
                  <button type="button" className="pessoa-entrar" onClick={() => setQuem({ c, foto: false })}>
                    <Avatar nome={c.nome} matiz={c.matiz} foto={c.foto} tamanho="xg" />
                    <strong>{c.nome}</strong>
                    {c.funcao && <span>{c.funcao}</span>}
                  </button>
                  <button type="button" className="pessoa-foto" onClick={() => setQuem({ c, foto: true })} aria-label={c.foto ? `Trocar a foto de ${c.nome}` : `Pôr foto de ${c.nome}`}>
                    <Icone nome="camera" tamanho={18} />
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <>
            <h1>Nenhum funcionário cadastrado ainda</h1>
            <p className="pin-msg">Cadastre a equipe e os PINs no painel da administração para começar a lançar.</p>
            <Link className="btn btn-mel btn-g" href="/admin/funcionarios">
              Abrir o painel
            </Link>
          </>
        )}
      </div>

      <footer className="trava-pe">
        <Link href="/admin">Administração</Link>
      </footer>
    </main>
  );
}

/** "sexta, 20 de novembro · 15:38", atualizado a cada 15 s. Vazio até montar, para não divergir do servidor. */
function useAgora() {
  const [texto, setTexto] = useState("");
  useEffect(() => {
    const fmt = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Recife" });
    const h = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Recife" });
    const tick = () => {
      const d = fmt.format(new Date());
      setTexto(`${d[0].toUpperCase()}${d.slice(1)} · ${h.format(new Date())}`);
    };
    tick();
    const t = setInterval(tick, 15_000);
    return () => clearInterval(t);
  }, []);
  return texto;
}

function Pin({ quem, motivo, voltar }: { quem: Colaborador; motivo: "lancar" | "foto"; voltar: () => void }) {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const digitado = useRef("");
  const [erro, setErro] = useState("");
  const [errou, setErrou] = useState(0);
  const [ocupado, setOcupado] = useState(false);

  const enviar = useCallback(
    async (completo: string) => {
      setOcupado(true);
      // Entrar já abre a tela de lançamento; o aviso faz ela começar pela troca de foto.
      pedirTrocaDeFoto(motivo === "foto" ? quem.id : null);
      const r = await entrar(quem.id, completo);
      if (r.ok) {
        router.refresh();
        return;
      }
      pedirTrocaDeFoto(null);
      setOcupado(false);
      digitado.current = "";
      setPin("");
      setErro(r.erro);
      setErrou((n) => n + 1);
    },
    [quem.id, motivo, router],
  );

  const digitar = useCallback(
    (d: string) => {
      if (ocupado || digitado.current.length >= 4) return;
      const novo = digitado.current + d;
      digitado.current = novo;
      setErro("");
      setPin(novo);
      if (novo.length === 4) void enviar(novo);
    },
    [ocupado, enviar],
  );

  const apagar = useCallback(() => {
    if (ocupado) return;
    digitado.current = digitado.current.slice(0, -1);
    setPin(digitado.current);
  }, [ocupado]);

  // Teclado físico, para quem usa no computador.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) digitar(e.key);
      else if (e.key === "Backspace") apagar();
      else if (e.key === "Escape") voltar();
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [digitar, apagar, voltar]);

  return (
    <div className="pin">
      <div className="pin-quem">
        <Avatar nome={quem.nome} matiz={quem.matiz} foto={quem.foto} tamanho="xg" />
        <strong>{quem.nome}</strong>
      </div>
      <div key={errou} className={`pin-pontos${errou ? " errou" : ""}`} role="status" aria-label={`${pin.length} de 4 números digitados`}>
        {[0, 1, 2, 3].map((i) => (
          <i key={i} className={i < pin.length ? "on" : ""} />
        ))}
      </div>
      <p className={`pin-msg${erro ? " erro" : ""}`} aria-live="polite">
        {erro || (ocupado ? "Conferindo…" : motivo === "foto" ? "Para trocar a foto, digite seu PIN." : "Digite seu PIN de 4 números.")}
      </p>
      <div className="teclado">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <button key={d} type="button" className="tecla" onClick={() => digitar(d)} disabled={ocupado}>
            {d}
          </button>
        ))}
        <button type="button" className="tecla acao" onClick={voltar}>
          Voltar
        </button>
        <button type="button" className="tecla" onClick={() => digitar("0")} disabled={ocupado}>
          0
        </button>
        <button type="button" className="tecla acao" onClick={apagar} aria-label="Apagar último número">
          <Icone nome="apagar" tamanho={26} />
        </button>
      </div>
    </div>
  );
}
