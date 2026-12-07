import ExcelJS from "exceljs";
import { ehAdmin } from "@/lib/auth";
import { q } from "@/lib/db";
import { diaCurto, hora } from "@/lib/formato";
import { lerPeriodo, saldos } from "@/lib/metricas";
import { DIAS_SEMANA } from "@/lib/regras";

export const dynamic = "force-dynamic";

const REAIS = '"R$" #,##0.00';
const DATA = "dd/mm/yyyy";
const CARAMELO = "FF8B5A2B";
const AREIA = "FFEFEDE8";

/** "2026-11-19" → data do Excel (meia-noite UTC, exibida sem fuso). */
const dataExcel = (dia: string) => new Date(`${dia}T00:00:00Z`);
const reais = (centavos: number) => Math.round(centavos) / 100;

function cabecalho(ws: ExcelJS.Worksheet, titulo: string, subtitulo: string, colunas: { titulo: string; largura: number; formato?: string }[]) {
  ws.addRow([titulo]).font = { bold: true, size: 14 };
  ws.addRow([subtitulo]).font = { color: { argb: "FF5D554C" } };
  ws.addRow([]);
  const h = ws.addRow(colunas.map((c) => c.titulo));
  h.font = { bold: true, color: { argb: "FFFFFFFF" } };
  h.eachCell((c) => {
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: CARAMELO } };
    c.alignment = { vertical: "middle" };
  });
  h.height = 20;
  colunas.forEach((c, i) => {
    const col = ws.getColumn(i + 1);
    col.width = c.largura;
    if (c.formato) col.numFmt = c.formato;
  });
  ws.views = [{ state: "frozen", ySplit: 4 }];
  ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: colunas.length } };
}

function total(ws: ExcelJS.Worksheet, valores: (string | number | null)[]) {
  const r = ws.addRow(valores);
  r.font = { bold: true };
  r.eachCell((c) => (c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: AREIA } }));
}

