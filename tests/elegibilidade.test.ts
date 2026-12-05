import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { createClient, type Client } from "@libsql/client";
import { SCHEMA, migrar } from "../src/lib/shared.mjs";
import { buscarElegiveis, contarElegiveis, inicioDoDia, somaDiasIso } from "../src/lib/elegibilidade.ts";
import { textoAviso } from "../src/lib/convites.ts";

const HOJE = "2026-12-05";
const REGRA = { hoje: HOJE, minDias: 30, maxDias: 60, cooldownDias: 30 };
const antes = (n: number) => somaDiasIso(HOJE, -n);

let db: Client;
let tel = 0;

beforeEach(async () => {
  db = createClient({ url: ":memory:" });
  await db.batch(["PRAGMA foreign_keys = ON", ...SCHEMA], "write");
  await migrar(db);
  await db.execute("INSERT INTO colaboradores (id, nome, pin_hash, criado_em) VALUES (1, 'Thayna', 'x', '2026-01-01')");
  await db.execute("INSERT INTO servicos (id, nome, categoria) VALUES (1, 'Escova', 'Cabelo')");
});

async function cliente(nome: string, o: { telefone?: string; optOut?: boolean; importada?: string } = {}) {
  const t = o.telefone ?? `55819${String(10000000 + ++tel)}`;
  const r = await db.execute({
    sql: "INSERT INTO clientes (nome, telefone, opt_out_whatsapp, ultima_visita_importada, criado_em) VALUES (?,?,?,?, '2026-01-01')",
    args: [nome, t, o.optOut ? 1 : 0, o.importada ?? null],
  });
  return Number(r.lastInsertRowid);
}

async function visita(clienteId: number, dia: string, status = "aprovado") {
  const r = await db.execute({
    sql: "INSERT INTO atendimentos (cliente_id, colaborador_id, dia, criado_em, status, total, comissao_total) VALUES (?, 1, ?, ?, ?, 0, 0)",
    args: [clienteId, dia, `${dia}T15:00:00.000Z`, status],
  });
  await db.execute({
    sql: "INSERT INTO atendimento_itens (atendimento_id, servico_id, nome, preco, comissao_pct, comissao) VALUES (?, 1, 'Escova', 0, 0, 0)",
    args: [Number(r.lastInsertRowid)],
  });
}

async function convite(clienteId: number, dia: string) {
  await db.execute({
    sql: "INSERT INTO return_invites (client_id, created_at, sent_by, days_since_last_visit, message_text) VALUES (?,?, 'admin', 0, 'oi')",
    args: [clienteId, `${dia}T14:00:00.000Z`],
  });
}

const nomes = async (regra = REGRA) => (await buscarElegiveis(db, regra)).map((c) => c.nome);

