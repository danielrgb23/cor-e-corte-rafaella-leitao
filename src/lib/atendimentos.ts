import "server-only";
import type { InValue } from "@libsql/client";
import { q, q1, transacao } from "./db";
import { diaDaSemana, diaLocal, nascimentoIso } from "./formato";
import { comissaoNoDia } from "./regras";
import { normalizarTelefone } from "./telefone.mjs";
import type { Alerta, Atendimento, Colaborador, Forma, ItemLancado, Parte, Servico, Status } from "./tipos";

type LinhaServico = { id: number; nome: string; categoria: string; comissao_valor: number | null; comissao_dias: string | null; ativo: number };

const paraServico = (r: LinhaServico): Servico => ({
  id: r.id,
  nome: r.nome,
  categoria: r.categoria,
  comissaoValor: Number(r.comissao_valor ?? 0),
  comissaoDias: r.comissao_dias ? (JSON.parse(r.comissao_dias) as number[]) : [],
  ativo: !!r.ativo,
});

export async function listarServicos(soAtivos = true): Promise<Servico[]> {
  const rs = await q<LinhaServico>(`SELECT * FROM servicos ${soAtivos ? "WHERE ativo = 1" : ""} ORDER BY ordem, nome`);
  return rs.map(paraServico);
}

/** Serviços ativos liberados pela administração para um funcionário. É o catálogo dele no tablet. */
export async function servicosDoColaborador(colaboradorId: number): Promise<Servico[]> {
  const rs = await q<LinhaServico>(
    `SELECT s.* FROM servicos s JOIN colaborador_servicos cs ON cs.servico_id = s.id
     WHERE cs.colaborador_id = ? AND s.ativo = 1 ORDER BY s.ordem, s.nome`,
    [colaboradorId],
  );
  return rs.map(paraServico);
}

/** Todas as ligações funcionário ↔ serviço, para as telas do admin. */
export async function ligacoesServicos(): Promise<{ colaboradorId: number; servicoId: number }[]> {
  const rs = await q<{ colaborador_id: number; servico_id: number }>("SELECT colaborador_id, servico_id FROM colaborador_servicos");
  return rs.map((r) => ({ colaboradorId: Number(r.colaborador_id), servicoId: Number(r.servico_id) }));
}

export async function listarColaboradores(soAtivos = true): Promise<Colaborador[]> {
  const rs = await q<{ id: number; nome: string; funcao: string; matiz: number; ativo: number; tem_foto: number; foto_versao: number }>(
    `SELECT id, nome, funcao, matiz, ativo, foto IS NOT NULL AS tem_foto, foto_versao
     FROM colaboradores ${soAtivos ? "WHERE ativo = 1" : ""} ORDER BY ativo DESC, nome COLLATE NOCASE`,
  );
  return rs.map((r) => ({
    id: r.id, nome: r.nome, funcao: r.funcao, matiz: r.matiz, ativo: !!r.ativo,
    foto: r.tem_foto ? `/foto/${r.id}?v=${r.foto_versao}` : null,
  }));
}

export type NovoLancamento = {
  colaboradorId: number;
  cliente: { id: number } | { nome: string; telefone: string; nascimento?: string | null };
  itens: { servicoId: number }[];
  obs?: string;
};

export class ErroDeLancamento extends Error {}

/**
 * Registra um atendimento. A comissão de cada serviço é copiada do catálogo (só nos dias marcados)
 * e fica inteira com quem lançou. O app não controla preço: itens e total são gravados com preço 0.
 */
export async function criarLancamento(n: NovoLancamento, agora = new Date()): Promise<{ id: number; total: number; minhaComissao: number }> {
  const diaSemana = diaDaSemana(diaLocal(agora));
  if (!n.itens.length) throw new ErroDeLancamento("Escolha pelo menos um serviço.");
  if (n.itens.length > 20) throw new ErroDeLancamento("Muitos serviços em um só lançamento.");

  const catalogo = new Map((await servicosDoColaborador(n.colaboradorId)).map((s) => [s.id, s]));
  const itens: (ItemLancado & { servicoId: number })[] = n.itens.map((i) => {
    const s = catalogo.get(i.servicoId);
    if (!s) throw new ErroDeLancamento("Um dos serviços não está liberado para você. Atualize a tela.");
    return { servicoId: s.id, nome: s.nome, categoria: s.categoria, opcao: null, preco: 0, comissao: comissaoNoDia(s, diaSemana) };
  });

  const ativos = new Set((await listarColaboradores()).map((c) => c.id));
  if (!ativos.has(n.colaboradorId)) throw new ErroDeLancamento("Colaborador inativo.");

  const total = itens.reduce((a, i) => a + i.preco, 0);
  const comissaoTotal = itens.reduce((a, i) => a + i.comissao, 0);
  const dia = diaLocal(agora);
  const iso = agora.toISOString();

  return transacao(async (tx) => {
    let clienteId: number;
    if ("id" in n.cliente) {
      const c = await q1<{ id: number }>("SELECT id FROM clientes WHERE id = ?", [n.cliente.id], tx);
      if (!c) throw new ErroDeLancamento("Cliente não encontrado.");
      clienteId = c.id;
    } else {
      const nome = n.cliente.nome.trim().replace(/\s+/g, " ").slice(0, 80);
      const telefone = normalizarTelefone(n.cliente.telefone);
      if (nome.length < 2) throw new ErroDeLancamento("Informe o nome do cliente.");
      if (!telefone) throw new ErroDeLancamento("Informe o WhatsApp do cliente com DDD, ex.: (81) 99999-8888.");
      const txtNasc = (n.cliente.nascimento || "").trim();
      const nascimento = txtNasc ? nascimentoIso(txtNasc, agora) : null;
      if (txtNasc && !nascimento) throw new ErroDeLancamento("Data de nascimento inválida. Use DD/MM/AAAA.");
      const igual = await q1<{ id: number }>("SELECT id FROM clientes WHERE telefone = ? AND lower(nome) = lower(?)", [telefone, nome], tx);
      if (igual) {
        clienteId = igual.id;
        if (nascimento) await tx.execute({ sql: "UPDATE clientes SET nascimento = ? WHERE id = ? AND nascimento IS NULL", args: [nascimento, clienteId] });
      } else {
        const r = await tx.execute({ sql: "INSERT INTO clientes (nome, telefone, nascimento, criado_em) VALUES (?,?,?,?)", args: [nome, telefone, nascimento, iso] });
        clienteId = Number(r.lastInsertRowid);
      }
    }

    const r = await tx.execute({
      sql: "INSERT INTO atendimentos (cliente_id, colaborador_id, dia, criado_em, status, alertas, total, comissao_total, obs) VALUES (?,?,?,?,'aprovado','[]',?,?,?)",
      args: [clienteId, n.colaboradorId, dia, iso, total, comissaoTotal, (n.obs || "").trim().slice(0, 300)],
    });
    const id = Number(r.lastInsertRowid);
    for (const i of itens) {
      await tx.execute({
        sql: "INSERT INTO atendimento_itens (atendimento_id, servico_id, nome, categoria, opcao, preco, comissao_pct, comissao) VALUES (?,?,?,?,?,?,?,?)",
        args: [id, i.servicoId, i.nome, i.categoria, i.opcao, i.preco, 0, i.comissao],
      });
    }
    await tx.execute({
      sql: "INSERT INTO atendimento_partes (atendimento_id, colaborador_id, pct, valor) VALUES (?,?,?,?)",
      args: [id, n.colaboradorId, 100, comissaoTotal],
    });
    return { id, total, minhaComissao: comissaoTotal };
  });
}