/** Planilha das comissões do período: resumo por funcionário, comissão de cada atendimento e cada serviço feito. */
export async function GET(request: Request) {
  if (!(await ehAdmin())) return new Response("Entre no painel para baixar a planilha.", { status: 401 });

  const url = new URL(request.url);
  const sp = Object.fromEntries(url.searchParams) as { p?: string; de?: string; ate?: string; f?: string };
  const periodo = lerPeriodo(sp);
  const { de, ate } = periodo;
  const so = Number.parseInt(sp.f ?? "", 10);
  const filtrar = Number.isFinite(so);
  const nomePeriodo = de === ate ? diaCurto(de) : `${diaCurto(de)} a ${diaCurto(ate)}`;

  const [resumo, partes, itens] = await Promise.all([
    saldos(de, ate),
    q<{
      dia: string; criado_em: string; funcionario: string; fid: number; cliente: string; lancou: string;
      valor: number; pago_em: string | null; servicos: string;
    }>(
      `SELECT a.dia, a.criado_em, c.nome AS funcionario, c.id AS fid, cl.nome AS cliente, l.nome AS lancou,
              p.valor, g.dia AS pago_em,
              (SELECT string_agg(i.nome || CASE WHEN i.opcao IS NOT NULL THEN ' (' || i.opcao || ')' ELSE '' END, ', ' ORDER BY i.id)
                 FROM atendimento_itens i WHERE i.atendimento_id = a.id) AS servicos
       FROM atendimento_partes p
       JOIN atendimentos a ON a.id = p.atendimento_id
       JOIN colaboradores c ON c.id = p.colaborador_id
       JOIN colaboradores l ON l.id = a.colaborador_id
       JOIN clientes cl ON cl.id = a.cliente_id
       LEFT JOIN pagamentos g ON g.id = p.pagamento_id
       WHERE a.status = 'aprovado' AND a.dia BETWEEN ? AND ? ${filtrar ? "AND p.colaborador_id = ?" : ""}
       ORDER BY a.dia, a.criado_em, c.nome`,
      filtrar ? [de, ate, so] : [de, ate],
    ),
    q<{ dia: string; criado_em: string; lancou: string; cliente: string; nome: string; categoria: string; comissao: number }>(
      `SELECT a.dia, a.criado_em, l.nome AS lancou, cl.nome AS cliente, i.nome, i.categoria, i.comissao
       FROM atendimento_itens i
       JOIN atendimentos a ON a.id = i.atendimento_id
       JOIN colaboradores l ON l.id = a.colaborador_id
       JOIN clientes cl ON cl.id = a.cliente_id
       WHERE a.status = 'aprovado' AND a.dia BETWEEN ? AND ?
         ${filtrar ? "AND a.id IN (SELECT atendimento_id FROM atendimento_partes WHERE colaborador_id = ?)" : ""}
       ORDER BY a.dia, a.criado_em, i.id`,
      filtrar ? [de, ate, so] : [de, ate],
    ),
  ]);

  const pessoas = filtrar ? resumo.filter((r) => r.id === so) : resumo;
  const quem = filtrar ? (pessoas[0]?.nome ?? "funcionário") : "Todos os funcionários";

  const wb = new ExcelJS.Workbook();
  wb.creator = "Rafaella.Leitão · Comissões";
  wb.created = new Date();

  // 1. Resumo por funcionário
  const r = wb.addWorksheet("Resumo");
  cabecalho(r, `Comissões · ${nomePeriodo}`, `${quem}. "A pagar" é o saldo em aberto hoje, de qualquer data.`, [
    { titulo: "Funcionário", largura: 26 },
    { titulo: "Atendimentos no período", largura: 24 },
    { titulo: "Comissão gerada no período", largura: 27, formato: REAIS },
    { titulo: "Pago no período", largura: 18, formato: REAIS },
    { titulo: "A pagar hoje", largura: 16, formato: REAIS },
    { titulo: "Último pagamento", largura: 18, formato: DATA },
  ]);
  for (const p of pessoas) {
    r.addRow([p.nome, p.atendimentos, reais(p.geradoNoPeriodo), reais(p.pagoNoPeriodo), reais(p.aPagar), p.ultimoPagamento ? dataExcel(p.ultimoPagamento) : null]);
  }
  total(r, [
    "Total",
    pessoas.reduce((a, p) => a + p.atendimentos, 0),
    reais(pessoas.reduce((a, p) => a + p.geradoNoPeriodo, 0)),
    reais(pessoas.reduce((a, p) => a + p.pagoNoPeriodo, 0)),
    reais(pessoas.reduce((a, p) => a + p.aPagar, 0)),
    null,
  ]);

  // 2. Comissão de cada funcionário em cada atendimento
  const c = wb.addWorksheet("Comissões");
  cabecalho(c, `Comissão por atendimento · ${nomePeriodo}`, `${quem}. Uma linha por atendimento; a comissão inteira fica com quem lançou.`, [
    { titulo: "Data", largura: 12, formato: DATA },
    { titulo: "Dia", largura: 10 },
    { titulo: "Hora", largura: 8 },
    { titulo: "Funcionário", largura: 22 },
    { titulo: "Cliente", largura: 26 },
    { titulo: "Serviços", largura: 46 },
    { titulo: "Comissão", largura: 14, formato: REAIS },
    { titulo: "Situação", largura: 18 },
  ]);
  for (const p of partes) {
    c.addRow([
      dataExcel(p.dia), DIAS_SEMANA[dataExcel(p.dia).getUTCDay()].toLowerCase(), hora(p.criado_em), p.funcionario, p.cliente, p.servicos,
      reais(p.valor),
      p.pago_em ? `Pago em ${diaCurto(p.pago_em)}` : "A pagar",
    ]);
  }
  total(c, ["Total", null, null, null, null, null, reais(partes.reduce((a, p) => a + p.valor, 0)), null]);

  // 3. Cada serviço feito
  const s = wb.addWorksheet("Serviços");
  cabecalho(s, `Serviços feitos · ${nomePeriodo}`, `${quem}. R$ 0,00 quando o serviço não paga comissão naquele dia.`, [
    { titulo: "Data", largura: 12, formato: DATA },
    { titulo: "Dia", largura: 10 },
    { titulo: "Hora", largura: 8 },
    { titulo: "Lançado por", largura: 22 },
    { titulo: "Cliente", largura: 26 },
    { titulo: "Serviço", largura: 32 },
    { titulo: "Categoria", largura: 26 },
    { titulo: "Comissão", largura: 14, formato: REAIS },
  ]);
  for (const i of itens) {
    s.addRow([
      dataExcel(i.dia), DIAS_SEMANA[dataExcel(i.dia).getUTCDay()].toLowerCase(), hora(i.criado_em), i.lancou, i.cliente,
      i.nome, i.categoria, reais(i.comissao),
    ]);
  }
  total(s, ["Total", null, null, null, null, `${itens.length} serviços`, null, reais(itens.reduce((a, i) => a + i.comissao, 0))]);

  const arquivo = `comissoes_${de}_a_${ate}${filtrar && pessoas[0] ? `_${pessoas[0].nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w]+/g, "-").toLowerCase()}` : ""}.xlsx`;
  const corpo = await wb.xlsx.writeBuffer();
  return new Response(corpo as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${arquivo}"`,
      "Cache-Control": "no-store",
    },
  });
}
