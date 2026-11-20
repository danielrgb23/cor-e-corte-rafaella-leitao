import "server-only";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createClient, type Client, type InValue, type Transaction } from "@libsql/client";
import catalogo from "./catalogo.json";
import { SCHEMA, migrar, seedCatalogo } from "./shared.mjs";

const g = globalThis as unknown as { __cc_db?: Promise<Client> };

async function abrir(): Promise<Client> {
  const url = process.env.DATABASE_URL || "file:./data/comissao.db";
  if (url.startsWith("file:")) mkdirSync(dirname(resolve(url.slice(5))), { recursive: true });
  const client = createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN || undefined });
  await client.batch(["PRAGMA foreign_keys = ON", ...SCHEMA], "write");
  await migrar(client);
  await seedCatalogo(client, catalogo);
  return client;
}

/** Conexão única por processo. Cria as tabelas e o catálogo inicial na primeira vez. */
export function db(): Promise<Client> {
  if (!g.__cc_db) {
    g.__cc_db = abrir().catch((e) => {
      g.__cc_db = undefined;
      throw e;
    });
  }
  return g.__cc_db;
}

type Exec = Pick<Client | Transaction, "execute">;

function linhas<T>(rs: { columns: string[]; rows: ArrayLike<unknown>[] }): T[] {
  return rs.rows.map((r) => Object.fromEntries(rs.columns.map((c, i) => [c, r[i]])) as T);
}

export async function q<T = Record<string, unknown>>(sql: string, args: InValue[] = [], em?: Exec): Promise<T[]> {
  const c = em ?? (await db());
  return linhas<T>((await c.execute({ sql, args })) as never);
}

export async function q1<T = Record<string, unknown>>(sql: string, args: InValue[] = [], em?: Exec): Promise<T | undefined> {
  return (await q<T>(sql, args, em))[0];
}

export async function run(sql: string, args: InValue[] = [], em?: Exec): Promise<{ id: number; mudou: number }> {
  const c = em ?? (await db());
  const rs = await c.execute({ sql, args });
  return { id: Number(rs.lastInsertRowid ?? 0), mudou: rs.rowsAffected };
}

/** Executa várias escritas de forma atômica. */
export async function transacao<T>(fn: (tx: Transaction) => Promise<T>): Promise<T> {
  const c = await db();
  const tx = await c.transaction("write");
  try {
    const r = await fn(tx);
    await tx.commit();
    return r;
  } catch (e) {
    await tx.rollback();
    throw e;
  }
}
