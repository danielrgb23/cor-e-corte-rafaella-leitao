"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { reduzirFoto } from "@/components/foto";
import { Avatar, Icone } from "@/components/ui";
import type { Colaborador } from "@/lib/tipos";
import { sair, trocarMinhaFoto } from "../acoes-tablet";

const CHAVE = "rl-trocar-foto";

/** Marca (ou desmarca) que, ao entrar, a pessoa quer trocar a foto e não lançar. */
export function pedirTrocaDeFoto(colaboradorId: number | null) {
  try {
    if (colaboradorId == null) sessionStorage.removeItem(CHAVE);
    else sessionStorage.setItem(CHAVE, String(colaboradorId));
  } catch {}
}

/** Lê e apaga o pedido. Só vale para quem acabou de entrar. */
export function querTrocarFoto(colaboradorId: number): boolean {
  try {
    const v = sessionStorage.getItem(CHAVE);
    sessionStorage.removeItem(CHAVE);
    return v === String(colaboradorId);
  } catch {
    return false;
  }
}

/**
 * Troca da própria foto, com a sessão aberta pelo PIN (a pessoa tocou na câmera ao lado do nome).
 * Ao salvar ou cancelar, a sessão fecha e o tablet volta para a escolha do nome.
 */
const FOTO_OCIOSO_MS = 2 * 60 * 1000;

export function TrocaFoto({ quem }: { quem: Colaborador }) {
  const router = useRouter();
  const [nova, setNova] = useState<string | null>(null);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const entrada = useRef<HTMLInputElement>(null);

  const encerrar = useCallback(async () => {
    await sair();
    router.refresh();
  }, [router]);

  // Ninguém deixa a sessão aberta esquecida no tablet.
  useEffect(() => {
    const t = setTimeout(encerrar, FOTO_OCIOSO_MS);
    return () => clearTimeout(t);
  }, [encerrar, nova]);

  const salvar = async () => {
    if (!nova) return;
    setOcupado(true);
    const r = await trocarMinhaFoto(nova);
    if (!r.ok) {
      setOcupado(false);
      setErro(r.erro);
      return;
    }
    toast.success("Foto salva.");
    await encerrar();
  };

  return (
    <div className="troca-foto">
      <button type="button" className="troca-foto-previa" onClick={() => entrada.current?.click()} aria-label="Tirar ou escolher foto">
        <Avatar nome={quem.nome} matiz={quem.matiz} foto={nova ?? quem.foto} tamanho="xg" />
        <span className="troca-foto-camera">
          <Icone nome="camera" tamanho={22} />
        </span>
      </button>
      <div className="trava-titulo">
        <h1>{quem.foto || nova ? "Sua foto" : "Ponha sua foto"}</h1>
        <p className={erro ? "erro" : undefined} aria-live="polite">
          {erro || (nova ? "Ficou boa? Salve para aparecer no tablet." : "Rosto centralizado, de frente e com boa luz.")}
        </p>
      </div>
      <div className="troca-foto-acoes">
        {nova ? (
          <>
            <button type="button" className="btn btn-mel btn-g" onClick={salvar} disabled={ocupado}>
              {ocupado ? "Salvando…" : "Salvar foto"}
            </button>
            <button type="button" className="btn btn-noite btn-g" onClick={() => entrada.current?.click()} disabled={ocupado}>
              Tirar outra
            </button>
          </>
        ) : (
          <button type="button" className="btn btn-mel btn-g" onClick={() => entrada.current?.click()}>
            <Icone nome="camera" tamanho={20} /> Tirar ou escolher foto
          </button>
        )}
        <button type="button" className="tecla acao" onClick={encerrar} disabled={ocupado}>
          Cancelar
        </button>
      </div>
      <input
        ref={entrada}
        type="file"
        accept="image/*"
        hidden
        onChange={async (e) => {
          const arquivo = e.target.files?.[0];
          e.target.value = "";
          if (!arquivo) return;
          try {
            setNova(await reduzirFoto(arquivo));
            setErro("");
          } catch (err) {
            setErro(err instanceof Error ? err.message : "Não foi possível usar esta foto.");
          }
        }}
      />
    </div>
  );
}
