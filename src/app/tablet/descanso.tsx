"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Logo } from "@/components/logo";

const OCIOSO_MS = 10_000;
const SAIDA_MS = 220;

function hora() {
  return new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Recife" }).format(new Date());
}

/**
 * Depois de 10 s sem toque, mostra um vídeo de cabelo loiro ao vento, em tela cheia, com a marca do salão.
 * Um toque volta para onde a pessoa estava. O vídeo fica carregado desde o início, para começar sem espera.
 * Vídeo: "Air moving a girl's hair on the roof of a building" (Mixkit, nº 36468), Mixkit Stock Video Free License:
 * uso comercial livre, sem crédito obrigatório. Editado para emendar o fim no começo sem corte.
 */
export function Descanso() {
  const [estado, setEstado] = useState<"oculto" | "visivel" | "saindo">("oculto");
  const [relogio, setRelogio] = useState("");
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);
  const video = useRef<HTMLVideoElement>(null);
  const visivel = estado !== "oculto";

  const armar = useCallback(() => {
    clearTimeout(espera.current);
    espera.current = setTimeout(() => setEstado("visivel"), OCIOSO_MS);
  }, []);

  // Qualquer toque, tecla ou rolagem reinicia a contagem.
  useEffect(() => {
    if (visivel) return;
    armar();
    const acordar = () => armar();
    const eventos = ["pointerdown", "keydown", "wheel", "touchstart"] as const;
    for (const e of eventos) window.addEventListener(e, acordar, { passive: true });
    return () => {
      clearTimeout(espera.current);
      for (const e of eventos) window.removeEventListener(e, acordar);
    };
  }, [visivel, armar]);

  // Toca só enquanto está na tela; quem prefere menos movimento vê a imagem parada.
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (estado === "visivel" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      v.play().catch(() => {});
    } else if (estado === "oculto") {
      v.pause();
    }
  }, [estado]);

  useEffect(() => {
    if (!visivel) return;
    setRelogio(hora());
    const t = setInterval(() => setRelogio(hora()), 15_000);
    return () => clearInterval(t);
  }, [visivel]);

  const fechar = useCallback(() => {
    setEstado((e) => (e === "visivel" ? "saindo" : e));
    setTimeout(() => setEstado("oculto"), SAIDA_MS);
  }, []);

  useEffect(() => {
    if (!visivel) return;
    const tecla = () => fechar();
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [visivel, fechar]);

  return (
    <div
      className={`descanso${estado === "saindo" ? " saindo" : ""}`}
      hidden={!visivel}
      role="button"
      tabIndex={-1}
      aria-label="Tela de descanso. Toque para voltar."
      onPointerDown={(e) => {
        // O toque que acorda a tela não chega aos botões que estão por baixo.
        e.preventDefault();
        fechar();
      }}
    >
      <video ref={video} className="descanso-video" src="/video/descanso.mp4" poster="/video/descanso.jpg" muted loop playsInline preload="auto" aria-hidden="true" />
      <div className="descanso-sombra" aria-hidden="true" />
      {visivel && (
        <div className="descanso-marca">
          <span className="descanso-hora">{relogio}</span>
          <Logo className="descanso-logo" />
          <span>Toque na tela para lançar um atendimento</span>
        </div>
      )}
    </div>
  );
}
