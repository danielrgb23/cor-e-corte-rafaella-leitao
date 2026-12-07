import "server-only";
import type { Sql, TransactionSql } from "postgres";
import catalogo from "./catalogo.json";
import { abrirBanco, criarTabelas, paraPg, seedCatalogo } from "./shared.mjs";

/** Valor aceito como parâmetro de consulta. */
export type Arg = string | number | null;
/** Onde rodar a consulta: o pool ou uma transação aberta por `transacao`. */
export type Exec = Sql | TransactionSql;

const g = globalThis as unknown as { __cc_db?: Promise<Sql> };

async function abrir(): Promise<Sql> {
  const sql = abrirBanco() as Sql;
  await criarTabelas(sql);
  await seedCatalogo((texto: string, args: Arg[] = []) => q(texto, args, sql), catalogo);
  return sql;
}

/** Pool único por processo. Cria as tabelas e o catálogo inicial na primeira vez. */
export function db(): Promise<Sql> {
  if (!g.__cc_db) {
    g.__cc_db = abrir().catch((e) => {
      g.__cc_db = undefined;
      throw e;
    });
  }
  return g.__cc_db;
}

/** Roda uma consulta escrita com "?" e devolve as linhas. */
export async function q<T = Record<string, unknown>>(sql: string, args: Arg[] = [], em?: Exec): Promise<T[]> {
  const c = em ?? (await db());
  return (await c.unsafe(paraPg(sql), args)) as unknown as T[];
}

export async function q1<T = Record<string, unknown>>(sql: string, args: Arg[] = [], em?: Exec): Promise<T | undefined> {
  return (await q<T>(sql, args, em))[0];
}

/** Escrita. Para receber o id de um INSERT, termine a consulta com "RETURNING id". */
export async function run(sql: string, args: Arg[] = [], em?: Exec): Promise<{ id: number; mudou: number }> {
  const c = em ?? (await db());
  const rs = await c.unsafe(paraPg(sql), args);
  return { id: Number((rs[0] as { id?: number } | undefined)?.id ?? 0), mudou: rs.count ?? 0 };
}

/** Executa várias escritas de forma atômica: se algo falhar, nada fica gravado. */
export async function transacao<T>(fn: (tx: TransactionSql) => Promise<T>): Promise<T> {
  const c = await db();
  return (await c.begin(fn)) as T;
}
