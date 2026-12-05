import type { CSSProperties, ReactNode } from "react";
import { inicial } from "@/lib/formato";
import type { Alerta, Status } from "@/lib/tipos";

const tinta = (matiz: number) => ({ "--h": matiz }) as CSSProperties;

export function Avatar({ nome, matiz, tamanho, foto }: { nome: string; matiz: number; tamanho?: "m" | "g" | "xg"; foto?: string | null }) {
  return (
    <span className={`avatar${tamanho ? ` avatar-${tamanho}` : ""}${foto ? " com-foto" : ""}`} style={tinta(matiz)} aria-hidden="true">
      {foto ? <img src={foto} alt="" draggable={false} /> : inicial(nome)}
    </span>
  );
}

export function Pessoa({ nome, matiz, foto }: { nome: string; matiz: number; foto?: string | null }) {
  return (
    <span className="pessoa-linha">
      <Avatar nome={nome} matiz={matiz} foto={foto} />
      <span>{nome}</span>
    </span>
  );
}

const ROTULO: Record<Status, string> = { pendente: "Em conferência", aprovado: "Aprovado", recusado: "Recusado", cancelado: "Cancelado" };

export function StatusPill({ status }: { status: Status }) {
  return <span className={`pill pill-${status}`}>{ROTULO[status]}</span>;
}

export function ListaAlertas({ alertas }: { alertas: Alerta[] }) {
  if (!alertas.length) return null;
  return (
    <ul className="alertas">
      {alertas.map((a) => (
        <li key={a.codigo}>
          <Icone nome="alerta" />
          <span>{a.texto}</span>
        </li>
      ))}
    </ul>
  );
}

const TRACOS: Record<string, ReactNode> = {
  busca: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  mais: <path d="M12 5v14M5 12h14" />,
  menos: <path d="M5 12h14" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  certo: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  alerta: <><path d="M12 4 2.8 19.5h18.4L12 4Z" /><path d="M12 10v4.5M12 17.2v.3" /></>,
  apagar: <><path d="M9 6 3.5 12 9 18h11.5V6H9Z" /><path d="m12 9.5 5 5M17 9.5l-5 5" /></>,
  sair: <><path d="M14 4h5v16h-5" /><path d="M4 12h11M11 8l4 4-4 4" /></>,
  visao: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
  conferir: <><rect x="4" y="4" width="16" height="16" rx="3" /><path d="m8.5 12.3 2.5 2.5 4.5-5" /></>,
  comissao: <><circle cx="8" cy="8" r="2.5" /><circle cx="16" cy="16" r="2.5" /><path d="M18 6 6 18" /></>,
  gente: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.500s5.900 1.900 6.500 5.500M16 4.800a3.500 3.500 0 0 1 0 6.400M18.500 14.800c1.700.800 2.700 2.500 3 5.200" /></>,
  tesoura: <><circle cx="6" cy="7" r="2.500" /><circle cx="6" cy="17" r="2.500" /><path d="M8.200 8.300 20 18M8.200 15.700 20 6" /></>,
  cliente: <><circle cx="12" cy="8" r="3.500" /><path d="M5 20c.700-3.700 3.400-5.500 7-5.500s6.300 1.800 7 5.500" /></>,
  despesa: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" /><path d="M9 8h6M9 12h6" /></>,
  tablet: <><rect x="5" y="3" width="14" height="18" rx="2.500" /><path d="M11 17.500h2" /></>,
  conversa: <><path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.1A8 8 0 1 1 20 12Z" /><path d="M9 10.5h6M9 13.5h4" /></>,
  seta: <path d="M9 6l6 6-6 6" />,
  voltar: <path d="M15 6l-6 6 6 6" />,
  baixar: <><path d="M12 4v11M7.5 10.5 12 15l4.5-4.5" /><path d="M5 19h14" /></>,
  camera: <><path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.300l1.500-2.200h5.400L16.200 7h2.300A1.500 1.500 0 0 1 20 8.500V17.500A1.500 1.500 0 0 1 18.500 19h-13A1.500 1.500 0 0 1 4 17.500V8.500Z" /><circle cx="12" cy="12.800" r="3.300" /></>,
};

export function Icone({ nome, tamanho = 16 }: { nome: keyof typeof TRACOS | string; tamanho?: number }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {TRACOS[nome]}
    </svg>
  );
}
