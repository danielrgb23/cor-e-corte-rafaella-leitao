/** Recife não tem horário de verão: UTC-3 fixo. (Espelha shared.mjs, que não pode ir para o navegador.) */
const FUSO_MS = -3 * 3600 * 1000;

/** Data local (AAAA-MM-DD) de um instante. */
export function diaLocal(d: Date = new Date()): string {
  return new Date(d.getTime() + FUSO_MS).toISOString().slice(0, 10);
}

/** Hora e minuto locais de um instante. */
export function relogioLocal(d: Date = new Date()): { h: number; m: number } {
  const l = new Date(d.getTime() + FUSO_MS);
  return { h: l.getUTCHours(), m: l.getUTCMinutes() };
}

const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const BRL0 = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const NUM = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

/** Centavos → "R$ 1.250,00". */
export const brl = (centavos: number) => BRL.format((centavos || 0) / 100);
/** Centavos → "R$ 1.250" (para eixos e resumos). */
export const brl0 = (centavos: number) => BRL0.format(Math.round((centavos || 0) / 100));
export const pct = (n: number) => `${NUM.format(n)}%`;
export const num = (n: number) => NUM.format(n);

/** "1.250,50" | "1250.5" | "R$ 80" → centavos. NaN quando inválido. */
export function lerValor(texto: string): number {
  let t = String(texto ?? "").replace(/[^\d.,-]/g, "");
  if (!t) return NaN;
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  const n = Number(t);
  return Number.isFinite(n) ? Math.round(n * 100) : NaN;
}

/** Centavos → "1250,50" para preencher campos. */
export const valorCampo = (centavos: number | null | undefined) =>
  centavos == null ? "" : (centavos / 100).toFixed(2).replace(".", ",");

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const MESES_LONGO = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const SEMANA = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

const partes = (dia: string) => dia.split("-").map(Number) as [number, number, number];
const utc = (dia: string) => {
  const [a, m, d] = partes(dia);
  return new Date(Date.UTC(a, m - 1, d));
};

export function somaDias(dia: string, n: number): string {
  const d = utc(dia);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const diffDias = (de: string, ate: string) => Math.round((utc(ate).getTime() - utc(de).getTime()) / 86400000);
export const diaDaSemana = (dia: string) => utc(dia).getUTCDay();

/** "16 nov" */
export function diaCurto(dia: string): string {
  const [, m, d] = partes(dia);
  return `${d} ${MESES[m - 1]}`;
}

const SEMANA_CURTA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

/** "sáb, 14 nov" */
export function diaComSemana(dia: string): string {
  return `${SEMANA_CURTA[diaDaSemana(dia)]}, ${diaCurto(dia)}`;
}

/** "sábado, 14 de novembro" */
export function diaLongo(dia: string): string {
  const [, m, d] = partes(dia);
  return `${SEMANA[diaDaSemana(dia)]}, ${d} de ${MESES_LONGO[m - 1]}`;
}

/** Hora local "14:32" de um ISO em UTC. */
export function hora(iso: string): string {
  return new Date(new Date(iso).getTime() + FUSO_MS).toISOString().slice(11, 16);
}

/** "16 nov, 14:32" */
export const diaHora = (iso: string) => `${diaCurto(diaLocal(new Date(iso)))}, ${hora(iso)}`;

export function mascaraTelefone(tel: string): string {
  const d = String(tel || "").replace(/\D/g, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return tel || "";
}

/** Telefone parcialmente oculto para a tela do tablet. */
export function telefoneOculto(tel: string): string {
  const d = String(tel || "").replace(/\D/g, "");
  return d.length >= 4 ? `final ${d.slice(-4)}` : "";
}

export const inicial = (nome: string) => (nome.trim()[0] || "?").toUpperCase();
export const primeiroNome = (nome: string) => nome.trim().split(/\s+/)[0] || nome;
