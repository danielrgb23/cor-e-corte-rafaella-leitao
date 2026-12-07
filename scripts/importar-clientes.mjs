// Importa a lista de clientes exportada do sistema de agendamento antigo ("clientesEstabelecimento.csv").
// Pega nome, data de nascimento, telefone (E.164), e-mail e a data do último agendamento (vira ultima_visita_importada).
// Uso:
//   npm run clientes:importar -- <arquivo.csv> [--simular]     (Supabase de DATABASE_URL, no .env.local)
// Pode rodar de novo com uma lista mais nova: não duplica clientes (mesmo telefone e nome, ou mesmo nome sem telefone),
// só completa nascimento/e-mail vazios e avança a data da última visita.
import { readFileSync } from "node:fs";
import { abrirBanco, criarTabelas, paraPg } from "../src/lib/shared.mjs";
import { normalizarTelefone } from "../src/lib/telefone.mjs";

const args = process.argv.slice(2);
const arquivo = args.find((a) => !a.startsWith("--"));
const simular = args.includes("--simular");
if (!arquivo) {
  console.error("Informe o arquivo: npm run clientes:importar -- caminho/clientesEstabelecimento.csv [--simular]");
  process.exit(1);
}

/** CSV com ";" e aspas, em Latin-1 (como o sistema antigo exporta). */
function lerCsv(texto) {
  const linhas = [];
  let campo = "", linha = [], aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const ch = texto[i];
    if (aspas) {
      if (ch === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (ch === '"') aspas = false;
      else campo += ch;
    } else if (ch === '"') aspas = true;
    else if (ch === ";") { linha.push(campo); campo = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && texto[i + 1] === "\n") i++;
      linha.push(campo); linhas.push(linha); linha = []; campo = "";
    } else campo += ch;
  }
  if (campo || linha.length) { linha.push(campo); linhas.push(linha); }
  return linhas;
}

const bruto = readFileSync(arquivo);
let texto;
try {
  texto = new TextDecoder("utf-8", { fatal: true }).decode(bruto);
} catch {
  texto = new TextDecoder("windows-1252").decode(bruto);
}
const linhas = lerCsv(texto);
const iCab = linhas.findIndex((l) => l.includes("Nome") && l.includes("Telefone 1"));
if (iCab < 0) {
  console.error("Não achei o cabeçalho (colunas Nome e Telefone 1). É a exportação de clientes do sistema antigo?");
  process.exit(1);
}
const cab = linhas[iCab];
const col = (nome) => {
  const i = cab.indexOf(nome);
  if (i < 0) throw new Error(`Coluna "${nome}" não encontrada no arquivo.`);
  return i;
};
const C = {
  nome: col("Nome"), tel1: col("Telefone 1"), tel2: col("Telefone 2"), email: col("E-mail"),
  nasc: col("Data de Nascimento"), ultimo: col("Último agendamento"),
};

const hoje = new Date();
/** "DD/MM/AAAA" → "AAAA-MM-DD", ou null. */
function data(txt) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(txt || "").trim());
  if (!m) return null;
  const d = new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
  if (d.getUTCDate() !== +m[1] || d.getUTCMonth() !== +m[2] - 1) return null;
  return `${m[3]}-${m[2]}-${m[1]}`;
}
/** Nascimento plausível: entre 1920 e hoje (o sistema antigo tem muitos "1904", "1900"…). */
function nascimento(txt) {
  const d = data(txt);
  if (!d) return null;
  const ano = +d.slice(0, 4);
  return ano >= 1920 && d <= hoje.toISOString().slice(0, 10) ? d : null;
}
const emailValido = (e) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e.toLowerCase() : null);
const maior = (a, b) => (!a ? b : !b ? a : a > b ? a : b);

