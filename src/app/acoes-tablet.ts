"use server";

import { revalidatePath } from "next/cache";
import { ErroDeLancamento, buscarAtendimentos, criarLancamento } from "@/lib/atendimentos";
import { colaboradorDaSessao, entrarColaborador, sairColaborador } from "@/lib/auth";
import { q, q1, run } from "@/lib/db";
import { diaLocal, telefoneOculto } from "@/lib/formato";
import { gravarFoto } from "@/lib/foto";
import { conferePin } from "@/lib/shared.mjs";
import type { Atendimento } from "@/lib/tipos";

const MAX_TENTATIVAS = 5;
const BLOQUEIO_MIN = 5;

export type ResultadoEntrada = { ok: true } | { ok: false; erro: string };

export async function entrar(colaboradorId: number, pin: string): Promise<ResultadoEntrada> {
  if (!/^\d{4}$/.test(pin)) return { ok: false, erro: "O PIN tem 4 números." };
  const c = await q1<{ id: number; pin_hash: string; tentativas: number; bloqueado_ate: string | null }>(
    "SELECT id, pin_hash, tentativas, bloqueado_ate FROM colaboradores WHERE id = ? AND ativo = 1",
    [Number(colaboradorId)],
  );
  if (!c) return { ok: false, erro: "Funcionário não encontrado." };

  const agora = Date.now();
  if (c.bloqueado_ate && new Date(c.bloqueado_ate).getTime() > agora) {
    const min = Math.ceil((new Date(c.bloqueado_ate).getTime() - agora) / 60000);
    return { ok: false, erro: `Muitas tentativas. Tente de novo em ${min} min ou peça um novo PIN à administração.` };
  }

  if (!conferePin(pin, c.pin_hash)) {
    const tentativas = c.tentativas + 1;
    if (tentativas >= MAX_TENTATIVAS) {
      await run("UPDATE colaboradores SET tentativas = 0, bloqueado_ate = ? WHERE id = ?", [new Date(agora + BLOQUEIO_MIN * 60000).toISOString(), c.id]);
      return { ok: false, erro: `PIN incorreto. Acesso bloqueado por ${BLOQUEIO_MIN} minutos.` };
    }
    await run("UPDATE colaboradores SET tentativas = ? WHERE id = ?", [tentativas, c.id]);
    const restam = MAX_TENTATIVAS - tentativas;
    return { ok: false, erro: `PIN incorreto. ${restam === 1 ? "Resta 1 tentativa." : `Restam ${restam} tentativas.`}` };
  }

  await run("UPDATE colaboradores SET tentativas = 0, bloqueado_ate = NULL WHERE id = ?", [c.id]);
  await entrarColaborador(c.id);
  return { ok: true };
}

export async function sair(): Promise<void> {
  await sairColaborador();
}

/** O próprio funcionário troca a foto, logo depois de confirmar o PIN. */
export async function trocarMinhaFoto(dataUrl: string): Promise<{ ok: true } | { ok: false; erro: string }> {
  const id = await colaboradorDaSessao();
  if (!id) return { ok: false, erro: "Sua sessão terminou. Digite o PIN de novo." };
  const erro = await gravarFoto(id, String(dataUrl || ""));
  if (erro) return { ok: false, erro };
  revalidatePath("/");
  revalidatePath("/admin", "layout");
  return { ok: true };
}

export type ClienteAchado = { id: number; nome: string; telefone: string };

/** Busca de clientes para o tablet. Só com sessão aberta, e o telefone vai parcialmente oculto. */
export async function buscarClientes(termo: string): Promise<ClienteAchado[]> {
  if (!(await colaboradorDaSessao())) return [];
  const t = String(termo || "").trim().slice(0, 60);
  if (t.length < 2) return [];
  const digitos = t.replace(/\D/g, "");
  // No Postgres, % _ e \ são curingas/escape no LIKE: saem do termo digitado.
  const limpo = t.replace(/[%_\\]/g, "");
  const curinga = `%${limpo}%`;
  const rs = await q<{ id: number; nome: string; telefone: string }>(
    `SELECT id, nome, telefone FROM clientes
     WHERE nome ILIKE ? ${digitos.length >= 4 ? "OR telefone LIKE ?" : ""}
     ORDER BY (nome ILIKE ?) DESC, lower(nome) LIMIT 8`,
    digitos.length >= 4 ? [curinga, `%${digitos}%`, `${limpo}%`] : [curinga, `${limpo}%`],
  );
  return rs.map((r) => ({ id: r.id, nome: r.nome, telefone: telefoneOculto(r.telefone) }));
}

