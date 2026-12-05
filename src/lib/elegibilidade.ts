// Regra única de quem pode receber o convite de retorno. A lista de convites e o aviso do dashboard
// usam esta mesma consulta. Sem imports de runtime: recebe a conexão de fora (o app ou o teste).
import type { InValue } from "@libsql/client";

type Exec = { execute(stmt: { sql: string; args: InValue[] }): Promise<{ columns: string[]; rows: ArrayLike<unknown>[] }> };

export type RegraConvite = {
  /** Hoje, no fuso do salão (AAAA-MM-DD). */
  hoje: string;
  minDias: number;
  maxDias: number;
  cooldownDias: number;
};

export type Elegivel = {
  id: number;
  nome: string;
  telefone: string;
  /** Última visita (AAAA-MM-DD): o lançamento mais recente no app ou a data importada do sistema antigo. */
  ultimaVisita: string;
  dias: number;
  /** Serviços e profissional da última visita, quando ela foi lançada no app. */
  servicos: string[];
  profissional: string | null;
};

const DIA = 86400000;
const utc = (dia: string) => Date.parse(`${dia}T00:00:00Z`);
export const somaDiasIso = (dia: string, n: number) => new Date(utc(dia) + n * DIA).toISOString().slice(0, 10);
const diasEntre = (de: string, ate: string) => Math.round((utc(ate) - utc(de)) / DIA);

/** Instante (ISO, UTC) em que começa um dia no fuso do salão (UTC-3 fixo). Os convites guardam created_at em UTC. */
export const inicioDoDia = (dia: string) => `${dia}T03:00:00.000Z`;
const INICIO_SQL = "'T03:00:00.000Z'";

/**
 * Elegível quando: tem telefone válido (E.164), não pediu para sair, a última visita foi entre minDias e maxDias atrás
 * (inclusive), não recebeu convite nos últimos cooldownDias e não recebeu convite desde a última visita.
 * Ordem: mais dias sem voltar primeiro.
 *
 * Última visita = MAX(lançamento aprovado mais recente, data importada). É calculada aqui, não guardada:
 * a coluna ultima_visita_importada só existe porque o histórico do sistema antigo não tem lançamentos no app.
 */
export async function buscarElegiveis(c: Exec, r: RegraConvite, clienteId?: number): Promise<Elegivel[]> {
  const maisAntiga = somaDiasIso(r.hoje, -r.maxDias);
  const maisRecente = somaDiasIso(r.hoje, -r.minDias);
  // Convite com menos de cooldownDias dias bloqueia (convite de hoje = 0 dias).
  const cooldownDesde = inicioDoDia(somaDiasIso(r.hoje, -(r.cooldownDias - 1)));
  const rs = await c.execute({
    sql: `
      WITH base AS (
        SELECT c.id, c.nome, c.telefone, c.ultima_visita_importada,
               (SELECT a.id FROM atendimentos a WHERE a.cliente_id = c.id AND a.status = 'aprovado'
                ORDER BY a.dia DESC, a.criado_em DESC LIMIT 1) AS ult_id
        FROM clientes c
        WHERE c.opt_out_whatsapp = 0
          AND length(c.telefone) = 13 AND c.telefone GLOB '55[1-9][1-9]9*'
          ${clienteId ? "AND c.id = ?" : ""}
      ),
      visitas AS (
        SELECT b.*, (SELECT dia FROM atendimentos WHERE id = b.ult_id) AS ult_dia_app,
               max(coalesce((SELECT dia FROM atendimentos WHERE id = b.ult_id), ''), coalesce(b.ultima_visita_importada, '')) AS ultima
        FROM base b
      )
      SELECT v.id, v.nome, v.telefone, v.ultima,
             CASE WHEN v.ult_dia_app = v.ultima THEN (SELECT group_concat(i.nome, '|') FROM atendimento_itens i WHERE i.atendimento_id = v.ult_id) END AS servicos,
             CASE WHEN v.ult_dia_app = v.ultima THEN (SELECT co.nome FROM atendimentos a JOIN colaboradores co ON co.id = a.colaborador_id WHERE a.id = v.ult_id) END AS profissional
      FROM visitas v
      WHERE v.ultima BETWEEN ? AND ?
        AND NOT EXISTS (
          SELECT 1 FROM return_invites ri
          WHERE ri.client_id = v.id AND (ri.created_at >= ? OR ri.created_at >= v.ultima || ${INICIO_SQL})
        )
      ORDER BY v.ultima ASC, v.nome COLLATE NOCASE`,
    args: [...(clienteId ? [clienteId] : []), maisAntiga, maisRecente, cooldownDesde],
  });
  return rs.rows.map((row) => {
    const o = Object.fromEntries(rs.columns.map((k, i) => [k, row[i]])) as Record<string, unknown>;
    const ultima = String(o.ultima);
    return {
      id: Number(o.id),
      nome: String(o.nome),
      telefone: String(o.telefone),
      ultimaVisita: ultima,
      dias: diasEntre(ultima, r.hoje),
      servicos: o.servicos ? String(o.servicos).split("|") : [],
      profissional: o.profissional == null ? null : String(o.profissional),
    };
  });
}

/** Quantos clientes estão para convidar hoje (mesma regra da lista). */
export async function contarElegiveis(c: Exec, r: RegraConvite): Promise<number> {
  return (await buscarElegiveis(c, r)).length;
}
