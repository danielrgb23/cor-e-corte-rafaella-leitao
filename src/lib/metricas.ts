import "server-only";
import { q } from "./db";
import { diaCurto, diaLocal, diffDias, somaDias } from "./formato";

export type Periodo = { chave: string; de: string; ate: string; rotulo: string; anterior: { de: string; ate: string }; comparado: string };

const DIA = /^\d{4}-\d{2}-\d{2}$/;

/** Lê o período da URL. Padrão: mês atual até hoje. */
export function lerPeriodo(sp: { p?: string; de?: string; ate?: string }): Periodo {
  const hoje = diaLocal();
  const inicioMes = `${hoje.slice(0, 7)}-01`;
  let chave = sp.p || "mes";
  let de = inicioMes;
  let ate = hoje;
  let rotulo = "Este mês";

  if (chave === "hoje") {
    de = ate = hoje;
    rotulo = "Hoje";
  } else if (chave === "7d") {
    de = somaDias(hoje, -6);
    rotulo = "Últimos 7 dias";
  } else if (chave === "30d") {
    de = somaDias(hoje, -29);
    rotulo = "Últimos 30 dias";
  } else if (chave === "mes-passado") {
    ate = somaDias(inicioMes, -1);
    de = `${ate.slice(0, 7)}-01`;
    rotulo = "Mês passado";
  } else if (chave === "custom" && DIA.test(sp.de || "") && DIA.test(sp.ate || "") && sp.de! <= sp.ate!) {
    de = sp.de!;
    ate = sp.ate!;
    rotulo = `${diaCurto(de)} a ${diaCurto(ate)}`;
  } else {
    chave = "mes";
  }

  // Período anterior com a mesma duração, para comparar.
  const dias = diffDias(de, ate) + 1;
  const anterior = { de: somaDias(de, -dias), ate: somaDias(de, -1) };
  const comparado = dias === 1 ? "o dia anterior" : `os ${dias} dias anteriores`;
  return { chave, de, ate, rotulo, anterior, comparado };
}

export type SaldoColaborador = {
  id: number; nome: string; funcao: string; matiz: number; ativo: number;
  aPagar: number; atendimentos: number; geradoNoPeriodo: number; pagoNoPeriodo: number; ultimoPagamento: string | null;
};

/** Quanto cada funcionário tem a receber (de qualquer data), quanto gerou e quanto recebeu no período. */
export async function saldos(de: string, ate: string): Promise<SaldoColaborador[]> {
  const rs = await q<SaldoColaborador>(
    `SELECT c.id, c.nome, c.funcao, c.matiz, c.ativo,
       COALESCE((SELECT SUM(p.valor) FROM atendimento_partes p JOIN atendimentos a ON a.id = p.atendimento_id
                 WHERE p.colaborador_id = c.id AND a.status = 'aprovado' AND p.pagamento_id IS NULL), 0) AS aPagar,
       COALESCE((SELECT COUNT(*) FROM atendimento_partes p JOIN atendimentos a ON a.id = p.atendimento_id
                 WHERE p.colaborador_id = c.id AND a.status = 'aprovado' AND a.dia BETWEEN ? AND ?), 0) AS atendimentos,
       COALESCE((SELECT SUM(p.valor) FROM atendimento_partes p JOIN atendimentos a ON a.id = p.atendimento_id
                 WHERE p.colaborador_id = c.id AND a.status = 'aprovado' AND a.dia BETWEEN ? AND ?), 0) AS geradoNoPeriodo,
       COALESCE((SELECT SUM(g.valor) FROM pagamentos g WHERE g.colaborador_id = c.id AND g.dia BETWEEN ? AND ?), 0) AS pagoNoPeriodo,
       (SELECT MAX(g.dia) FROM pagamentos g WHERE g.colaborador_id = c.id) AS ultimoPagamento
     FROM colaboradores c ORDER BY aPagar DESC, c.nome COLLATE NOCASE`,
    [de, ate, de, ate, de, ate],
  );
  return rs
    .map((r) => ({ ...r, aPagar: Number(r.aPagar), atendimentos: Number(r.atendimentos), geradoNoPeriodo: Number(r.geradoNoPeriodo), pagoNoPeriodo: Number(r.pagoNoPeriodo) }))
    .filter((r) => r.ativo || r.aPagar || r.geradoNoPeriodo || r.pagoNoPeriodo);
}

export type AbertoNoPeriodo = { id: number; nome: string; matiz: number; valor: number; atendimentos: number };

/** Comissão ainda não paga, por funcionário, só dos atendimentos feitos entre `de` e `ate`. */
export async function abertoNoPeriodo(de: string, ate: string): Promise<AbertoNoPeriodo[]> {
  const rs = await q<AbertoNoPeriodo>(
    `SELECT c.id, c.nome, c.matiz, SUM(p.valor) AS valor, COUNT(*) AS atendimentos
     FROM atendimento_partes p
     JOIN atendimentos a ON a.id = p.atendimento_id
     JOIN colaboradores c ON c.id = p.colaborador_id
     WHERE a.status = 'aprovado' AND p.pagamento_id IS NULL AND a.dia BETWEEN ? AND ?
     GROUP BY c.id HAVING SUM(p.valor) > 0
     ORDER BY valor DESC, c.nome COLLATE NOCASE`,
    [de, ate],
  );
  return rs.map((r) => ({ ...r, valor: Number(r.valor), atendimentos: Number(r.atendimentos) }));
}