export type DadosLancamento = {
  cliente: { id: number } | { nome: string; telefone: string; nascimento?: string };
  itens: { servicoId: number }[];
  obs?: string;
};

export type ResultadoLancamento = { ok: true; id: number; total: number; minhaComissao: number } | { ok: false; erro: string; sessao?: boolean };

export async function lancar(dados: DadosLancamento): Promise<ResultadoLancamento> {
  const colaboradorId = await colaboradorDaSessao();
  if (!colaboradorId) return { ok: false, erro: "Sua sessão terminou. Digite o PIN de novo.", sessao: true };
  try {
    const r = await criarLancamento({
      colaboradorId,
      cliente: "id" in dados.cliente ? { id: Number(dados.cliente.id) } : { nome: String(dados.cliente.nome), telefone: String(dados.cliente.telefone || ""), nascimento: String(dados.cliente.nascimento || "") },
      itens: (dados.itens || []).map((i) => ({ servicoId: Number(i.servicoId) })),
      obs: dados.obs,
    });
    await entrarColaborador(colaboradorId); // renova a sessão
    revalidatePath("/admin", "layout");
    return { ok: true, ...r };
  } catch (e) {
    if (e instanceof ErroDeLancamento) return { ok: false, erro: e.message };
    console.error(e);
    return { ok: false, erro: "Não foi possível salvar. Tente de novo." };
  }
}

export type MeuResumo = {
  hoje: Atendimento[];
  mes: { comissao: number; aReceber: number; atendimentos: number };
};

/** Lançamentos de hoje e os totais do mês de quem está com a sessão aberta. */
export async function meusLancamentos(): Promise<MeuResumo | null> {
  const id = await colaboradorDaSessao();
  if (!id) return null;
  const dia = diaLocal();
  const inicioMes = `${dia.slice(0, 7)}-01`;
  const hoje = await buscarAtendimentos(
    "a.dia = ? AND a.status = 'aprovado' AND a.id IN (SELECT atendimento_id FROM atendimento_partes WHERE colaborador_id = ?)",
    [dia, id],
  );
  const mes = await q1<{ comissao: number | null; n: number }>(
    `SELECT SUM(p.valor) AS comissao, COUNT(DISTINCT a.id) AS n
     FROM atendimento_partes p JOIN atendimentos a ON a.id = p.atendimento_id
     WHERE p.colaborador_id = ? AND a.status = 'aprovado' AND a.dia >= ?`,
    [id, inicioMes],
  );
  const aReceber = await q1<{ v: number | null }>(
    "SELECT SUM(p.valor) AS v FROM atendimento_partes p JOIN atendimentos a ON a.id = p.atendimento_id WHERE p.colaborador_id = ? AND a.status = 'aprovado' AND p.pagamento_id IS NULL",
    [id],
  );
  return { hoje, mes: { comissao: Number(mes?.comissao ?? 0), aReceber: Number(aReceber?.v ?? 0), atendimentos: Number(mes?.n ?? 0) } };
}

/** Quem lançou pode apagar um lançamento de hoje, para corrigir um erro, enquanto a comissão não foi paga. */
export async function cancelarLancamento(atendimentoId: number): Promise<{ ok: boolean; erro?: string }> {
  const id = await colaboradorDaSessao();
  if (!id) return { ok: false, erro: "Sua sessão terminou. Digite o PIN de novo." };
  const r = await run(
    `UPDATE atendimentos SET status = 'cancelado', revisado_em = ?
     WHERE id = ? AND colaborador_id = ? AND status = 'aprovado' AND dia = ?
       AND NOT EXISTS (SELECT 1 FROM atendimento_partes p WHERE p.atendimento_id = atendimentos.id AND p.pagamento_id IS NOT NULL)`,
    [new Date().toISOString(), Number(atendimentoId), id, diaLocal()],
  );
  if (!r.mudou) return { ok: false, erro: "Só dá para apagar lançamentos de hoje que você mesmo fez e que ainda não foram pagos." };
  revalidatePath("/admin", "layout");
  return { ok: true };
}
