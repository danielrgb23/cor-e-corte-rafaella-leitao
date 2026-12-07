"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ehAdmin } from "@/lib/auth";
import { montarMensagem, validarConfig, type ConfigConvites } from "@/lib/convites";
import { elegiveisHoje, gravarConfigConvites } from "@/lib/convites-db";
import { run } from "@/lib/db";

type Resultado = { ok: true; id: number } | { ok: false; erro: string };
type Estado = { erro?: string; ok?: string } | null;

/** O painel tem uma senha só, sem usuários: todo convite sai como "admin". */
const QUEM = "admin";
/** Prazo para desfazer um convite (a tela oferece alguns segundos; o servidor aceita até 5 min). */
const DESFAZER_MS = 5 * 60 * 1000;

async function admin() {
  if (!(await ehAdmin())) redirect("/admin/login");
}

const atualizar = () => revalidatePath("/admin", "layout");

/** Registra o convite de um cliente (o link do WhatsApp já foi aberto na tela). Só se ele ainda estiver elegível. */
export async function registrarConvite(clienteId: number): Promise<Resultado> {
  await admin();
  const { cfg, lista } = await elegiveisHoje(undefined, Number(clienteId));
  const c = lista[0];
  if (!c) return { ok: false, erro: "Este cliente já não está na lista de convites." };
  const texto = montarMensagem(cfg.template, { nome: c.nome, dias: c.dias, servicos: c.servicos });
  const r = await run(
    "INSERT INTO return_invites (client_id, created_at, sent_by, days_since_last_visit, message_text) VALUES (?,?,?,?,?) RETURNING id",
    [c.id, new Date().toISOString(), QUEM, c.dias, texto],
  );
  atualizar();
  return { ok: true, id: r.id };
}

/**
 * Ignora o convite de um cliente: sai da lista e do aviso como se tivesse sido convidado, sem mandar nada.
 * Volta no próximo ciclo (depois de uma nova visita e do prazo mínimo), pela mesma regra dos convites enviados.
 */
export async function ignorarConvite(clienteId: number): Promise<Resultado> {
  await admin();
  const { lista } = await elegiveisHoje(undefined, Number(clienteId));
  const c = lista[0];
  if (!c) return { ok: false, erro: "Este cliente já não está na lista de convites." };
  const r = await run(
    "INSERT INTO return_invites (client_id, created_at, sent_by, days_since_last_visit, message_text, ignorado) VALUES (?,?,?,?,'',1) RETURNING id",
    [c.id, new Date().toISOString(), QUEM, c.dias],
  );
  atualizar();
  return { ok: true, id: r.id };
}

/** Apaga um convite registrado (ou ignorado) há pouco (clicou no cliente errado). O cliente volta para a lista. */
export async function desfazerConvite(conviteId: number): Promise<{ ok: boolean; erro?: string }> {
  await admin();
  const limite = new Date(Date.now() - DESFAZER_MS).toISOString();
  const r = await run("DELETE FROM return_invites WHERE id = ? AND created_at >= ?", [Number(conviteId), limite]);
  if (!r.mudou) return { ok: false, erro: "Não deu para desfazer: o convite é antigo demais ou já foi apagado." };
  atualizar();
  return { ok: true };
}

/** Cliente pediu para não receber mensagens (ou respondeu SAIR). */
export async function marcarOptOut(clienteId: number): Promise<{ ok: boolean }> {
  await admin();
  await run("UPDATE clientes SET opt_out_whatsapp = 1 WHERE id = ?", [Number(clienteId)]);
  atualizar();
  return { ok: true };
}

/** Desfaz o "pediu para não receber" marcado por engano. */
export async function desmarcarOptOut(clienteId: number): Promise<{ ok: boolean }> {
  await admin();
  await run("UPDATE clientes SET opt_out_whatsapp = 0 WHERE id = ?", [Number(clienteId)]);
  atualizar();
  return { ok: true };
}

export async function salvarConfigConvites(_: Estado, f: FormData): Promise<Estado> {
  await admin();
  const inteiro = (k: string) => Number(String(f.get(k) ?? "").trim());
  const cfg: ConfigConvites = {
    minDias: inteiro("minDias"),
    maxDias: inteiro("maxDias"),
    cooldownDias: inteiro("cooldownDias"),
    template: String(f.get("template") ?? "").replace(/\r\n/g, "\n").trim(),
  };
  const erro = validarConfig(cfg);
  if (erro) return { erro };
  await gravarConfigConvites(cfg);
  atualizar();
  return { ok: "Configurações salvas." };
}
