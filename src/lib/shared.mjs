// Compartilhado entre o app (Next) e os scripts de linha de comando.
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { normalizarTelefone } from "./telefone.mjs";

/**
 * Onde fica o banco. Local: arquivo SQLite. Produção: Turso, por DATABASE_URL/DATABASE_AUTH_TOKEN
 * ou pelos nomes que a integração Turso da Vercel cria (TURSO_DATABASE_URL/TURSO_AUTH_TOKEN).
 * Na Vercel o disco é só leitura: sem banco remoto configurado, para com uma mensagem clara.
 */
export function configBanco(env = process.env) {
  const pares = [[env.DATABASE_URL, env.DATABASE_AUTH_TOKEN], [env.TURSO_DATABASE_URL, env.TURSO_AUTH_TOKEN]];
  // Na Vercel, um banco remoto ganha de um arquivo (ex.: DATABASE_URL=file:… copiado junto com o TURSO_*).
  // No computador vale a ordem: DATABASE_URL primeiro, então o .env.local pode guardar o TURSO_* sem sair do SQLite local.
  const [url = "", token] = (env.VERCEL ? pares.find(([u]) => u && !u.startsWith("file:")) : pares.find(([u]) => u)) ?? [];
  const authToken = token || undefined;
  if (env.VERCEL && (!url || url.startsWith("file:"))) {
    throw new Error(
      "Banco não configurado na Vercel. Crie um banco Turso (Vercel > Storage > Turso) ou defina DATABASE_URL e DATABASE_AUTH_TOKEN nas variáveis de ambiente, e faça um novo deploy.",
    );
  }
  const final = url || "file:./data/comissao.db";
  return { url: final, authToken, local: final.startsWith("file:") };
}