const conta = { linhas: 0, semNome: 0, semTelefone: 0, nascDescartado: 0, comEmail: 0, repetidosNoArquivo: 0, novos: 0, atualizados: 0 };
/** Clientes do arquivo, juntando repetidos (mesmo nome e telefone). */
const doArquivo = new Map();
for (const l of linhas.slice(iCab + 1)) {
  if (l.length < cab.length - 1) continue;
  conta.linhas++;
  const nome = String(l[C.nome] || "").trim().replace(/\s+/g, " ").slice(0, 80);
  if (nome.length < 2) { conta.semNome++; continue; }
  const telefone = normalizarTelefone(l[C.tel1]) || normalizarTelefone(l[C.tel2]);
  if (!telefone) conta.semTelefone++;
  const nasc = nascimento(l[C.nasc]);
  if (String(l[C.nasc] || "").trim() && !nasc) conta.nascDescartado++;
  const email = emailValido(String(l[C.email] || "").trim());
  if (email) conta.comEmail++;
  // Decisão do salão: vale a data do último agendamento, mesmo se a cliente faltou ou cancelou.
  const ultima = data(l[C.ultimo]);
  const chave = `${telefone}|${nome.toLowerCase()}`;
  const ja = doArquivo.get(chave);
  if (ja) {
    conta.repetidosNoArquivo++;
    ja.ultima = maior(ja.ultima, ultima);
    ja.nasc ||= nasc;
    ja.email ||= email;
  } else doArquivo.set(chave, { nome, telefone, nasc, email, ultima });
}

const db = abrirBanco();
console.log(`Banco: ${db.options.host[0]}${simular ? "  (simulação: nada será gravado)" : ""}`);
await criarTabelas(db);

const existentes = new Map();
for (const r of await db.unsafe("SELECT id, nome, telefone FROM clientes")) {
  existentes.set(`${r.telefone}|${String(r.nome).toLowerCase()}`, Number(r.id));
}

const agora = hoje.toISOString();
const novos = [];
const atualizar = [];
for (const [chave, c] of doArquivo) {
  const id = existentes.get(chave);
  if (id) atualizar.push([id, c.nasc, c.email, c.ultima]);
  else novos.push([c.nome, c.telefone, c.nasc, c.email, c.ultima, agora, agora]);
}
conta.novos = novos.length;
conta.atualizados = atualizar.length;

/** Grava em lotes (várias linhas por comando), para não fazer uma ida ao servidor por cliente. */
const LOTE = 500;
const marcas = (linhas, n) => linhas.map(() => `(${Array(n).fill("?").join(",")})`).join(",");
if (!simular) {
  // Tudo ou nada: se cair no meio, nenhum cliente fica pela metade.
  await db.begin(async (tx) => {
    for (let i = 0; i < atualizar.length; i += LOTE) {
      const l = atualizar.slice(i, i + LOTE);
      await tx.unsafe(
        paraPg(`UPDATE clientes c SET
                  nascimento = coalesce(c.nascimento, v.nasc),
                  email = coalesce(c.email, v.email),
                  ultima_visita_importada = GREATEST(c.ultima_visita_importada, v.ultima)
                FROM (VALUES ${marcas(l, 4)}) AS v(id, nasc, email, ultima)
                WHERE c.id = v.id::int`),
        l.flat(),
      );
    }
    for (let i = 0; i < novos.length; i += LOTE) {
      const l = novos.slice(i, i + LOTE);
      await tx.unsafe(
        paraPg(`INSERT INTO clientes (nome, telefone, nascimento, email, ultima_visita_importada, importado_em, criado_em) VALUES ${marcas(l, 7)}`),
        l.flat(),
      );
      process.stdout.write(`\rGravando… ${Math.min(i + LOTE, novos.length)}/${novos.length} novos`);
    }
  });
  if (novos.length) process.stdout.write("\n");
}
await db.end();

console.log(`
Linhas no arquivo:              ${conta.linhas}
Repetidos no arquivo (juntados): ${conta.repetidosNoArquivo}
Sem nome (ignorados):           ${conta.semNome}
Sem telefone válido:            ${conta.semTelefone}  (importados, mas não recebem convite)
Nascimento impossível (vazio):  ${conta.nascDescartado}
Com e-mail:                     ${conta.comEmail}
${simular ? "Seriam criados" : "Clientes criados"}:               ${conta.novos}
${simular ? "Seriam atualizados" : "Clientes atualizados"}:           ${conta.atualizados}`);