type LinhaAtendimento = {
  id: number; dia: string; criado_em: string; status: Status; alertas: string; total: number; comissao_total: number; obs: string; motivo_recusa: string | null; forma_pagamento: Forma | null; revisado_por: string | null;
  cliente_id: number; cliente_nome: string; cliente_telefone: string; colab_id: number; colab_nome: string; colab_matiz: number;
};

/** Busca atendimentos completos (itens e partes) a partir de um filtro SQL sobre `a`. */
export async function buscarAtendimentos(onde: string, args: InValue[] = [], ordem = "a.criado_em DESC", limite = 300): Promise<Atendimento[]> {
  const base = await q<LinhaAtendimento>(
    `SELECT a.id, a.dia, a.criado_em, a.status, a.alertas, a.total, a.comissao_total, a.obs, a.motivo_recusa, a.forma_pagamento, a.revisado_por,
            cl.id AS cliente_id, cl.nome AS cliente_nome, cl.telefone AS cliente_telefone,
            co.id AS colab_id, co.nome AS colab_nome, co.matiz AS colab_matiz
     FROM atendimentos a JOIN clientes cl ON cl.id = a.cliente_id JOIN colaboradores co ON co.id = a.colaborador_id
     WHERE ${onde} ORDER BY ${ordem} LIMIT ${limite}`,
    args,
  );
  if (!base.length) return [];
  const ids = base.map((b) => b.id);
  const marcas = ids.map(() => "?").join(",");
  const [itens, partes] = await Promise.all([
    q<{ atendimento_id: number; nome: string; categoria: string; opcao: string | null; preco: number; comissao: number }>(
      `SELECT atendimento_id, nome, categoria, opcao, preco, comissao FROM atendimento_itens WHERE atendimento_id IN (${marcas}) ORDER BY id`,
      ids,
    ),
    q<{ atendimento_id: number; colaborador_id: number; nome: string; matiz: number; pct: number; valor: number; pagamento_id: number | null }>(
      `SELECT p.atendimento_id, p.colaborador_id, c.nome, c.matiz, p.pct, p.valor, p.pagamento_id
       FROM atendimento_partes p JOIN colaboradores c ON c.id = p.colaborador_id WHERE p.atendimento_id IN (${marcas}) ORDER BY p.id`,
      ids,
    ),
  ]);
  const porItem = new Map<number, ItemLancado[]>();
  for (const i of itens) {
    const l = porItem.get(i.atendimento_id) ?? [];
    l.push({ nome: i.nome, categoria: i.categoria, opcao: i.opcao, preco: i.preco, comissao: i.comissao });
    porItem.set(i.atendimento_id, l);
  }
  const porParte = new Map<number, Parte[]>();
  for (const p of partes) {
    const l = porParte.get(p.atendimento_id) ?? [];
    l.push({ colaboradorId: p.colaborador_id, nome: p.nome, matiz: p.matiz, pct: p.pct, valor: p.valor, pago: p.pagamento_id != null });
    porParte.set(p.atendimento_id, l);
  }
  return base.map((b) => ({
    id: b.id,
    dia: b.dia,
    criadoEm: b.criado_em,
    status: b.status,
    alertas: JSON.parse(b.alertas || "[]") as Alerta[],
    total: b.total,
    comissaoTotal: b.comissao_total,
    obs: b.obs,
    motivoRecusa: b.motivo_recusa,
    formaPagamento: b.forma_pagamento,
    revisadoPor: b.revisado_por,
    cliente: { id: b.cliente_id, nome: b.cliente_nome, telefone: b.cliente_telefone },
    lancadoPor: { id: b.colab_id, nome: b.colab_nome, matiz: b.colab_matiz },
    itens: porItem.get(b.id) ?? [],
    partes: porParte.get(b.id) ?? [],
  }));
}