export const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS colaboradores (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    funcao TEXT NOT NULL DEFAULT '',
    pin_hash TEXT NOT NULL,
    matiz INTEGER NOT NULL DEFAULT 60,
    ativo INTEGER NOT NULL DEFAULT 1,
    tentativas INTEGER NOT NULL DEFAULT 0,
    bloqueado_ate TEXT,
    criado_em TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS servicos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    categoria TEXT NOT NULL,
    comissao_pct REAL NOT NULL DEFAULT 0,
    comissao_valor INTEGER,
    comissao_dias TEXT,
    preco INTEGER,
    opcoes_tipo TEXT,
    opcoes TEXT,
    ativo INTEGER NOT NULL DEFAULT 1,
    ordem INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS clientes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    telefone TEXT NOT NULL DEFAULT '',
    nascimento TEXT,
    criado_em TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS atendimentos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cliente_id INTEGER NOT NULL REFERENCES clientes(id),
    colaborador_id INTEGER NOT NULL REFERENCES colaboradores(id),
    dia TEXT NOT NULL,
    criado_em TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pendente',
    alertas TEXT NOT NULL DEFAULT '[]',
    total INTEGER NOT NULL,
    comissao_total INTEGER NOT NULL,
    obs TEXT NOT NULL DEFAULT '',
    revisado_em TEXT,
    motivo_recusa TEXT,
    forma_pagamento TEXT,
    revisado_por TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS atendimento_itens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    atendimento_id INTEGER NOT NULL REFERENCES atendimentos(id) ON DELETE CASCADE,
    servico_id INTEGER REFERENCES servicos(id),
    nome TEXT NOT NULL,
    categoria TEXT NOT NULL DEFAULT '',
    opcao TEXT,
    preco INTEGER NOT NULL,
    comissao_pct REAL NOT NULL,
    comissao INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS atendimento_partes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    atendimento_id INTEGER NOT NULL REFERENCES atendimentos(id) ON DELETE CASCADE,
    colaborador_id INTEGER NOT NULL REFERENCES colaboradores(id),
    pct REAL NOT NULL,
    valor INTEGER NOT NULL,
    pagamento_id INTEGER REFERENCES pagamentos(id)
  )`,
  `CREATE TABLE IF NOT EXISTS pagamentos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    colaborador_id INTEGER NOT NULL REFERENCES colaboradores(id),
    valor INTEGER NOT NULL,
    dia TEXT NOT NULL,
    criado_em TEXT NOT NULL,
    obs TEXT NOT NULL DEFAULT ''
  )`,
  `CREATE TABLE IF NOT EXISTS despesas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    descricao TEXT NOT NULL,
    categoria TEXT NOT NULL DEFAULT 'Outras',
    valor INTEGER NOT NULL,
    dia TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_atend_dia ON atendimentos(dia, status)`,
  `CREATE INDEX IF NOT EXISTS idx_atend_colab ON atendimentos(colaborador_id, dia)`,
  `CREATE INDEX IF NOT EXISTS idx_itens_atend ON atendimento_itens(atendimento_id)`,
  `CREATE INDEX IF NOT EXISTS idx_partes_atend ON atendimento_partes(atendimento_id)`,
  `CREATE INDEX IF NOT EXISTS idx_partes_colab ON atendimento_partes(colaborador_id, pagamento_id)`,
  `CREATE INDEX IF NOT EXISTS idx_despesas_dia ON despesas(dia)`,
];

/** Colunas acrescentadas depois da primeira versão: aplica em bancos que já existem. */
export async function migrar(client) {
  const cols = (await client.execute("PRAGMA table_info(atendimentos)")).rows.map((r) => String(r[1]));
  if (!cols.includes("forma_pagamento")) await client.execute("ALTER TABLE atendimentos ADD COLUMN forma_pagamento TEXT");
  if (!cols.includes("revisado_por")) await client.execute("ALTER TABLE atendimentos ADD COLUMN revisado_por TEXT");

  // Comissão passou de percentual para valor fixo em reais, com valores diferentes por dia da semana.
  const scols = (await client.execute("PRAGMA table_info(servicos)")).rows.map((r) => String(r[1]));
  if (!scols.includes("comissao_valor")) await client.execute("ALTER TABLE servicos ADD COLUMN comissao_valor INTEGER");
  if (!scols.includes("comissao_dias")) await client.execute("ALTER TABLE servicos ADD COLUMN comissao_dias TEXT");
  const semValor = (await client.execute("SELECT id, comissao_pct, preco, opcoes FROM servicos WHERE comissao_valor IS NULL")).rows;
  for (const r of semValor) {
    const precos = r[3] ? JSON.parse(String(r[3])).map((o) => o.preco) : [Number(r[2] ?? 0)];
    const base = Math.min(...precos);
    // Ponto de partida provisório: o percentual antigo sobre o menor preço, arredondado para reais inteiros.
    const valor = Math.round((base * Number(r[1] ?? 0)) / 100 / 100) * 100;
    await client.execute({ sql: "UPDATE servicos SET comissao_valor = ? WHERE id = ?", args: [valor, r[0]] });
  }

  // comissao_dias passou a ser a lista de dias em que a comissão cai (ex.: [4, 6] = quinta e sábado).
  // Formato antigo: vazio (valia todo dia) ou um mapa dia → valor (usa as chaves).
  const dias = (await client.execute("SELECT id, comissao_dias FROM servicos")).rows;
  for (const r of dias) {
    const atual = r[1] == null ? null : JSON.parse(String(r[1]));
    if (Array.isArray(atual)) continue;
    const novo = atual ? Object.keys(atual).map(Number) : [2, 3, 4, 5, 6, 0];
    await client.execute({ sql: "UPDATE servicos SET comissao_dias = ? WHERE id = ?", args: [JSON.stringify(novo), r[0]] });
  }

  // Serviços que cada funcionário faz. Na primeira vez, todos continuam com o catálogo inteiro,
  // para nada sumir do tablet até a administração ajustar.
  const existe = (await client.execute("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'colaborador_servicos'")).rows.length > 0;
  if (!existe) {
    await client.execute(`CREATE TABLE colaborador_servicos (
      colaborador_id INTEGER NOT NULL REFERENCES colaboradores(id) ON DELETE CASCADE,
      servico_id INTEGER NOT NULL REFERENCES servicos(id) ON DELETE CASCADE,
      PRIMARY KEY (colaborador_id, servico_id)
    )`);
    await client.execute("INSERT INTO colaborador_servicos (colaborador_id, servico_id) SELECT c.id, s.id FROM colaboradores c CROSS JOIN servicos s");
  }

  // Foto do funcionário (opcional), guardada no banco para funcionar também na Vercel (sem disco).
  // foto = imagem em base64, foto_tipo = image/webp | image/jpeg, foto_versao muda a cada troca (quebra o cache).
  const ccols = (await client.execute("PRAGMA table_info(colaboradores)")).rows.map((r) => String(r[1]));
  if (!ccols.includes("foto")) await client.execute("ALTER TABLE colaboradores ADD COLUMN foto TEXT");
  if (!ccols.includes("foto_tipo")) await client.execute("ALTER TABLE colaboradores ADD COLUMN foto_tipo TEXT");
  if (!ccols.includes("foto_versao")) await client.execute("ALTER TABLE colaboradores ADD COLUMN foto_versao INTEGER NOT NULL DEFAULT 0");

  // Data de nascimento do cliente (opcional), em AAAA-MM-DD.
  const clcols = (await client.execute("PRAGMA table_info(clientes)")).rows.map((r) => String(r[1]));
  if (!clcols.includes("nascimento")) await client.execute("ALTER TABLE clientes ADD COLUMN nascimento TEXT");

  // Lançamentos não passam mais por conferência.
  await client.execute("UPDATE atendimentos SET status = 'aprovado' WHERE status = 'pendente'");

  await migrarConvites(client);
}

/**
 * Convite de retorno pelo WhatsApp (dez/2026). Desfazer: scripts/desfazer-convites.mjs.
 * - clientes.opt_out_whatsapp: pediu para não receber mensagens.
 * - clientes.email, clientes.ultima_visita_importada, clientes.importado_em: vindos da lista de clientes do sistema antigo.
 *   A última visita é calculada pelos lançamentos; a data importada só cobre o histórico que não está no app.
 * - clientes.telefone passa a ser E.164 sem "+" (5581999998888). Números inválidos ficam como estavam (e não recebem convite).
 * - return_invites: cada convite aberto no WhatsApp.  configuracoes: parâmetros editáveis (chave → valor).
 */
export async function migrarConvites(client) {
  const cols = (await client.execute("PRAGMA table_info(clientes)")).rows.map((r) => String(r[1]));
  if (!cols.includes("opt_out_whatsapp")) await client.execute("ALTER TABLE clientes ADD COLUMN opt_out_whatsapp INTEGER NOT NULL DEFAULT 0");
  if (!cols.includes("email")) await client.execute("ALTER TABLE clientes ADD COLUMN email TEXT");
  if (!cols.includes("ultima_visita_importada")) await client.execute("ALTER TABLE clientes ADD COLUMN ultima_visita_importada TEXT");
  if (!cols.includes("importado_em")) await client.execute("ALTER TABLE clientes ADD COLUMN importado_em TEXT");

  const antigos = (await client.execute("SELECT id, telefone FROM clientes WHERE telefone <> '' AND NOT (length(telefone) = 13 AND telefone LIKE '55%')")).rows;
  const trocas = antigos
    .map((r) => ({ id: r[0], tel: normalizarTelefone(r[1]) }))
    .filter((t) => t.tel)
    .map((t) => ({ sql: "UPDATE clientes SET telefone = ? WHERE id = ?", args: [t.tel, t.id] }));
  if (trocas.length) await client.batch(trocas, "write");

  await client.batch(
    [
      `CREATE TABLE IF NOT EXISTS return_invites (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        client_id INTEGER NOT NULL REFERENCES clientes(id) ON DELETE CASCADE,
        created_at TEXT NOT NULL,
        sent_by TEXT NOT NULL,
        days_since_last_visit INTEGER NOT NULL,
        message_text TEXT NOT NULL
      )`,
      "CREATE INDEX IF NOT EXISTS idx_invites_cliente ON return_invites(client_id, created_at)",
      "CREATE INDEX IF NOT EXISTS idx_atend_cliente ON atendimentos(cliente_id, status, dia)",
      "CREATE TABLE IF NOT EXISTS configuracoes (chave TEXT PRIMARY KEY, valor TEXT NOT NULL)",
    ],
    "write",
  );
}

export function hashPin(pin) {
  const sal = randomBytes(12).toString("hex");
  const h = scryptSync(String(pin), sal, 32).toString("hex");
  return `${sal}:${h}`;
}

export function conferePin(pin, guardado) {
  const [sal, h] = String(guardado).split(":");
  if (!sal || !h) return false;
  const a = scryptSync(String(pin), sal, 32);
  const b = Buffer.from(h, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Recife não tem horário de verão: UTC-3 fixo. */
export const FUSO_MS = -3 * 3600 * 1000;

/** Data local (AAAA-MM-DD) de um instante. */
export function diaLocal(d = new Date()) {
  return new Date(d.getTime() + FUSO_MS).toISOString().slice(0, 10);
}

/** Dias em que a comissão cai por padrão: sexta e sábado (0 = domingo … 6 = sábado). */
export const DIAS_COMISSAO_PADRAO = [5, 6];

/** Cria o catálogo de serviços (comissão fixa em centavos) se a tabela estiver vazia. */
export async function seedCatalogo(client, catalogo) {
  const rs = await client.execute("SELECT COUNT(*) AS n FROM servicos");
  if (Number(rs.rows[0][0]) > 0) return false;
  await client.batch(
    catalogo.map((s, i) => ({
      sql: "INSERT INTO servicos (nome, categoria, comissao_valor, comissao_dias, ordem) VALUES (?,?,?,?,?)",
      args: [s.nome, s.categoria, s.comissaoValor, JSON.stringify(s.comissaoDias ?? DIAS_COMISSAO_PADRAO), i],
    })),
    "write",
  );
  return true;
}

/** Libera todos os serviços para todos os funcionários (sem apagar o que já está marcado). */
export async function liberarTudoParaTodos(client) {
  await client.execute(
    "INSERT OR IGNORE INTO colaborador_servicos (colaborador_id, servico_id) SELECT c.id, s.id FROM colaboradores c CROSS JOIN servicos s",
  );
}
