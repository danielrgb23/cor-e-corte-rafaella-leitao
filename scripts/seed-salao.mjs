// Configura o banco com os dados reais do salão: catálogo de serviços com a comissão de cada um
// (sexta e sábado), a equipe e todos os serviços liberados para todos. Uso:
//   npm run db:salao     (só roda se ainda não houver funcionários)
//   npm run db:recriar -- --sim   (APAGA tudo, inclusive clientes, lançamentos e pagamentos, e recria)
// O banco é o Supabase de DATABASE_URL (.env.local): o mesmo que o app usa na Vercel.
// PINs: reaproveita os anotados em .env.local; quem não tiver PIN anotado ganha um sorteado.
// Ficam anotados (como comentário) no .env.local (fora do git).
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomInt } from "node:crypto";
import { abrirBanco, criarTabelas, hashPin, liberarTudoParaTodos, paraPg, seedCatalogo } from "../src/lib/shared.mjs";

const EQUIPE = ["Henrique", "Thayna", "Ray", "Edsangela", "Elly", "Nice", "Tarcila", "Suenia", "Micaelly", "Bárbara", "Amanda"];
const MATIZES = [70, 150, 20, 250, 110, 320, 200, 45, 290, 175, 0];

const db = abrirBanco();
const q = (sql, args = []) => db.unsafe(paraPg(sql), args);
console.log(`Banco: ${db.options.host[0]}`);
const catalogo = JSON.parse(readFileSync(new URL("../src/lib/catalogo.json", import.meta.url), "utf8"));

if (process.argv.includes("--limpar")) {
  if (!process.argv.includes("--sim")) {
    console.error("Isto apaga TODOS os dados do banco (clientes, lançamentos, pagamentos). Para confirmar: npm run db:recriar -- --sim");
    process.exit(1);
  }
  const tabelas = ["return_invites", "configuracoes", "colaborador_servicos", "atendimento_partes", "atendimento_itens", "atendimentos", "pagamentos", "despesas", "clientes", "colaboradores", "servicos"];
  await db.unsafe(`DROP TABLE IF EXISTS ${tabelas.join(", ")} CASCADE`);
}
await criarTabelas(db);
const criouCatalogo = await seedCatalogo(q, catalogo);

if (Number((await q("SELECT COUNT(*) AS n FROM colaboradores"))[0].n) > 0) {
  console.log("Já existem funcionários. Nada foi alterado. Para apagar tudo e recomeçar: npm run db:recriar -- --sim");
  await db.end();
  process.exit(0);
}

// Arquivo onde os PINs ficam anotados, e de onde se reaproveitam os já existentes.
const INICIO = "# --- PINs provisórios dos funcionários (npm run db:salao) ---";
const FIM = "# --- fim dos PINs ---";
const arquivoPins = new URL("../.env.local", import.meta.url);
const ler = (u) => (existsSync(u) ? readFileSync(u, "utf8") : "");
const anotados = new Map();
for (const texto of [ler(arquivoPins)]) {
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
const linhas = EQUIPE.map((nome, i) => {
  const pin = anotados.get(nome) ?? sortearPin();
  pins.push({ nome, pin });
  return [nome, "", hashPin(pin), MATIZES[i % MATIZES.length], agora];
});
await q(`INSERT INTO colaboradores (nome, funcao, pin_hash, matiz, criado_em) VALUES ${linhas.map(() => "(?,?,?,?,?)").join(",")}`, linhas.flat());
await liberarTudoParaTodos(q);

console.log(`${criouCatalogo ? `Catálogo criado: ${catalogo.length} serviços, comissão na sexta e no sábado.` : "Catálogo já existia: mantido."}`);
console.log(`${EQUIPE.length} funcionários cadastrados, todos com todos os serviços liberados.\n`);
console.log("PINs provisórios (anotados em .env.local):");
for (const p of pins) console.log(`  ${p.nome.padEnd(12)} ${p.pin}`);

// Anota os PINs no arquivo de ambiente do banco usado, trocando o bloco anterior. O app não lê isto: vale só como lembrete.
const bloco = [INICIO, "# Só lembrete: o app guarda os PINs criptografados no banco. Troque em Admin > Funcionários.", ...pins.map((p) => `# ${p.nome}: ${p.pin}`), FIM].join("\n");
const atual = ler(arquivoPins);
const ini = atual.indexOf(INICIO);
const semBloco = (ini >= 0 ? atual.slice(0, ini) + atual.slice(atual.indexOf(FIM) + FIM.length) : atual).trimEnd();
writeFileSync(arquivoPins, `${semBloco ? `${semBloco}\n\n` : ""}${bloco}\n`);
await db.end();
