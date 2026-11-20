// Configura o banco com os dados reais do salão: catálogo de serviços com a comissão de cada um
// (sexta e sábado), a equipe e todos os serviços liberados para todos. Uso:
//   npm run db:salao     (só roda se ainda não houver funcionários)
//   npm run db:recriar   (APAGA tudo, inclusive lançamentos e pagamentos, e recria)
//   npm run db:salao:producao   (mesma coisa no banco de produção, lendo a URL e o token de .env.producao)
// PINs: reaproveita os anotados em .env.local (os mesmos em todo lugar); quem não tiver PIN anotado ganha um sorteado.
// Ficam anotados (como comentário) no arquivo de ambiente do banco usado: .env.local ou .env.producao (fora do git).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { randomInt } from "node:crypto";
import { dirname, resolve } from "node:path";
import { createClient } from "@libsql/client";
import { SCHEMA, configBanco, hashPin, liberarTudoParaTodos, migrar, seedCatalogo } from "../src/lib/shared.mjs";

const EQUIPE = ["Henrique", "Thayna", "Ray", "Edsangela", "Elly", "Nice", "Tarcila", "Suenia", "Micaelly", "Bárbara", "Amanda"];
const MATIZES = [70, 150, 20, 250, 110, 320, 200, 45, 290, 175, 0];

const { url, authToken, local } = configBanco();
if (local) mkdirSync(dirname(resolve(url.slice(5))), { recursive: true });
const db = createClient({ url, authToken });
console.log(`Banco: ${local ? url : url.replace(/\?.*$/, "")}`);
const catalogo = JSON.parse(readFileSync(new URL("../src/lib/catalogo.json", import.meta.url), "utf8"));

if (process.argv.includes("--limpar")) {
  if (!local && !process.argv.includes("--sim")) {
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

// Arquivo onde os PINs ficam anotados, e de onde se reaproveitam os já existentes.
const INICIO = "# --- PINs provisórios dos funcionários (npm run db:salao) ---";
const FIM = "# --- fim dos PINs ---";
const arquivoPins = new URL(local ? "../.env.local" : "../.env.producao", import.meta.url);
const ler = (u) => (existsSync(u) ? readFileSync(u, "utf8") : "");
const anotados = new Map();
for (const texto of [ler(new URL("../.env.local", import.meta.url)), ler(arquivoPins)]) {
  const bloco = texto.slice(texto.indexOf(INICIO), texto.indexOf(FIM));
  if (texto.includes(INICIO)) for (const m of bloco.matchAll(/^# (.+): (\d{4})$/gm)) anotados.set(m[1], m[2]);
}

/** PIN de 4 números, sem repetidos (1111), sem sequências (1234, 4321) e sem repetir entre pessoas. */
const usados = new Set([...anotados.values()]);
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
    const pin = anotados.get(nome) ?? sortearPin();
    pins.push({ nome, pin });
    return { sql: "INSERT INTO colaboradores (nome, funcao, pin_hash, matiz, criado_em) VALUES (?,?,?,?,?)", args: [nome, "", hashPin(pin), MATIZES[i % MATIZES.length], agora] };
  }),
  "write",
);
await liberarTudoParaTodos(db);

console.log(`${criouCatalogo ? `Catálogo criado: ${catalogo.length} serviços, comissão na sexta e no sábado.` : "Catálogo já existia: mantido."}`);
console.log(`${EQUIPE.length} funcionários cadastrados, todos com todos os serviços liberados.\n`);
console.log(`PINs provisórios (anotados em ${local ? ".env.local" : ".env.producao"}):`);
for (const p of pins) console.log(`  ${p.nome.padEnd(12)} ${p.pin}`);

// Anota os PINs no arquivo de ambiente do banco usado, trocando o bloco anterior. O app não lê isto: vale só como lembrete.
const bloco = [INICIO, "# Só lembrete: o app guarda os PINs criptografados no banco. Troque em Admin > Funcionários.", ...pins.map((p) => `# ${p.nome}: ${p.pin}`), FIM].join("\n");
const atual = ler(arquivoPins);
const ini = atual.indexOf(INICIO);
const semBloco = (ini >= 0 ? atual.slice(0, ini) + atual.slice(atual.indexOf(FIM) + FIM.length) : atual).trimEnd();
writeFileSync(arquivoPins, `${semBloco ? `${semBloco}\n\n` : ""}${bloco}\n`);