describe("regra de elegibilidade", () => {
  it("limites: 29 fora, 30 dentro, 60 dentro, 61 fora", async () => {
    for (const d of [29, 30, 60, 61]) await visita(await cliente(`d${d}`), antes(d));
    assert.deepEqual(await nomes(), ["d60", "d30"]); // mais dias sem voltar primeiro
  });

  it("devolve dias, último serviço e profissional", async () => {
    await visita(await cliente("Ana"), antes(42));
    const [c] = await buscarElegiveis(db, REGRA);
    assert.equal(c.dias, 42);
    assert.deepEqual(c.servicos, ["Escova"]);
    assert.equal(c.profissional, "Thayna");
  });

  it("sem telefone (ou inválido) não entra", async () => {
    await visita(await cliente("sem", { telefone: "" }), antes(40));
    await visita(await cliente("antigo", { telefone: "81999998888" }), antes(40)); // sem o 55: não migrado
    await visita(await cliente("com"), antes(40));
    assert.deepEqual(await nomes(), ["com"]);
  });

  it("opt-out não entra", async () => {
    await visita(await cliente("saiu", { optOut: true }), antes(40));
    assert.deepEqual(await nomes(), []);
  });

  it("lançamento cancelado não conta como visita", async () => {
    const id = await cliente("Bia");
    await visita(id, antes(40));
    await visita(id, antes(5), "cancelado");
    assert.deepEqual(await nomes(), ["Bia"]);
  });

  it("convite dentro do cooldown bloqueia; depois dele libera (se foi antes da última visita)", async () => {
    const id = await cliente("Cris");
    await convite(id, antes(45)); // convite antigo
    await visita(id, antes(40)); // voltou depois do convite
    const longo = { ...REGRA, cooldownDias: 50 };
    assert.deepEqual(await nomes(longo), [], "convite de 45 dias atrás ainda dentro de 50 dias de cooldown");
    assert.deepEqual(await nomes(REGRA), ["Cris"], "com cooldown de 30 dias, já pode receber de novo");
  });

  it("limite do cooldown: 29 dias bloqueia, 30 dias libera", async () => {
    const a = await cliente("a");
    const b = await cliente("b");
    await convite(a, antes(29));
    await convite(b, antes(30));
    // As visitas vêm depois dos convites, para isolar só o cooldown.
    const regra = { ...REGRA, minDias: 1 };
    await visita(a, antes(28));
    await visita(b, antes(28));
    assert.deepEqual(await nomes(regra), ["b"]);
  });

  it("convite desde a última visita bloqueia, mesmo fora do cooldown", async () => {
    const id = await cliente("Dani");
    await visita(id, antes(60));
    await convite(id, antes(31)); // 31 dias atrás: fora do cooldown, mas depois da última visita
    assert.deepEqual(await nomes(), []);
  });

  it("convite no mesmo dia da visita conta como 'desde a última visita'", async () => {
    const id = await cliente("Eva");
    await visita(id, antes(40));
    await convite(id, antes(40));
    assert.deepEqual(await nomes(), []);
  });

  it("cliente que voltou depois do convite sai da lista e só volta no próximo ciclo", async () => {
    const id = await cliente("Fê");
    await visita(id, "2026-09-01");
    // 10/out: 39 dias sem voltar → convidada.
    const dia1 = { ...REGRA, hoje: "2026-10-10" };
    assert.deepEqual(await nomes(dia1), ["Fê"]);
    await convite(id, "2026-10-10");
    assert.deepEqual(await nomes(dia1), []);
    // Voltou em 15/out.
    await visita(id, "2026-10-15");
    for (const hoje of ["2026-10-20", "2026-11-13"]) assert.deepEqual(await nomes({ ...REGRA, hoje }), [], hoje);
    // 14/nov: 30 dias desde a volta e 35 desde o convite → novo ciclo.
    assert.deepEqual(await nomes({ ...REGRA, hoje: "2026-11-14" }), ["Fê"]);
  });

  it("usa a data importada quando não há lançamento, e o lançamento quando é mais novo", async () => {
    await cliente("Gi", { importada: antes(45) });
    const h = await cliente("Helô", { importada: antes(45) });
    await visita(h, antes(10));
    const [c] = await buscarElegiveis(db, REGRA);
    assert.equal(c.nome, "Gi");
    assert.equal(c.dias, 45);
    assert.deepEqual(c.servicos, [], "serviço da visita importada não é conhecido");
  });

  it("filtra por cliente (usado ao registrar o convite)", async () => {
    const a = await cliente("a");
    const b = await cliente("b");
    await visita(a, antes(40));
    await visita(b, antes(40));
    assert.deepEqual((await buscarElegiveis(db, REGRA, b)).map((c) => c.id), [b]);
  });

  it("inicioDoDia é meia-noite no fuso do salão (UTC-3)", () => {
    assert.equal(inicioDoDia("2026-12-05"), "2026-12-05T03:00:00.000Z");
  });
});

describe("contador do dashboard (mesma regra)", () => {
  it("N > 0 mostra o aviso; N = 0 esconde", async () => {
    const id = await cliente("Iara");
    await visita(id, antes(40));
    let n = await contarElegiveis(db, REGRA);
    assert.equal(n, 1);
    assert.equal(textoAviso(n, REGRA.minDias), "Existe 1 cliente que não retorna há 30 dias.");
    await convite(id, HOJE);
    n = await contarElegiveis(db, REGRA);
    assert.equal(n, 0);
    assert.equal(textoAviso(n, REGRA.minDias), null);
  });

  it("opt-out também zera o contador", async () => {
    const id = await cliente("Jô");
    await visita(id, antes(40));
    await db.execute({ sql: "UPDATE clientes SET opt_out_whatsapp = 1 WHERE id = ?", args: [id] });
    assert.equal(await contarElegiveis(db, REGRA), 0);
  });
});

describe("migração", () => {
  it("normaliza telefones antigos para E.164 e mantém inválidos como estavam", async () => {
    const m = createClient({ url: ":memory:" });
    await m.batch([...SCHEMA], "write");
    await m.execute("INSERT INTO clientes (nome, telefone, criado_em) VALUES ('a', '81999998888', 'x'), ('b', '123', 'x'), ('c', '', 'x')");
    await migrar(m);
    const rs = await m.execute("SELECT telefone, opt_out_whatsapp FROM clientes ORDER BY id");
    assert.deepEqual(rs.rows.map((r) => r[0]), ["5581999998888", "123", ""]);
    assert.ok(rs.rows.every((r) => r[1] === 0));
    await migrar(m); // roda de novo sem erro
  });
});
