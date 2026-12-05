"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Busca os dados de novo quando a pessoa volta para esta aba (ex.: depois de enviar no WhatsApp)
 * ou chega pelo botão Voltar do navegador, que reaproveita a página guardada.
 */
export function AtualizarAoVoltar() {
  const router = useRouter();
  useEffect(() => {
    const visivel = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const voltou = (e: PageTransitionEvent) => {
      if (e.persisted) router.refresh();
    };
    // Depois do roteador do Next tratar o Voltar/Avançar, que usa a cópia guardada da página.
    const popstate = () => setTimeout(() => router.refresh(), 0);
    document.addEventListener("visibilitychange", visivel);
    window.addEventListener("pageshow", voltou);
    window.addEventListener("popstate", popstate);
    return () => {
      document.removeEventListener("visibilitychange", visivel);
      window.removeEventListener("pageshow", voltou);
      window.removeEventListener("popstate", popstate);
    };
  }, [router]);
  return null;
}
