"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ehAdmin, entrarAdmin, sairAdmin, senhaAdminConfere } from "@/lib/auth";
import { db, q, q1, run, transacao } from "@/lib/db";
import { diaLocal, lerValor } from "@/lib/formato";
import { gravarFoto } from "@/lib/foto";
import { DIAS_ABERTOS } from "@/lib/regras";
import { hashPin, liberarTudoParaTodos } from "@/lib/shared.mjs";

export type Estado = { erro?: string; ok?: string } | null;

async function admin() {
  if (!(await ehAdmin())) redirect("/admin/login");
}

const texto = (f: FormData, k: string, max = 120) => String(f.get(k) ?? "").trim().replace(/\s+/g, " ").slice(0, max);
const inteiro = (f: FormData, k: string) => Number.parseInt(String(f.get(k) ?? ""), 10);
const atualizar = () => revalidatePath("/admin", "layout");
const ids = (f: FormData, k: string) => [...new Set(f.getAll(k).map((v) => Number.parseInt(String(v), 10)).filter(Number.isFinite))];

/** Troca a lista de serviços de um funcionário (ou de funcionários de um serviço) pelo que veio marcado. */
async function ligar(lado: "colaborador_id" | "servico_id", id: number, outros: number[]) {
  const outro = lado === "colaborador_id" ? "servico_id" : "colaborador_id";
  const tabela = lado === "colaborador_id" ? "servicos" : "colaboradores";
  const validos = outros.length
    ? (await q<{ id: number }>(`SELECT id FROM ${tabela} WHERE id IN (${outros.map(() => "?").join(",")})`, outros)).map((r) => Number(r.id))
    : [];
  await transacao(async (tx) => {
    await tx.execute({ sql: `DELETE FROM colaborador_servicos WHERE ${lado} = ?`, args: [id] });
    for (const o of validos) await tx.execute({ sql: `INSERT INTO colaborador_servicos (${lado}, ${outro}) VALUES (?,?)`, args: [id, o] });
  });
  return validos.length;
}

/* ---------- sessão ---------- */

export async function login(_: Estado, f: FormData): Promise<Estado> {
  const senha = String(f.get("senha") ?? "");
  if (!process.env.ADMIN_PASSWORD) return { erro: "Defina ADMIN_PASSWORD nas variáveis de ambiente." };
  if (!senhaAdminConfere(senha)) {
    await new Promise((r) => setTimeout(r, 700)); // freia tentativas em série
    return { erro: "Senha incorreta." };
  }
  await entrarAdmin();
  redirect("/admin/comissoes");
}

export async function logout() {
  await sairAdmin();
  redirect("/admin/login");
}

/* ---------- pagamento de comissões ---------- */

export async function pagar(f: FormData) {
  await admin();
  const colaboradorId = inteiro(f, "colaboradorId");
  const obs = texto(f, "obs", 200);
  await transacao(async (tx) => {
    const partes = await q<{ id: number; valor: number }>(
      `SELECT p.id, p.valor FROM atendimento_partes p JOIN atendimentos a ON a.id = p.atendimento_id
       WHERE p.colaborador_id = ? AND a.status = 'aprovado' AND p.pagamento_id IS NULL`,
      [colaboradorId],
      tx,
    );
    if (!partes.length) return;
    const valor = partes.reduce((a, p) => a + p.valor, 0);
    const r = await tx.execute({ sql: "INSERT INTO pagamentos (colaborador_id, valor, dia, criado_em, obs) VALUES (?,?,?,?,?)", args: [colaboradorId, valor, diaLocal(), new Date().toISOString(), obs] });
    const pagamentoId = Number(r.lastInsertRowid);
    await tx.execute({ sql: `UPDATE atendimento_partes SET pagamento_id = ? WHERE id IN (${partes.map(() => "?").join(",")})`, args: [pagamentoId, ...partes.map((p) => p.id)] });
  });
  atualizar();
}

