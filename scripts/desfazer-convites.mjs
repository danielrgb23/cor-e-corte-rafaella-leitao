// Desfaz a migração dos convites de retorno (migrarConvites em src/lib/shared.mjs):
// apaga return_invites e configuracoes, volta os telefones para 11 dígitos (sem o 55) e remove as colunas novas de clientes.
// Com --apagar-importados, apaga também os clientes importados da lista antiga que não têm nenhum lançamento.
// ATENÇÃO: o app refaz a migração quando sobe. Rode isto junto com a volta do código para a versão anterior.
// Uso: npm run db:desfazer-convites [-- --apagar-importados]   (banco remoto exige também --sim)
import { createClient } from "@libsql/client";
import { configBanco } from "../src/lib/shared.mjs";

const { url, authToken, local } = configBanco();
if (!local && !process.argv.includes("--sim")) {
  console.error("Banco remoto: para desfazer, repita com --sim.");
  process.exit(1);
}
const db = createClient({ url, authToken });
console.log(`Banco: ${local ? url : url.replace(/\?.*$/, "")}`);

const cols = (await db.execute("PRAGMA table_info(clientes)")).rows.map((r) => String(r[1]));
const passos = ["DROP TABLE IF EXISTS return_invites", "DROP TABLE IF EXISTS configuracoes", "DROP INDEX IF EXISTS idx_atend_cliente"];
if (process.argv.includes("--apagar-importados") && cols.includes("importado_em")) {
  passos.push("DELETE FROM clientes WHERE importado_em IS NOT NULL AND id NOT IN (SELECT cliente_id FROM atendimentos)");
}
passos.push("UPDATE clientes SET telefone = substr(telefone, 3) WHERE length(telefone) = 13 AND telefone LIKE '55%'");
for (const c of ["opt_out_whatsapp", "email", "ultima_visita_importada", "importado_em"]) {
  if (cols.includes(c)) passos.push(`ALTER TABLE clientes DROP COLUMN ${c}`);
}
await db.batch(passos, "write");
console.log(passos.map((p) => `  ${p}`).join("\n"));
console.log("Pronto.");
