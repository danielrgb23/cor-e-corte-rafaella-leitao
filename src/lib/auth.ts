import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

const ADMIN = "cc_admin";
const COLAB = "cc_colab";
const ADMIN_DURA = 60 * 60 * 24 * 7; // 7 dias
const COLAB_DURA = 60 * 20; // 20 minutos

function segredo(): string {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 16) return s;
  if (process.env.NODE_ENV === "production") throw new Error("Defina SESSION_SECRET (openssl rand -hex 32).");
  return "segredo-apenas-para-desenvolvimento";
}

function assinar(dados: object): string {
  const corpo = Buffer.from(JSON.stringify(dados)).toString("base64url");
  const mac = createHmac("sha256", segredo()).update(corpo).digest("base64url");
  return `${corpo}.${mac}`;
}

function ler<T extends { exp: number }>(token: string | undefined): T | null {
  if (!token) return null;
  const [corpo, mac] = token.split(".");
  if (!corpo || !mac) return null;
  const esperado = createHmac("sha256", segredo()).update(corpo).digest();
  const recebido = Buffer.from(mac, "base64url");
  if (esperado.length !== recebido.length || !timingSafeEqual(esperado, recebido)) return null;
  try {
    const dados = JSON.parse(Buffer.from(corpo, "base64url").toString()) as T;
    return dados.exp > Date.now() ? dados : null;
  } catch {
    return null;
  }
}

const opcoes = (maxAge: number) => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge,
});

export function senhaAdminConfere(tentativa: string): boolean {
  return senhaConfere(tentativa, process.env.ADMIN_PASSWORD);
}

function senhaConfere(tentativa: string, certa: string | undefined): boolean {
  if (!certa) return false;
  const a = createHash("sha256").update(tentativa).digest();
  const b = createHash("sha256").update(certa).digest();
  return timingSafeEqual(a, b);
}

export async function entrarAdmin() {
  (await cookies()).set(ADMIN, assinar({ admin: true, exp: Date.now() + ADMIN_DURA * 1000 }), opcoes(ADMIN_DURA));
}

export async function sairAdmin() {
  (await cookies()).delete(ADMIN);
}

export async function ehAdmin(): Promise<boolean> {
  return !!ler<{ admin: boolean; exp: number }>((await cookies()).get(ADMIN)?.value)?.admin;
}

/** Use no topo de toda página e ação do painel. */
export async function exigirAdmin() {
  if (!(await ehAdmin())) redirect("/admin/login");
}

export async function entrarColaborador(id: number) {
  (await cookies()).set(COLAB, assinar({ id, exp: Date.now() + COLAB_DURA * 1000 }), opcoes(COLAB_DURA));
}

export async function sairColaborador() {
  (await cookies()).delete(COLAB);
}

/** Id do colaborador com sessão aberta no tablet, ou null. */
export async function colaboradorDaSessao(): Promise<number | null> {
  return ler<{ id: number; exp: number }>((await cookies()).get(COLAB)?.value)?.id ?? null;
}
