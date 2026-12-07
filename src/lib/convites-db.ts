import "server-only";
import { q, run, type Arg } from "./db";
import { CONFIG_PADRAO, type ConfigConvites } from "./convites";
import { buscarElegiveis, type Elegivel } from "./elegibilidade";
import { diaLocal } from "./formato";

const CHAVES = { minDias: "convite_min_days", maxDias: "convite_max_days", cooldownDias: "convite_cooldown_days", template: "convite_message_template" } as const;

/** Configuração dos convites; o que não foi salvo ainda fica no padrão. */
export async function lerConfigConvites(): Promise<ConfigConvites> {
  const rs = await q<{ chave: string; valor: string }>("SELECT chave, valor FROM configuracoes WHERE chave LIKE 'convite_%'");
  const v = new Map(rs.map((r) => [r.chave, r.valor]));
  const n = (k: string, padrao: number) => (v.has(k) && Number.isInteger(Number(v.get(k))) ? Number(v.get(k)) : padrao);
  return {
    minDias: n(CHAVES.minDias, CONFIG_PADRAO.minDias),
    maxDias: n(CHAVES.maxDias, CONFIG_PADRAO.maxDias),
    cooldownDias: n(CHAVES.cooldownDias, CONFIG_PADRAO.cooldownDias),
    template: v.get(CHAVES.template) || CONFIG_PADRAO.template,
  };
}

/** Grava a configuração (já validada). */
export async function gravarConfigConvites(c: ConfigConvites): Promise<void> {
  const ks = Object.keys(CHAVES) as (keyof typeof CHAVES)[];
  await run(
    `INSERT INTO configuracoes (chave, valor) VALUES ${ks.map(() => "(?, ?)").join(", ")} ON CONFLICT (chave) DO UPDATE SET valor = excluded.valor`,
    ks.flatMap((k) => [CHAVES[k], String(c[k])]),
  );
}

/** Clientes para convidar hoje, pela regra única de elegibilidade. */
export async function elegiveisHoje(cfg?: ConfigConvites, clienteId?: number): Promise<{ cfg: ConfigConvites; lista: Elegivel[] }> {
  const c = cfg ?? (await lerConfigConvites());
  const lista = await buscarElegiveis((sql: string, args: Arg[]) => q(sql, args), { hoje: diaLocal(), minDias: c.minDias, maxDias: c.maxDias, cooldownDias: c.cooldownDias }, clienteId);
  return { cfg: c, lista };
}