const DIA = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Registra de uma vez o pagamento das comissões em aberto de todos os funcionários, só dos atendimentos do período.
 * Gera um pagamento por funcionário (cada um pode ser desfeito separado). Lançamentos de fora do período continuam em aberto.
 */
export async function pagarPeriodo(_: Estado, f: FormData): Promise<Estado> {
  await admin();
  const de = String(f.get("de") ?? "");
  const ate = String(f.get("ate") ?? "");
  if (!DIA.test(de) || !DIA.test(ate) || de > ate) return { erro: "Período inválido. Escolha o período de novo." };
  const obs = texto(f, "obs", 200) || `Comissões de ${de.split("-").reverse().join("/")} a ${ate.split("-").reverse().join("/")}`;
  const hoje = diaLocal();
  const agora = new Date().toISOString();

  const r = await transacao(async (tx) => {
    const partes = await q<{ id: number; colaborador_id: number; valor: number }>(
      `SELECT p.id, p.colaborador_id, p.valor FROM atendimento_partes p JOIN atendimentos a ON a.id = p.atendimento_id
       WHERE a.status = 'aprovado' AND p.pagamento_id IS NULL AND a.dia BETWEEN ? AND ?`,
      [de, ate],
      tx,
    );
    const porPessoa = new Map<number, { ids: number[]; valor: number }>();
    for (const p of partes) {
      const g = porPessoa.get(p.colaborador_id) ?? { ids: [], valor: 0 };
      g.ids.push(p.id);
      g.valor += Number(p.valor);
      porPessoa.set(p.colaborador_id, g);
    }
    let total = 0;
    let pessoas = 0;
    for (const [colaboradorId, g] of porPessoa) {
      if (g.valor <= 0) continue; // dias sem comissão: nada a pagar, o lançamento fica como está
      const ins = await tx.execute({ sql: "INSERT INTO pagamentos (colaborador_id, valor, dia, criado_em, obs) VALUES (?,?,?,?,?)", args: [colaboradorId, g.valor, hoje, agora, obs] });
      const pagamentoId = Number(ins.lastInsertRowid);
      await tx.execute({ sql: `UPDATE atendimento_partes SET pagamento_id = ? WHERE id IN (${g.ids.map(() => "?").join(",")})`, args: [pagamentoId, ...g.ids] });
      total += g.valor;
      pessoas += 1;
    }
    return { total, pessoas };
  });
  atualizar();
  if (!r.pessoas) return { erro: "Não há comissão em aberto neste período." };
  const reais = (r.total / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  return { ok: `${reais} para ${r.pessoas} ${r.pessoas === 1 ? "funcionário" : "funcionários"}.` };
}

/** Apaga um lançamento errado antes de pagar a comissão dele. */
export async function excluirLancamento(f: FormData) {
  await admin();
  await run(
    `UPDATE atendimentos SET status = 'cancelado', revisado_em = ?, revisado_por = 'admin'
     WHERE id = ? AND status = 'aprovado'
       AND NOT EXISTS (SELECT 1 FROM atendimento_partes p WHERE p.atendimento_id = atendimentos.id AND p.pagamento_id IS NOT NULL)`,
    [new Date().toISOString(), inteiro(f, "id")],
  );
  atualizar();
}

export async function desfazerPagamento(f: FormData) {
  await admin();
  const id = inteiro(f, "id");
  await transacao(async (tx) => {
    await tx.execute({ sql: "UPDATE atendimento_partes SET pagamento_id = NULL WHERE pagamento_id = ?", args: [id] });
    await tx.execute({ sql: "DELETE FROM pagamentos WHERE id = ?", args: [id] });
  });
  atualizar();
}

/* ---------- funcionários ---------- */

const MATIZES = [70, 150, 20, 250, 110, 320, 200, 45, 290, 175];

export async function salvarColaborador(_: Estado, f: FormData): Promise<Estado> {
  await admin();
  const id = inteiro(f, "id");
  const nome = texto(f, "nome", 60);
  const funcao = texto(f, "funcao", 40);
  const pin = String(f.get("pin") ?? "").trim();
  if (nome.length < 2) return { erro: "Informe o nome." };
  if (pin && !/^\d{4}$/.test(pin)) return { erro: "O PIN precisa ter exatamente 4 números." };
  if (/^(\d)\1{3}$/.test(pin) || pin === "1234") return { erro: "Escolha um PIN menos óbvio que 1234 ou números repetidos." };

  const servicos = ids(f, "servico");
  const aviso = (qtd: number) => (qtd ? "" : " Sem serviços marcados, o tablet não mostra nada para lançar.");

  if (Number.isFinite(id)) {
    await run("UPDATE colaboradores SET nome = ?, funcao = ?, ativo = ? WHERE id = ?", [nome, funcao, f.get("ativo") ? 1 : 0, id]);
    if (pin) await run("UPDATE colaboradores SET pin_hash = ?, tentativas = 0, bloqueado_ate = NULL WHERE id = ?", [hashPin(pin), id]);
    const foto = String(f.get("foto") ?? "");
    if (foto) {
      const erro = await gravarFoto(id, foto === "remover" ? null : foto);
      if (erro) return { erro };
    }
    const qtd = await ligar("colaborador_id", id, servicos);
    atualizar();
    revalidatePath("/");
    return { ok: (pin ? "Salvo, com PIN novo." : "Salvo.") + aviso(qtd) };
  }
  if (!pin) return { erro: "Defina um PIN de 4 números para o funcionário." };
  const n = Number((await q1<{ n: number }>("SELECT COUNT(*) AS n FROM colaboradores"))?.n ?? 0);
  const novo = await run("INSERT INTO colaboradores (nome, funcao, pin_hash, matiz, criado_em) VALUES (?,?,?,?,?)", [nome, funcao, hashPin(pin), MATIZES[n % MATIZES.length], new Date().toISOString()]);
  const foto = String(f.get("foto") ?? "");
  if (foto && foto !== "remover") await gravarFoto(novo.id, foto);
  const qtd = await ligar("colaborador_id", novo.id, servicos);
  atualizar();
  revalidatePath("/");
  return { ok: `${nome} cadastrado.${aviso(qtd)}` };
}

/** Marca todos os serviços para todos os funcionários. Não desmarca nada; restrições se refazem por pessoa. */
export async function liberarTudo() {
  await admin();
  await liberarTudoParaTodos(await db());
  atualizar();
  revalidatePath("/");
}

/* ---------- serviços ---------- */

export async function salvarServico(_: Estado, f: FormData): Promise<Estado> {
  await admin();
  const id = inteiro(f, "id");
  const nome = texto(f, "nome", 80);
  const categoria = texto(f, "categoria", 50) || "Outros";
  const comissao = lerValor(String(f.get("comissao") ?? ""));
  if (nome.length < 2) return { erro: "Informe o nome do serviço." };
  if (!(comissao >= 0)) return { erro: "Informe a comissão em reais." };
  // Dias da semana em que a comissão cai.
  const dias = DIAS_ABERTOS.filter((d) => f.get(`dia${d}`));
  if (comissao > 0 && !dias.length) return { erro: "Marque os dias em que a comissão deste serviço cai." };

  const args = [nome, categoria, comissao, JSON.stringify(dias)];

  let servicoId = id;
  if (Number.isFinite(id)) {
    await run("UPDATE servicos SET nome = ?, categoria = ?, comissao_valor = ?, comissao_dias = ?, ativo = ? WHERE id = ?", [...args, f.get("ativo") ? 1 : 0, id]);
  } else {
    const ordem = Number((await q1<{ m: number | null }>("SELECT MAX(ordem) AS m FROM servicos WHERE categoria = ?", [categoria]))?.m ?? 9000) + 1;
    servicoId = (await run("INSERT INTO servicos (nome, categoria, comissao_valor, comissao_dias, ordem) VALUES (?,?,?,?,?)", [...args, ordem])).id;
  }
  await ligar("servico_id", servicoId, ids(f, "faz"));
  atualizar();
  revalidatePath("/");
  return { ok: "Serviço salvo. Vale para os próximos lançamentos." };
}

