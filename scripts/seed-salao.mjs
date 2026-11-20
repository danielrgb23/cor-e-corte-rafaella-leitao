// Configura o banco com os dados reais do salão: catálogo de serviços com a comissão de cada um
// (sexta e sábado), a equipe e todos os serviços liberados para todos. Uso:
//   npm run db:salao     (só roda se ainda não houver funcionários)
//   npm run db:recriar   (APAGA tudo, inclusive lançamentos e pagamentos, e recria)
// Os PINs são sorteados, mostrados no terminal e anotados (como comentário) em .env.local, que não vai para o git.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { randomInt } from "node:crypto";
import { dirname, resolve } from "node:path";
import { createClient } from "@libsql/client";
import { SCHEMA, hashPin, liberarTudoParaTodos, migrar, seedCatalogo } from "../src/lib/shared.mjs";

const EQUIPE = ["Henrique", "Thayna", "Ray", "Edsangela", "Elly", "Nice", "Tarcila", "Suenia", "Micaelly", "Bárbara", "Amanda"];
const MATIZES = [70, 150, 20, 250, 110, 320, 200, 45, 290, 175, 0];

const url = process.env.DATABASE_URL || "file:./data/comissao.db";
if (url.startsWith("file:")) mkdirSync(dirname(resolve(url.slice(5))), { recursive: true });
const db = createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN || undefined });
const catalogo = JSON.parse(readFileSync(new URL("../src/lib/catalogo.json", import.meta.url), "utf8"));

if (process.argv.includes("--limpar")) {
  if (!url.startsWith("file:") && !process.argv.includes("--sim")) {
    console.error("Banco remoto: para apagar tudo, repita com --limpar --sim.");
    process.exit(1);
  }
  for (const t of ["colaborador_servicos", "atendimento_partes", "atendimento_itens", "atendimentos", "pagamentos", "despesas", "clientes", "colaboradores", "servicos"]) {
    await db.execute(`DROP TABLE IF EXISTS ${t}`);
  }
}
await db.batch(["PRAGMA foreign_keys = ON", ...SCHEMA], "write");
await migrar(db);
const criouCatalogo = await seedCatalogo(db, catalogo);

if (Number((await db.execute("SELECT COUNT(*) FROM colaboradores")).rows[0][0]) > 0) {
  console.log("Já existem funcionários. Nada foi alterado. Para apagar tudo e recomeçar: npm run db:recriar");
  process.exit(0);
}

/** PIN de 4 números, sem repetidos (1111), sem sequências (1234, 4321) e sem repetir entre pessoas. */
const usados = new Set();
function sortearPin() {
  for (;;) {
    const pin = String(randomInt(0, 10000)).padStart(4, "0");
    const d = [...pin].map(Number);
    const passo = d[1] - d[0];
    const sequencia = Math.abs(passo) === 1 && d.every((x, i) => i === 0 || x - d[i - 1] === passo);
    if (usados.has(pin) || /^(\d)\1{3}$/.test(pin) || sequencia) continue;
    usados.add(pin);
    return pin;
  }
}

const agora = new Date().toISOString();
const pins = [];
await db.batch(
  EQUIPE.map((nome, i) => {
    const pin = sortearPin();
    pins.push({ nome, pin });
    return { sql: "INSERT INTO colaboradores (nome, funcao, pin_hash, matiz, criado_em) VALUES (?,?,?,?,?)", args: [nome, "", hashPin(pin), MATIZES[i % MATIZES.length], agora] };
  }),
  "write",
);
await liberarTudoParaTodos(db);

console.log(`${criouCatalogo ? `Catálogo criado: ${catalogo.length} serviços, comissão na sexta e no sábado.` : "Catálogo já existia: mantido."}`);
console.log(`${EQUIPE.length} funcionários cadastrados, todos com todos os serviços liberados.\n`);
console.log("PINs provisórios (também anotados em .env.local):");
for (const p of pins) console.log(`  ${p.nome.padEnd(12)} ${p.pin}`);

// Anota os PINs em .env.local, trocando o bloco anterior. O app não lê isto: vale só como lembrete.
const env = new URL("../.env.local", import.meta.url);
const INICIO = "# --- PINs provisórios dos funcionários (npm run db:salao) ---";
const FIM = "# --- fim dos PINs ---";
const bloco = [INICIO, "# Só lembrete: o app guarda os PINs criptografados no banco. Troque em Admin > Funcionários.", ...pins.map((p) => `# ${p.nome}: ${p.pin}`), FIM].join("\n");
const atual = existsSync(env) ? readFileSync(env, "utf8") : "";
const semBloco = atual.replace(new RegExp(`\\n*${INICIO.replace(/[.*+?^${}()|[\]\\-]/g, "\\$&")}[\\s\\S]*?${FIM}\\n?`), "").trimEnd();
writeFileSync(env, `${semBloco ? `${semBloco}\n\n` : ""}${bloco}\n`);
